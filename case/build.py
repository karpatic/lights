#!/usr/bin/env python3
"""Generate, reopen, verify and export the Lights enclosure with native FreeCAD."""
import hashlib
import json
import math
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import zipfile

sys.path.insert(0, "/usr/lib/freecad/lib")
import FreeCAD as App
import Mesh
import MeshPart
import Part

from features import box, captive_nut_pocket, cut, cylinder, fuse, polygon_prism, screw_boss
from source import SOURCE, load_input

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUTPUT = HERE / "assets"


def dimensions(doc, provenance):
    sheet = doc.addObject("Spreadsheet::Sheet", "Dims")
    width, length = provenance["carrier_mm"]
    values = {
        "BoardWidth": width, "BoardLength": length,
        "AntennaOverhang": -provenance["module_bounds_mm"][1],
        "PCBThickness": 1.6, "Wall": 1.6, "Floor": 1.6, "Cap": 1.6,
        "SideGap": 6.5, "HeadGap": 2.0, "FootGap": 5.0,
        "BottomHeight": 2.0, "ModuleHeight": 3.0, "Solder": 0.25,
        "BottomClearance": 1.0, "TopClearance": 1.0,
        "XYMargin": 0.25, "Overlap": 2.0, "LidGap": 0.25,
        "SkirtWall": 1.2, "RetentionGap": 0.25, "BossRadius": 3.0,
        "BoreRadius": 1.2, "BossOffset": 3.8, "BossY": 16.5,
        "NutDepth": 2.0, "SupportReach": 0.7, "SupportWidth": 0.8,
        "CableWidth": 19.5,
        "BoardZ": "=Floor + BottomHeight + Solder + BottomClearance",
        "BoardTop": "=BoardZ + PCBThickness",
        "SeamZ": "=BoardTop + ModuleHeight + Solder + TopClearance",
        "OuterWidth": "=BoardWidth + 2 * (SideGap + Wall)",
        "OuterLength": "=BoardLength + AntennaOverhang + HeadGap + FootGap + 2 * Wall",
        "TotalHeight": "=SeamZ + Cap",
        "MinX": "=-SideGap - Wall", "MinY": "=-AntennaOverhang - HeadGap - Wall",
        "InnerY": "=-AntennaOverhang - HeadGap",
        "InnerLength": "=BoardLength + AntennaOverhang + HeadGap + FootGap",
        "InnerWidth": "=BoardWidth + 2 * SideGap",
    }
    for row, (name, value) in enumerate(values.items(), 1):
        sheet.set("A" + str(row), name)
        sheet.set("B" + str(row), value if isinstance(value, str) else f"{value:.7f} mm")
        sheet.setAlias("B" + str(row), name)
    sheet.setColumnWidth("A", 195)
    sheet.setColumnWidth("B", 140)
    doc.recompute()
    return sheet


