# Lights controller case — prototype 01

**PROTOTYPE / physical-fit unverified.** Controller only, for the exact `2026-09-28-repack-passives` candidate. No connector housing, LED strip, battery, fixture electronics or conductive enclosure material is modeled. No PCB hole is added. This is an engineering fit-screen prototype, not a fabrication or product release.

## Source and dimensions

When available, the builder extracts `hardware/compact-esp32-s3-led-controller-v2/candidates/2026-09-28-repack-passives/native/pcb-routed.json` from this repository. Otherwise it uses the included mechanically complete [provenance.json](provenance.json) snapshot after verifying its pinned SHA256 and expected geometry records. PCB UUID: `c1edde0ca79ee9ffbe697d95777acf22`. The snapshot preserves the recorded native-source hash, transformed vertices, all 27 footprint records, manufacturers, part numbers, native `3DModel` dimensions and provisional height labels. Snapshot mode does **not** claim to verify an absent raw PCB; `verification.json` explicitly records which input was used.

Coordinates are millimeters from the carrier head, viewed from above; native EasyEDA X/Y increase right/toward the cable foot. One native unit is **0.254 mm**. The layer-10 `TRACK/fresh_outline` centerline defines the clipped polygon, without adding stroke width. The closed module footprint body track defines the antenna overhang, rather than the stale document `BBox` or the older design's outline.

| Measure | Default, mm |
| --- | ---: |
| Carrier bounding box | 18.4999884 × 22.0000068 |
| Clipped head corner | approximately 1.5 × 1.5 |
| Board + module projected XY | 18.4999884 × 27.0531336 |
| Native module footprint XY | 15.5000198 × 20.5000098 |
| Antenna overhang | 5.0531268 |
| Enclosure outside | 34.6999884 × 37.2531336 × 12.3 |
| Wall / floor / cap | 1.6 / 1.6 / 1.6 |
| PCB underside / top above base floor plane | Z 4.85 / 6.45 |
| Lid underside / outer top | Z 10.7 / 12.3 |
| Bottom / top component clearance allowance | 1.0 / 1.0 |
| Lid skirt overlap / radial side clearance | 2.0 / 0.25 |
| Lid skirt thickness / board retention gap | 1.2 / 0.25 |
| Foot cable opening | 19.5 wide × 5.85 high |

The module footprint body is a mechanical proxy, not a supplier-certified solid. Native H metadata supplies nominal heights for C1/C2/C4/C6/C8 (0.8), C3/C5/C7 (1.3), F1 (1.0) and L1 (0.9). The native model names do **not** give heights for the module, resistors, TVS devices, LDO or buffer. Their screens use **3.0 mm module / 2.0 mm bottom** provisionally. PCB thickness **1.6 mm**, solder allowance **0.25 mm**, component XY margin **0.25 mm**, print fit and assembled tolerances are all provisional. Bodies with L/W metadata are conservatively screened in both orientations and unioned with actual pad extents; arbitrary silk decoration is excluded.

## Closure, support and access

- Two **M2 × 12 mm pan-head machine screws**, with head diameter at most **4.4 mm** and head height at most **1.5 mm**, and two ordinary **M2 hex nuts, 4.0 mm across flats × 1.6 mm thick**. No washers in this prototype. Nuts enter from below into **4.3 mm AF × 2.0 mm deep** pockets. Through-bores are **2.4 mm**; bosses are **6.0 mm** diameter. Check actual hardware and printed pocket fit before assembly.
- Screw axes are at **(-3.8,16.5)** and **(22.2999884,16.5)**, outside the PCB and toward the cable foot. Metal envelopes are checked clear of the full antenna region. Nonconductive printed plastic surrounds the antenna; that does not establish RF performance.
- Three 0.8 mm-wide ribs support only carrier edges: left at Y=2.0–2.8, right at Y=4.2–5.0, left at Y=17.8–18.6. They reach 0.7 mm onto the carrier. Edge stops, a clipped-corner key and a foot stop locate it without drilling or pressing on the module. Matching lid retainers leave 0.25 mm vertical slack. Copper/via/mask abrasion and real-board retention still require inspection.
- The skirt is relieved around the bosses and foot cable exit. All base/lid printable material is a single connected solid per part. Hardware and PCB reference envelopes are excluded from printable exports.
- The five original cable pads retain their source positions: LED GND/DATA/5V at X=2/5/8; input GND/5V at X=11/17; all near Y=20.5. A broad foot exit avoids promising an unmeasured cable diameter. Two pairs of **1.5 × 3.0 mm** floor slots accept small ties around separate LED/input bundles; tie clearance and strain relief are untested, and no cable clamp force rating is claimed.
- A floor window exposes the original two-column, three-row underside programming field. Its access is geometrically screened with 1.8 mm square probe corridors; probe shoulders, support and electrical access are not fixture-qualified. **U4/5V_LOGIC remains sense-only; never power through it.** A second floor window exposes the cable solder row. Prefer soldering and inspecting pigtails outside the enclosure, then installing the board; remove the lid and lift out the board for service.

