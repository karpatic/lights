"""Extract only public mechanical data from the exact native PCB candidate."""
import hashlib
import json
import re

SOURCE = "hardware/compact-esp32-s3-led-controller-v2/candidates/2026-09-28-repack-passives/native/pcb-routed.json"
UNIT = 0.254
SNAPSHOT_SHA256 = "1c15c20f494460dc76619deaee91869badc1fb0023a07922b86d3dcf75df54a7"


def load_input(native_path, snapshot_path):
    if native_path.is_file():
        provenance = extract(native_path)
        return provenance, {"mode": "native-source-extraction", "native_source_available": True,
                            "native_source_hash_verified_this_run": True}
    raw = snapshot_path.read_bytes()
    snapshot_hash = hashlib.sha256(raw).hexdigest()
    if snapshot_hash != SNAPSHOT_SHA256:
        raise ValueError("Mechanical snapshot differs from the accepted complete provenance; restore the bundled snapshot or supply the native PCB.")
    provenance = json.loads(raw)
    if (provenance["source"] != SOURCE or provenance["easyeda_unit_mm"] != UNIT
            or provenance["outline_layer"] != 10 or provenance["outline_track"] != "fresh_outline"
            or len(provenance["parts"]) != 27 or len(provenance["cable_pads"]) != 5
            or len(provenance["fixture_pads"]) != 6):
        raise ValueError("Mechanical snapshot lacks the expected candidate geometry.")
    return provenance, {"mode": "accepted-mechanical-provenance-snapshot", "native_source_available": False,
                        "native_source_hash_verified_this_run": False, "snapshot_sha256": snapshot_hash,
                        "snapshot_integrity": "SHA256 matches the accepted mechanically complete snapshot",
                        "source_hash_basis": "recorded earlier native extraction; absent raw PCB not verified this run"}


def extract(path):
    raw = path.read_bytes()
    pcb = json.loads(raw)
    outline = pcb["TRACK"]["fresh_outline"]
    assert str(outline["layerid"]) == "10"
    origin = [min(float(point[axis]) for point in outline["pointArr"]) for axis in ("x", "y")]

    def point_mm(point):
        return [round((float(point[axis]) - origin[index]) * UNIT, 7)
                for index, axis in enumerate(("x", "y"))]

    polygon = [point_mm(point) for point in outline["pointArr"][:-1]]
    width, length = [max(point[index] for point in polygon) for index in range(2)]
    parts, cable, fixture = [], [], []
    module_bounds = None
    for footprint_id, footprint in pcb["FOOTPRINT"].items():
        head = footprint["head"]
        fields = head["c_para"].split("`")
        metadata = dict(zip(fields[::2], fields[1::2]))
        reference = next(text["text"] for text in footprint["TEXT"].values() if text["type"] == "P")
        pads = []
        for pad in footprint["PAD"].values():
            center = point_mm(pad)
            if pad.get("pointArr"):
                pads.extend(point_mm(point) for point in pad["pointArr"])
            else:
                half_width, half_height = float(pad["width"]) * UNIT / 2, float(pad["height"]) * UNIT / 2
                pads.extend([[center[0] - half_width, center[1] - half_height],
                             [center[0] + half_width, center[1] + half_height]])
            if metadata.get("Manufacturer Part", "").startswith("J_"):
                cable.append({"reference": reference, "number": str(pad["number"]),
                              "net": pad["net"], "center_mm": center,
                              "pad_diameter_mm": float(pad["width"]) * UNIT,
                              "hole_diameter_mm": float(pad["holeR"]) * UNIT * 2})
            if metadata.get("Manufacturer Part", "").startswith("TP_"):
                fixture.append({"reference": reference, "net": pad["net"], "center_mm": center})
        bounds = [min(point[0] for point in pads), min(point[1] for point in pads),
                  max(point[0] for point in pads), max(point[1] for point in pads)]
        model = metadata.get("3DModel", "")
        dimensions = {axis: float(value) for axis, value in re.findall(r"(?:_|-)([LWH])([0-9]+(?:\.[0-9]+)?)", model)}
        center = point_mm(head)
        if reference == "U1":
            closed = [track for track in footprint["TRACK"].values()
                      if len(track["pointArr"]) == 5 and track["pointArr"][0] == track["pointArr"][-1]]
            assert len(closed) == 1
            body = [point_mm(point) for point in closed[0]["pointArr"]]
            module_bounds = [min(point[0] for point in body), min(point[1] for point in body),
                             max(point[0] for point in body), max(point[1] for point in body)]
            bounds = module_bounds
        elif dimensions.get("L") and dimensions.get("W"):
            half_span = max(dimensions["L"], dimensions["W"]) / 2
            bounds = [min(bounds[0], center[0] - half_span), min(bounds[1], center[1] - half_span),
                      max(bounds[2], center[0] + half_span), max(bounds[3], center[1] + half_span)]
        bare_pad = metadata.get("Manufacturer Part", "").startswith(("TP_", "J_"))
        nominal_height = dimensions.get("H")
        provisional_height = 0 if bare_pad else (3.0 if reference == "U1" else 2.0)
        parts.append({"reference": reference, "footprint_id": footprint_id, "side": int(head["layerid"]),
                      "manufacturer": metadata.get("Manufacturer"), "manufacturer_part": metadata.get("Manufacturer Part"),
                      "supplier_part": metadata.get("Supplier Part"), "model": model or None,
                      "model_dimensions_mm": dimensions, "native_rotation_deg": float(head["rotation"] or 0),
                      "pad_bounds_mm": [round(value, 7) for value in
                                        [min(point[0] for point in pads), min(point[1] for point in pads),
                                         max(point[0] for point in pads), max(point[1] for point in pads)]],
                      "envelope_bounds_mm": [round(value, 7) for value in bounds],
                      "nominal_height_mm": nominal_height,
                      "screen_height_mm": nominal_height if nominal_height is not None else provisional_height,
                      "height_basis": "native 3DModel H; assembly tolerance provisional" if nominal_height is not None
                                      else ("bare custom pad; no installed connector body" if bare_pad else "provisional; no native H metadata")})
    assert module_bounds is not None and len(parts) == 27
    area = abs(sum(polygon[index][0] * polygon[(index + 1) % len(polygon)][1]
                   - polygon[(index + 1) % len(polygon)][0] * polygon[index][1]
                   for index in range(len(polygon)))) / 2
    return {"status": "PROTOTYPE / physical-fit unverified", "source": SOURCE,
            "source_sha256": hashlib.sha256(raw).hexdigest(), "pcb_uuid": pcb["head"]["uuid"],
            "easyeda_unit_mm": UNIT, "native_origin": origin, "outline_track": "fresh_outline",
            "outline_layer": 10, "outline_polygon_mm": polygon, "carrier_mm": [width, length],
            "carrier_area_mm2": area, "module_bounds_mm": module_bounds,
            "board_module_xy_mm": [width, length - module_bounds[1]],
            "antenna_bounds_mm": [module_bounds[0], module_bounds[1], module_bounds[2], 0],
            "xy_basis": "Actual outline vertices and closed module footprint body track, excluding stroke width. Other bodies conservatively union native pads with both orientations of available L/W metadata; library silk is not a certified courtyard.",
            "parts": parts, "cable_pads": cable, "fixture_pads": fixture,
            "provisional": {"pcb_thickness_mm": 1.6, "solder_allowance_mm": 0.25,
                            "component_xy_margin_mm": 0.25, "missing_bottom_height_mm": 2.0,
                            "missing_module_height_mm": 3.0, "connector_intent": "soldered pigtails only; connector housings excluded"}}