def build(provenance):
    doc = App.newDocument("LightsCasePrototype")
    doc.Label = "Lights case PROTOTYPE - physical-fit unverified"
    doc.CreatedBy = ""
    doc.LastModifiedBy = ""
    doc.Company = ""
    doc.Comment = "Candidate 2026-09-28-repack-passives; source SHA256 " + provenance["source_sha256"]
    dimensions(doc, provenance)
    outer = box(doc, "Outer", "Dims.OuterWidth", "Dims.OuterLength", "Dims.SeamZ",
                "Dims.MinX", "Dims.MinY", 0)
    cavity = box(doc, "Cavity", "Dims.InnerWidth", "Dims.InnerLength", "Dims.SeamZ + 1 mm",
                 "-Dims.SideGap", "Dims.InnerY", "Dims.Floor")
    shell = cut(doc, "Shell", outer, cavity)
    additions = [shell]
    for name, x in (("Left", "-Dims.BossOffset"), ("Right", "Dims.BoardWidth + Dims.BossOffset")):
        additions.append(screw_boss(doc, name + "Boss", x, "Dims.BossY", "Dims.Floor",
                                    "Dims.SeamZ - Dims.Floor - 0.15 mm", "Dims.BossRadius", "Dims.BoreRadius"))
    supports = [("HeadLeft", "-Dims.SideGap", 2.0, False),
                ("HeadRight", "Dims.BoardWidth - Dims.SupportReach", 4.2, True),
                ("FootLeft", "-Dims.SideGap", 17.8, False)]
    for name, x, y, right in supports:
        additions.append(box(doc, name + "Support", "Dims.SideGap + Dims.SupportReach", "Dims.SupportWidth",
                             "Dims.BoardZ - Dims.Floor", x, y, "Dims.Floor"))
        stop_x = "Dims.BoardWidth + 0.2 mm" if right else "-1 mm"
        additions.append(box(doc, name + "EdgeStop", 0.8, "Dims.SupportWidth", "Dims.PCBThickness + 0.1 mm",
                             stop_x, y, "Dims.BoardZ"))
    additions.append(polygon_prism(doc, "ChamferKey", [(-0.2, -0.2), (1.1, -0.2), (-0.2, 1.1)],
                                   "Dims.BoardTop + 0.1 mm - Dims.Floor", "Dims.Floor"))
    additions.append(box(doc, "FootStop", 1.0, 1.0, "Dims.BoardTop + 0.1 mm - Dims.Floor",
                         0, "Dims.BoardLength + 0.25 mm", "Dims.Floor"))
    base_blank = fuse(doc, "SupportedShell", additions)
    tools = []
    for name, x in (("Left", "-Dims.BossOffset"), ("Right", "Dims.BoardWidth + Dims.BossOffset")):
        tools.append(captive_nut_pocket(doc, name + "NutPocket", x, "Dims.BossY", 4.3, "Dims.NutDepth"))
        tools.append(cylinder(doc, name + "ThroughBore", "Dims.BoreRadius", "Dims.SeamZ + 1 mm",
                              x, "Dims.BossY", 0))
    tools.append(box(doc, "CableExit", "Dims.CableWidth", "Dims.FootGap + Dims.Wall + 1 mm",
                     "Dims.SeamZ", -0.5, "Dims.BoardLength + Dims.FootGap - 0.5 mm", "Dims.BoardZ"))
    tools.append(box(doc, "ProbeWindow", 5.4, 6.4, "Dims.Floor + 0.1 mm", 12.8, 4.8, -0.05))
    tools.append(box(doc, "SolderWindow", "Dims.BoardWidth - 0.4 mm", 3.6, "Dims.Floor + 0.1 mm", 0.2, 18.7, -0.05))
    for index, x in enumerate((2.0, 7.0, 12.0, 17.0)):
        tools.append(box(doc, "TieSlot" + str(index), 1.5, 3.0, "Dims.Floor + 0.1 mm",
                         x, "Dims.BoardLength + 1.25 mm", -0.05))
    base = cut(doc, "Base", base_blank, fuse(doc, "BasePockets", tools))
    base.Label = "BASE - print floor down"

    cap = box(doc, "CapPlate", "Dims.OuterWidth", "Dims.OuterLength", "Dims.Cap",
              "Dims.MinX", "Dims.MinY", "Dims.SeamZ")
    skirt_outer = box(doc, "SkirtOuter", "Dims.InnerWidth - 2 * Dims.LidGap",
                      "Dims.InnerLength - 2 * Dims.LidGap", "Dims.Overlap",
                      "-Dims.SideGap + Dims.LidGap", "Dims.InnerY + Dims.LidGap", "Dims.SeamZ - Dims.Overlap")
    skirt_inner = box(doc, "SkirtInner", "Dims.InnerWidth - 2 * (Dims.LidGap + Dims.SkirtWall)",
                      "Dims.InnerLength - 2 * (Dims.LidGap + Dims.SkirtWall)", "Dims.Overlap + 0.2 mm",
                      "-Dims.SideGap + Dims.LidGap + Dims.SkirtWall",
                      "Dims.InnerY + Dims.LidGap + Dims.SkirtWall", "Dims.SeamZ - Dims.Overlap - 0.1 mm")
    skirt = cut(doc, "Skirt", skirt_outer, skirt_inner)
    relief = [doc.getObject("CableExit")]
    for name, x in (("Left", "-Dims.BossOffset"), ("Right", "Dims.BoardWidth + Dims.BossOffset")):
        relief.append(cylinder(doc, name + "SkirtRelief", "Dims.BossRadius + Dims.LidGap", "Dims.Overlap + 0.2 mm",
                               x, "Dims.BossY", "Dims.SeamZ - Dims.Overlap - 0.1 mm"))
    skirt = cut(doc, "RelievedSkirt", skirt, fuse(doc, "SkirtReliefs", relief))
    lid_additions = [cap, skirt]
    for name, x, y, right in supports:
        lid_additions.append(box(doc, name + "Retainer", "Dims.SideGap + Dims.SupportReach", "Dims.SupportWidth",
                                 "Dims.SeamZ - Dims.BoardTop - Dims.RetentionGap", x, y,
                                 "Dims.BoardTop + Dims.RetentionGap"))
    lid_blank = fuse(doc, "LidBlank", lid_additions)
    boss_clearance = [cylinder(doc, name + "RetainerRelief", "Dims.BossRadius + Dims.LidGap", "Dims.SeamZ",
                               x, "Dims.BossY", 0)
                      for name, x in (("Left", "-Dims.BossOffset"), ("Right", "Dims.BoardWidth + Dims.BossOffset"))]
    lid_blank = cut(doc, "LidBossClearance", lid_blank, fuse(doc, "RetainerReliefs", boss_clearance))
    holes = [cylinder(doc, name + "LidHole", "Dims.BoreRadius", "Dims.Cap + 0.2 mm", x,
                      "Dims.BossY", "Dims.SeamZ - 0.1 mm")
             for name, x in (("Left", "-Dims.BossOffset"), ("Right", "Dims.BoardWidth + Dims.BossOffset"))]
    lid = cut(doc, "Lid", lid_blank, fuse(doc, "LidHoles", holes))
    lid.Label = "LID - print outer cap down (flipped STL)"
    refs = doc.addObject("App::DocumentObjectGroup", "References")
    board = polygon_prism(doc, "PCBEnvelope", provenance["outline_polygon_mm"], "Dims.PCBThickness", "Dims.BoardZ")
    refs.addObject(board)
    for part in provenance["parts"]:
        if part["screen_height_mm"] == 0:
            continue
        xmin, ymin, xmax, ymax = part["envelope_bounds_mm"]
        if part["reference"] == "U1":
            height = "Dims.ModuleHeight + Dims.Solder"
        elif part["nominal_height_mm"] is None:
            height = "Dims.BottomHeight + Dims.Solder"
        else:
            height = f"{part['nominal_height_mm']} mm + Dims.Solder"
        z = "Dims.BoardTop" if part["side"] == 1 else f"Dims.BoardZ - ({height})"
        obj = box(doc, "Envelope" + part["reference"], xmax - xmin, ymax - ymin,
                  height, xmin, ymin, z)
        refs.addObject(obj)
    doc.recompute()
    if App.GuiUp:
        for obj in doc.Objects:
            if hasattr(obj, "ViewObject"):
                obj.ViewObject.Visibility = False
        base.ViewObject.Visibility = lid.ViewObject.Visibility = True
        base.ViewObject.ShapeColor = (0.15, 0.42, 0.72)
        lid.ViewObject.ShapeColor = (0.4, 0.65, 0.9)
    return doc