## Print and assemble

1. Start with nonconductive PETG, 0.4 mm nozzle, 0.2 mm layers and at least four perimeters. Treat these as trial settings. Slice `base.stl` **floor down** and `lid.stl` **outer cap down**; both exports already have their minimum Z at zero. `print-layout.stl` contains the same correctly oriented parts, 8 mm apart. The STEP file preserves the closed assembly for CAD inspection.
2. Inspect the slicer preview, especially the short relief arches beside the bosses and underside nut pockets. Bridging or local supports may be necessary. Deburr the cable exit, nut pockets and bores; do not force a poor fit.
3. With power disconnected, trial-fit the actual assembled board, antenna, solder joints and harness. Check that all support contact is on the intended bare edge zones. Insert nuts from below; put the clipped board corner against its key; secure pigtails to the two floor tie pairs without pulling on pads.
4. Fit the lid skirt; tighten the two screws lightly while holding the nuts in place. Confirm screw tips do not protrude or touch wiring. Lift off the lid to service the board; verify retention and probe access before powered testing.

Physical-fit, hardware engagement, print shrinkage, latch-free lid retention, solder/insulation clearance, wire bend radius, abrasion, probe access, cable strain relief, heat, RF, electrical safety and waterproofing remain unverified. Do not infer a current rating or protection rating from geometry checks. PCB release gates in the design record remain open.

## Rebuild and edit

Run from the repository root with system FreeCAD 0.20.2:

```sh
env -u DISPLAY MPLCONFIGDIR=case/.matplotlib /usr/bin/python3 case/build.py
/usr/bin/python3 -m py_compile case/build.py case/features.py case/source.py
node --check case/viewer.mjs
node case/check-site.mjs
node validate-site.js
```

`build.py` inserts `/usr/lib/freecad/lib`; it runs with `GuiUp == 0`. Matplotlib creates the static engineering review image from the actual FreeCAD tessellation. No OpenSCAD, external worker, browser, Python proxy or npm installation is involved. Rebuild overwrites only generated files under `case/`. The builder ZIP includes the three Python sources, this guide and the validated provenance snapshot. Extract it into an empty directory and run the first command above there; the included `case/` directory can rebuild all CAD exports and internal checks without a repository checkout or native PCB. System FreeCAD 0.20.2 and Matplotlib are still required. Page checks require the full public checkout's viewer files. In a checkout containing the native candidate, fresh extraction takes precedence; a changed or incomplete fallback snapshot fails explicitly rather than silently substituting geometry.

Open [assets/lights-case.FCStd](assets/lights-case.FCStd) in FreeCAD. `Dims` is a native spreadsheet; edit the **B-column** values and recompute. Wall, floor, cap, clearances, overlap and retention are linked through native expressions and native Part booleans/extrusions. The scripted check closes and reopens the actual FCStd, changes **Wall from 1.6 to 2.0 mm**, recomputes, and confirms the real base/lid volumes and outside width change. It does not resave that trial over the default artifact. Show `Base` and `Lid`; the `References` group contains board/component envelopes for inspection, not printable parts.

PCB vertices, support Y locations, nut AF profile, pad windows and cable/tie layout are source-specific generator choices. Do not change the board source dimensions independently and assume the resulting placement remains valid. Change those features through the builder and rerun all checks. Extreme spreadsheet values can invalidate booleans or clearances; a native recompute alone does not recertify fit. After GUI edits, export base floor-down and lid outer-face-down, and recheck intersections.

## Executed verification

[verification.json](verification.json) contains measured positive volumes, one valid solid per part, assembly/PCB/component intersections, expanded component gaps, original pad access, antenna-to-metal separation, finite consistently oriented manifold watertight STL meshes, component counts, STEP and STL readback, the reopened native parameter test, source/artifact hashes and serialization metadata checks. Mesh coordinates are quantized to 0.000001 mm before native Mesh serialization to eliminate floating-point seam differences introduced by flipping the lid, without filling holes or changing design clearances. The report is generated only after these assertions pass; an assertion failure is a nonzero build exit, not a pass report.

[assets/review.png](assets/review.png) shows the actual base around the source-derived PCB/component envelopes and the print orientation. The page uses pinned local Three.js r160 `STLLoader` and `OrbitControls` modules; saved geometry loads immediately. `check-site.mjs` resolves local links, verifies generated hashes and parses every STL using the actual viewer loader, without opening a browser. Visual browser acceptance and publication belong to the parent integration pass.
