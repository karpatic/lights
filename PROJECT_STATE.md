# Lights Project State

> **2026-12-12 music update.** Lights and WebDeckDJ share the [music library](music/README.md). Both apps can pair patterns, cue a side locally, switch on strong attacks with Step and exchange the blend as one file. WebDeckDJ can follow its audio crossfader and MIDI. The board still receives one scene. The [study](music/study.md) covers the two firmware models, timing, controller limits and remaining physical checks.

> **2026-12-11 controller update.** Open [Lights](bt.html) for live edits, saved presets, layered scenes, strip simulation and music response. The browser remembers the exact BLE device and shows application errors with a retry option. The firmware distinguishes live changes from preset transitions and checks scene memory before accepting a scene. Verification used host tests, isolated browsers and compile-only firmware builds. No physical device was tested.

## Current Truth

- Lights is one integrated active music/DJ lighting application, not a split collection of inactive side projects.
- The authoritative browser app is [`index.html`](index.html), rendered client-side from the active notebooks in [`ipynb/`](ipynb/).
- The notebook home links to [the controller](bt.html), which owns the controls and runs the [firmware preview](preview/renderer.cpp) locally.
- [`lights.js`](lights.js) writes JSON control payloads to the configured BLE characteristic for compatible flashed firmware.
- [`upload.html`](upload.html) and [`web.js`](web.js) provide a source viewer and a read-only serial monitor. Use PlatformIO for firmware uploads.
- [Music response](preview/music.mjs) accepts microphone input, a local file or a shared tab in Lights. WebDeckDJ uses its post-fader master and connects directly. Levels, hits and sustained sound can modulate controls on any of the 31 effects or individual scene layers. **Start mic** sends automatically while connected. Files and tabs require **Send to strip**. WebDeckDJ sends automatically while connected.
- ESP32 mesh behavior remains active product direction in the ESP32 and plan notebooks. The current firmware does not yet implement the ESP-NOW/ad-hoc mesh network.
- The active hardware target is [`Compact ESP32-S3 USB LED Controller V2`](hardware/compact-esp32-s3-led-controller-v2/DESIGN.md), still design-in-progress and not fabrication-ready.
- V2's latest checked-in immutable recovery/reference point is the verified 19 × 23 mm snapshot under [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-04/`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-04/README.md). It captures the current EasyEDA source, selected deterministic automation, verification evidence, and Carlos's current board image, but it is not a fabrication release or final visual-layout acceptance.
- The 2026-08-04 snapshot has two copper layers, 22 footprints, 45 copper tracks plus one outline track, 28 vias, two filled copper areas with five fill polygons, 11/11 connected nets, and fresh EasyEDA `DRC Errors (0)`.
- Current assembly intent: JLC assembles ordinary bottom-side SMT only; Carlos installs/reflows `U_ESP` on the otherwise SMT-empty top side; the top-side through-hole `J_5V_IN` and `J_LED` cable landings are user-installed pigtails. Copper remains two-layer; one-side assembly does not mean one copper layer.
- EasyEDA remains the mutable design authority. The repository snapshot is the checked-in recovery/reference archive, and there is still no shared EasyEDA cloud URL.
- The previous 2026-08-03 verified connector-first 18 × 27 mm routed snapshot remains checked-in history under [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-03/`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-03/README.md), but it is no longer the latest snapshot.
- The later V3 experiment was visually rejected and explicitly scrapped; its EasyEDA document, placement script, and seed were deleted. Do not present V3 as active or retained design work.
- The 18 × 29 mm compact experiment is superseded and remains rejected history: its vertically rotated PPTC raw-input pad overlaps the same-net 5 V input landing and crowds cable soldering access. Zero DRC did not make that mechanical arrangement acceptable.
- The 2026-08-04 19 × 23 mm checkpoint was restored/reopened from disk after V3 was scrapped and re-verified with no unsaved changes. It did not close independent design review, fabrication-rule confirmation, Gerber/drill inspection, BOM/CPL reconciliation, fixture regeneration, bench/thermal/RF testing, or firmware ESP32-S3/GPIO18/current-limit alignment.
- Carlos's old top/bottom screenshots and the superseded 18 × 29 mm placement review remain preserved under [`hardware/compact-esp32-s3-led-controller-v2/reviews/2026-07-31/`](hardware/compact-esp32-s3-led-controller-v2/reviews/2026-07-31/README.md).
- The current PlatformIO environments build for `lights_v1` (default, GPIO15), `lights_v4` and `esp32dev` (GPIO18), and `lights_s3` (GPIO18). Classic builds cap the software current model at 3000 mA. S3 retains a zero ceiling and renders black. Hardware behavior and current ratings remain unverified.
- V2 hardware uses ESP32-S3-MINI-1-N8 and routes LED data from GPIO18 through a 5 V AHCT buffer.

## Canonical Links

- Browser app shell and router: [`index.html`](index.html)
- Active site notebooks: [`ipynb/`](ipynb/)
- Notebook home/dashboard: [`ipynb/index.ipynb`](ipynb/index.ipynb)
- Standalone BLE controller: [`bt.html`](bt.html)
- BLE client logic: [`lights.js`](lights.js)
- Browser file/Web Serial page: [`upload.html`](upload.html)
- Browser file/Web Serial logic: [`web.js`](web.js)
- Firmware entry point: [`src/main.cpp`](src/main.cpp)
- Firmware BLE parsing: [`src/communications.cpp`](src/communications.cpp)
- PlatformIO configuration: [`platformio.ini`](platformio.ini)
- Hardware authority: [`hardware/compact-esp32-s3-led-controller-v2/DESIGN.md`](hardware/compact-esp32-s3-led-controller-v2/DESIGN.md)
- Superseded compact-layout visual review: [`hardware/compact-esp32-s3-led-controller-v2/reviews/2026-07-31/README.md`](hardware/compact-esp32-s3-led-controller-v2/reviews/2026-07-31/README.md)
- Latest checked-in hardware recovery snapshot: [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-04/README.md`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-04/README.md)
- Earlier connector-first hardware recovery snapshot: [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-03/README.md`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-03/README.md)
- Earlier routed hardware recovery snapshot: [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-07-31/README.md`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-07-31/README.md)
- Earlier pre-routing recovery snapshot: [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-07-30/README.md`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-07-30/README.md)

## Active App Routes

- Lights: `#/`
- LEDs: `#/lights`
- Sound: `#/audio`
- Web: `#/web`
- Upload: `#/upload`
- WLED: `#/wled`
- ESP32: `#/esp32`
- Plan: `#/plan`
- Board Designs: `#/board_designs`
- Diagrams: `#/diagrams`
- Compliance: `#/compliance`

Friendly routes from the cleanup pass, such as `#/hardware`, `#/firmware`, `#/browser`, `#/flashing`, and `#/architecture`, are aliases into the restored route set.
The old `#/licensing` route remains a backward-compatible alias for Compliance.

## Implemented And Planned Flow

```text
Dashboard → bt.html → lights.js → Web Bluetooth → firmware → LED strip
                            |
                            +→ WebAssembly firmware renderer → strip preview

Lights mic, file or tab ───┐
WebDeckDJ master ─────────┴→ shared analyzer → routes → final controls
                                                      ├→ local firmware preview
                                                      └→ one connected ESP32 via BLE

Serial logs → upload.html read-only monitor
PlatformIO → board-specific firmware build and upload

ESP32 mesh planning
  |
  | future ESP-NOW/ad-hoc routing work
  v
multiple light nodes
```

## Firmware Compatibility Blockers

1. Bench-validate the added `lights_s3` environment on ESP32-S3-MINI-1-N8.
2. Verify the fixed GPIO18 S3 output through the actual V2 buffer and cable.
3. Calibrate and validate the implemented final-frame current model against the actual strip, supply and enclosure.
4. The classic-board setup uses the user-assumed 5V / 15W (3000 mA) supply budget; this does not establish a prototype/product current rating.
5. Measure remaining S3 BLE callback stack space under repeated six-node writes. The parser workspace is now shared under a mutex. Verify actual frame timing and BLE command latency on each board.
6. Validate six-pad UART programming and recovery through EN/BOOT/GPIO0.
7. Implement and test any ESP-NOW/ad-hoc mesh behavior before documenting it as firmware runtime.
8. Test BLE/RF range in the final enclosure and antenna keepout geometry.

## Hardware Release Blockers

Use [`DESIGN.md`](hardware/compact-esp32-s3-led-controller-v2/DESIGN.md) as the hardware source of truth. In short:

Published in checked-in recovery history:

- removed board-mounted USB-C and CC resistors;
- added the two-hole regulated `5V_IN/GND` input landing;
- regenerated and reconciled the no-USB schematic and PCB;
- completed a deterministic 18 × 32 mm routed baseline with connectivity, live DRC, and save/reopen verification;
- preserved the rejected 18 × 29 mm compact route as historical review evidence;
- accepted a connector-first 18 × 27 mm routed recovery point with 22 footprints, 53 total tracks, 30 vias, two persisted filled GND areas, 11/11 nets, and fresh zero-error EasyEDA DRC;
- aligned all five cable holes with 2.00 mm pads and 1.20 mm finished holes;
- changed the underside programming targets to a bottom-only, undrilled 3 × 2 field with 1.20 mm pads, 2.00 mm column pitch, and 3.00 mm row pitch;
- verified deterministic rerun idempotence plus save, real tab close, canonical PCB-child reopen, source-count persistence, fillData copper-fill persistence, and post-reopen zero DRC;
- published the restored 19 × 23 mm V2 checkpoint as the 2026-08-04 recovery/reference snapshot with current EasyEDA source, selected deterministic automation, verification JSON, README, manifest, and current board image.

Latest checked-in recovery snapshot:

- restored/reopened V2 after the rejected V3 was scrapped, with no unsaved changes;
- verified a 19 × 23 mm two-layer board with 22 footprints, 45 copper tracks plus one outline track, 28 vias, two filled copper areas, 11/11 connected nets, and fresh EasyEDA DRC 0;
- keeps `U_ESP` on the top, ordinary JLC-assembled SMT on the bottom, and through-hole pigtail landings on the top as user-installed hardware;
- remains a recovery/reference checkpoint, not a fabrication-ready release or final visual-layout acceptance.

Remaining release gates:

1. Complete an independent schematic/layout review.
2. Confirm fabricator capability, stack-up, copper, clearance, annular-ring, and drill assumptions.
3. Generate and visually inspect Gerbers and drill files.
4. Reconcile BOM and pick-and-place outputs against the intended parts, transformed connector footprints, one-side JLC assembly, and `U_ESP` exclusion from JLC placement.
5. Regenerate and verify the programming fixture from the final accepted PCB geometry; do not reuse stale fixture artifacts.
6. Review manufacturer rules and archive the exact order package.
7. Bench-test LDO temperature, LED load/inrush, PPTC behavior, pigtails, enclosure thermal behavior, and RF range.
8. Align and validate firmware for ESP32-S3, GPIO18, and real current limiting.

## Verification

Use the repo scripts:

```bash
npm run build
npm test
npm start
```

`npm run build` checks the route map, notebooks, local runtime files and preview source fingerprint. `npm test` runs the host suite and WebAssembly renderer. See [local setup](README.md) and [verification instructions](tests/host/README.md).