def shape_check(shape):
    return {"valid": shape.isValid(), "solids": len(shape.Solids), "volume_mm3": shape.Volume,
            "bounds_mm": [shape.BoundBox.XLength, shape.BoundBox.YLength, shape.BoundBox.ZLength]}


def verify_geometry(doc, provenance):
    base, lid = doc.Base.Shape, doc.Lid.Shape
    results = {"base": shape_check(base), "lid": shape_check(lid)}
    for shape in (base, lid):
        assert shape.isValid() and len(shape.Solids) == 1 and shape.Volume > 0
    results["assembly_intersection_mm3"] = base.common(lid).Volume
    assert results["assembly_intersection_mm3"] < 1e-7
    enclosure = Part.makeCompound([base, lid])
    board = doc.PCBEnvelope.Shape
    results["pcb_intersection_mm3"] = enclosure.common(board).Volume
    assert results["pcb_intersection_mm3"] < 1e-7
    margin = 0.25
    checks = []
    for part in provenance["parts"]:
        if part["screen_height_mm"] == 0:
            continue
        xmin, ymin, xmax, ymax = part["envelope_bounds_mm"]
        height = part["screen_height_mm"] + 0.25
        board_z, board_top = doc.Dims.BoardZ.Value, doc.Dims.BoardTop.Value
        z = board_top if part["side"] == 1 else board_z - height
        envelope = Part.makeBox(xmax - xmin + 2 * margin, ymax - ymin + 2 * margin,
                                height, App.Vector(xmin - margin, ymin - margin, z))
        overlap = enclosure.common(envelope).Volume
        distance = enclosure.distToShape(envelope)[0]
        checks.append({"reference": part["reference"], "padded_xy_mm": margin,
                       "intersection_mm3": overlap, "minimum_gap_mm": distance})
        assert overlap < 1e-7 and distance > 0.09, (part["reference"], overlap, distance)
    results["component_clearance"] = checks
    access_checks = []
    for pad in provenance["fixture_pads"]:
        x, y = pad["center_mm"]
        access = Part.makeBox(1.8, 1.8, doc.Dims.BoardZ.Value, App.Vector(x - 0.9, y - 0.9, 0))
        overlap = base.common(access).Volume
        access_checks.append({"reference": pad["reference"], "intersection_mm3": overlap})
        assert overlap < 1e-7, (pad["reference"], overlap)
    for pad in provenance["cable_pads"]:
        x, y = pad["center_mm"]
        access = Part.makeCylinder(1.5, doc.Dims.SeamZ.Value - doc.Dims.BoardTop.Value,
                                   App.Vector(x, y, doc.Dims.BoardTop.Value))
        overlap = base.common(access).Volume
        access_checks.append({"reference": pad["reference"], "number": pad["number"],
                              "direction": "above with lid removed", "intersection_mm3": overlap})
        assert overlap < 1e-7
    results["pad_access"] = access_checks
    xmin, ymin, xmax, ymax = provenance["antenna_bounds_mm"]
    antenna = Part.makeBox(xmax - xmin, ymax - ymin, doc.Dims.TotalHeight.Value + 4,
                           App.Vector(xmin, ymin, -1))
    hardware = []
    for x in (-3.8, provenance["carrier_mm"][0] + 3.8):
        radius = 4.0 / math.sqrt(3)
        vertices = [App.Vector(x + radius * math.cos(index * math.pi / 3),
                               16.5 + radius * math.sin(index * math.pi / 3), 0.4) for index in range(6)]
        hardware.append(Part.Face(Part.makePolygon(vertices + [vertices[0]])).extrude(App.Vector(0, 0, 1.6)))
        hardware.append(Part.makeCylinder(2.2, 1.5, App.Vector(x, 16.5, doc.Dims.TotalHeight.Value)))
        hardware.append(Part.makeCylinder(1.0, 12.0, App.Vector(x, 16.5, doc.Dims.TotalHeight.Value - 12.0)))
    metal = Part.makeCompound(hardware)
    results["antenna_metal_intersection_mm3"] = metal.common(antenna).Volume
    results["antenna_metal_gap_mm"] = metal.distToShape(antenna)[0]
    assert results["antenna_metal_intersection_mm3"] < 1e-7
    assert enclosure.common(metal).Volume < 1e-7
    results["hardware_enclosure_intersection_mm3"] = enclosure.common(metal).Volume
    vertices = [App.Vector(x, y, doc.Dims.BoardZ.Value) for x, y in provenance["outline_polygon_mm"]]
    contact_face = Part.Face(Part.makePolygon(vertices + [vertices[0]]))
    contacts = {name: doc.getObject(name + "Support").Shape.common(contact_face).Area
                for name in ("HeadLeft", "HeadRight", "FootLeft")}
    assert all(area > 0.5 for area in contacts.values()), contacts
    results["board_support"] = {"ledge_contact_areas_mm2": contacts, "top_retention_gap_mm": 0.25,
                                 "edge_stop_gap_mm": 0.2, "foot_stop_gap_mm": 0.25,
                                 "chamfer_key_gap_mm": board.distToShape(doc.ChamferKey.Shape)[0]}
    return results


def mesh_export(name, shape, components):
    mesh = MeshPart.meshFromShape(Shape=shape, LinearDeflection=0.06, AngularDeflection=0.20, Relative=False)
    points, triangles = mesh.Topology
    mesh = Mesh.Mesh([[App.Vector(*(round(value, 6) for value in points[index])) for index in triangle]
                      for triangle in triangles])
    path = OUTPUT / name
    mesh.write(str(path))
    reopened = Mesh.Mesh(str(path))
    finite = all(math.isfinite(value) for point in reopened.Points for value in point.Vector)
    result = {"coordinate_quantization_mm": 0.000001, "facets": reopened.CountFacets, "components": reopened.countComponents(),
              "watertight": reopened.isSolid(), "finite": finite,
              "non_manifold": reopened.hasNonManifolds(), "invalid_neighbourhood": reopened.hasInvalidNeighbourhood(),
              "inconsistent_orientation": reopened.hasNonUniformOrientedFacets(), "volume_mm3": reopened.Volume}
    assert finite and result["watertight"] and not any(result[key] for key in
                                                      ("non_manifold", "invalid_neighbourhood", "inconsistent_orientation")), (name, result)
    assert result["components"] == components and result["volume_mm3"] > 0
    assert abs(reopened.Volume - shape.Volume) / shape.Volume < 0.01
    return result


def print_shapes(base, lid):
    base_print, lid_print = base.copy(), lid.copy()
    base_print.translate(App.Vector(-base.BoundBox.XMin, -base.BoundBox.YMin, 0))
    lid_print.rotate(App.Vector(0, 0, 0), App.Vector(1, 0, 0), 180)
    bounds = lid_print.BoundBox
    lid_print.translate(App.Vector(-bounds.XMin, -bounds.YMin, -bounds.ZMin))
    layout_lid = lid_print.copy()
    layout_lid.translate(App.Vector(base_print.BoundBox.XLength + 8, 0, 0))
    return base_print, lid_print, Part.makeCompound([base_print, layout_lid])


def parameter_check(path):
    doc = App.openDocument(str(path))
    doc.recompute()
    assert not any(obj.TypeId == "PartDesign::FeaturePython" or obj.TypeId == "Part::FeaturePython" for obj in doc.Objects)
    before = {"width_mm": doc.Base.Shape.BoundBox.XLength, "base_volume_mm3": doc.Base.Shape.Volume,
              "lid_volume_mm3": doc.Lid.Shape.Volume}
    cell = next("B" + str(row) for row in range(1, 50) if doc.Dims.getAlias("B" + str(row)) == "Wall")
    doc.Dims.set(cell, "2.0 mm")
    doc.recompute()
    after = {"width_mm": doc.Base.Shape.BoundBox.XLength, "base_volume_mm3": doc.Base.Shape.Volume,
             "lid_volume_mm3": doc.Lid.Shape.Volume}
    assert abs(after["width_mm"] - before["width_mm"] - 0.8) < 1e-6
    assert after["base_volume_mm3"] > before["base_volume_mm3"] and after["lid_volume_mm3"] > before["lid_volume_mm3"]
    assert doc.Base.Shape.isValid() and doc.Lid.Shape.isValid()
    assert doc.Base.Shape.common(doc.Lid.Shape).Volume < 1e-7
    App.closeDocument(doc.Name)
    return {"reopened_native_document": True, "proxy_required": False, "edit": "Dims.Wall 1.6 -> 2.0 mm",
            "before": before, "after": after, "saved_artifact_kept_at_default": True}


def saved_visibility(path, objects):
    root = ET.Element("GuiDocument", SchemaVersion="1")
    providers = ET.SubElement(root, "ViewProviderData", Count=str(len(objects)))
    for obj in objects:
        provider = ET.SubElement(providers, "ViewProvider", name=obj.Name, expanded="0")
        properties = ET.SubElement(provider, "Properties", Count="1")
        prop = ET.SubElement(properties, "Property", name="Visibility", type="App::PropertyBool")
        ET.SubElement(prop, "Bool", value="true" if obj.Name in ("Base", "Lid", "Dims") else "false")
    with zipfile.ZipFile(path) as archive:
        members = [(name, archive.read(name)) for name in archive.namelist() if name != "GuiDocument.xml"]
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name, data in members:
            archive.writestr(name, data)
        archive.writestr("GuiDocument.xml", ET.tostring(root, encoding="utf-8", xml_declaration=True))


def bundle_builder():
    with zipfile.ZipFile(HERE / "builder.zip", "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name in ("build.py", "features.py", "source.py", "README.md", "provenance.json"):
            info = zipfile.ZipInfo("case/" + name, date_time=(2026, 10, 5, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, (HERE / name).read_bytes())


def render_preview(base, lid, doc, provenance):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from mpl_toolkits.mplot3d.art3d import Poly3DCollection
    figure = plt.figure(figsize=(12, 5))
    for index, title in enumerate(("Base + source-derived PCB / component envelopes", "Two parts in print orientation"), 1):
        axis = figure.add_subplot(1, 2, index, projection="3d")
        if index == 1:
            shapes = [(base, "#477fbb", 0.75), (doc.PCBEnvelope.Shape, "#23845c", 0.8)]
            shapes += [(obj.Shape, "#e3a04c", 0.45) for obj in doc.References.Group if obj.Name.startswith("Envelope")]
        else:
            base_print, lid_print, layout = print_shapes(base, lid)
            shapes = [(base_print, "#477fbb", 1), (layout.Solids[1], "#79a4d4", 1)]
        points = []
        for shape, color, alpha in shapes:
            vertices, triangles = shape.tessellate(0.12)
            faces = [[tuple(vertices[vertex]) for vertex in triangle] for triangle in triangles]
            axis.add_collection3d(Poly3DCollection(faces, facecolor=color, alpha=alpha, linewidth=0.05, edgecolor="#25364a"))
            points.extend(tuple(vertex) for vertex in vertices)
        axis.auto_scale_xyz(*zip(*points))
        axis.set_box_aspect((max(point[0] for point in points) - min(point[0] for point in points),
                             max(point[1] for point in points) - min(point[1] for point in points), 14))
        axis.view_init(elev=42, azim=-65)
        axis.set_title(title, fontsize=10)
        axis.set_xlabel("X mm"); axis.set_ylabel("Y mm"); axis.set_zlabel("Z mm")
    figure.suptitle("Lights case · PROTOTYPE · physical fit unverified")
    figure.tight_layout()
    figure.savefig(OUTPUT / "review.png", dpi=150, metadata={"Software": "Lights native FreeCAD geometry review"})
    plt.close(figure)


def main():
    OUTPUT.mkdir(exist_ok=True)
    provenance, input_evidence = load_input(ROOT / SOURCE, HERE / "provenance.json")
    (HERE / "provenance.json").write_text(json.dumps(provenance, indent=2) + "\n")
    doc = build(provenance)
    report = {"status": "PASS - geometry screens only; physical fit unverified",
              "freecad_version": ".".join(App.Version()[:3]), "gui_up": App.GuiUp,
              "source_sha256": provenance["source_sha256"], "input": input_evidence,
              "geometry": verify_geometry(doc, provenance)}
    base, lid = doc.Base.Shape, doc.Lid.Shape
    base_print, lid_print, layout = print_shapes(base, lid)
    report["stl"] = {name: mesh_export(name, shape, components) for name, shape, components in
                     (("base.stl", base_print, 1), ("lid.stl", lid_print, 1), ("print-layout.stl", layout, 2))}
    step = OUTPUT / "lights-case.step"
    Part.export([doc.Base, doc.Lid], str(step))
    step_shape = Part.Shape()
    step_shape.read(str(step))
    report["step_roundtrip"] = shape_check(step_shape)
    assert step_shape.isValid() and len(step_shape.Solids) == 2
    assert abs(step_shape.Volume - base.Volume - lid.Volume) < 1e-5
    native = OUTPUT / "lights-case.FCStd"
    doc.saveAs(str(native))
    saved_visibility(native, doc.Objects)
    report["dimensions_mm"] = {name: getattr(doc.Dims, name).Value for name in
                               ("OuterWidth", "OuterLength", "TotalHeight", "Wall", "Floor", "Cap", "BoardZ", "BoardTop", "SeamZ")}
    render_preview(base, lid, doc, provenance)
    App.closeDocument(doc.Name)
    report["parameter_recompute"] = parameter_check(native)
    with zipfile.ZipFile(native) as archive:
        native_text = b"\n".join(archive.read(name) for name in archive.namelist() if name.endswith(".xml"))
    serialized = native_text + step.read_bytes()
    forbidden = (b"/home/", b"carlos", b"lights-freecad-case", b".codex", b"/tmp/")
    assert not any(token in serialized.lower() for token in forbidden), "private metadata in native/STEP serialization"
    report["serialization"] = {"native_xml_and_step_private_tokens_absent": True,
                               "fcstd_members": sorted(zipfile.ZipFile(native).namelist())}
    for backup in OUTPUT.glob("*.FCStd1"):
        backup.unlink()
    report["sha256"] = {str(path.relative_to(HERE)): hashlib.sha256(path.read_bytes()).hexdigest()
                        for path in sorted(OUTPUT.iterdir()) if path.is_file()}
    report["source_and_builder_sha256"] = {name: hashlib.sha256((HERE / name).read_bytes()).hexdigest()
                                           for name in ("build.py", "features.py", "source.py", "provenance.json")}
    bundle_builder()
    report["sha256"]["builder.zip"] = hashlib.sha256((HERE / "builder.zip").read_bytes()).hexdigest()
    (HERE / "verification.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({"status": report["status"], "input": input_evidence, "dimensions_mm": report["dimensions_mm"],
                      "stl_facets": {name: check["facets"] for name, check in report["stl"].items()}}, indent=2))


if __name__ == "__main__":
    main()
