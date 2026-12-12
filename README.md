# Lights

[Open Lights](https://karpatic.github.io/lights/bt.html) to animate a strip from the microphone on your phone. [Open WebDeckDJ](https://karpatic.github.io/webdeckdj/) to drive it from a DJ mix.

The notebook dashboard in [index.html](index.html) links to the [Lights controller](bt.html). The controller previews all 31 effects and layered scenes locally, using the firmware renderer compiled to WebAssembly. Bluetooth is optional for the preview.

Start with `PROJECT_STATE.md` for current status and resume order.

## Use the phone microphone

Open [the controller](bt.html) in Chrome on Android over HTTPS. It works as a static page under a GitHub Pages project path. A plain HTTP link to a laptop's LAN address will leave microphone and Bluetooth access unavailable.

1. Check the LED count beside the preview before connecting. Tap it to edit the count. The first preset on a small touchscreen starts at 15. **Presets → Save current** keeps changes to this preset on this browser.
2. Tap **Start mic**, allow microphone access and give **Auto level** a couple of seconds to learn the room. Try **Music response → Try a mix → Three bands** for three groups of five LEDs.
3. Disconnect any other controller from the board. Tap **Connect Bluetooth** and select **Music Strip**. Connecting applies the current preset. A running mic drives a compatible strip automatically, in either connection order. Uncheck **Send to strip** to keep listening in preview only.
4. Keep Lights visible. **Stop mic** releases the microphone and restores the unmodulated controls. Leaving the page also stops capture. Closing a tab abruptly or losing Bluetooth can leave the last values on the strip.

The mic hears the room. Audio stays in the browser and never plays through the speaker. Only light settings go to the ESP32.

**Auto level** follows changes in bass, mids and highs even when the overall volume stays high. If **Mic clipping** appears, move the phone farther from the speaker. To set a fixed input level, turn off **Auto level** and adjust **Mic gain**. Neither choice changes the strip's brightness limit.

For a level meter, choose **Percentage Tri-Color** and open **Music response**. Under **Music controls**, **Fill** changes how many LEDs light up at a steady brightness. **Brightness** keeps the length fixed and varies the light level. **Effect mix** opens the editable routes. Set **Fill (%)** and **Depth** to 100% for the full range from silence to all 15 LEDs.

Try **Pacifica** for waves that speed up with the bass or **Meteor** for sparks of high percussion and a trail that stretches with the bass. With the mic running, new effects start with their own responses. For **Solid Color**, room volume controls brightness. The percentage meters start on **Fill**. Open **Music response → Music controls → Effect mix** to edit the routes. Saved mixes keep their assignments. At zero brightness, manual edits still reach the strip while automatic music updates pause.

If the preview fails to load, the controls still work. **Retry preview** brings the simulation back without restarting the mic.

## Try it locally

Run `npm start` with Node 18.17 or newer. Open [the controller](http://localhost:8000/bt.html). Keep the tab visible for smooth playback.

1. Pick an effect or a layered preset. The preview follows the strip from left to right, then down to the next row. Shift rotates the preceding pattern, so try Static Tri-Color first. Sunrise and sunset durations use real minutes.
2. Open **Music response**, choose **Try a mix → Three bands** and press **Test beat**. On 15 LEDs each band gets five pixels. For your own music choose **Audio file** or **Tab audio**. Choose **Music controls → Effect mix** to start with the selected effect's own routes.
3. Choose the frequency, response, destination and signed amount for each route. **Depth** blends between the original pattern and the music. **Save current** stores the draft with this local preset. **Save file** downloads a portable pattern and its routes.
4. For a DJ set, disconnect the controller, open **Audio FX** in WebDeckDJ and choose **Open mix**. WebDeckDJ follows its own master and connects directly to Music Strip. Use **Open mix** in Lights to bring an edited file back as a new preset. The receiving app keeps its own LED count, brightness and hardware settings.
5. For files, the test beat and tab audio, connect the intended device and check **Send to strip**. Live firmware and older protocol 2 boards with instant transitions are supported. Music updates run at most ten times per second. Pausing the audio or pressing **Stop** restores the authored values. **Pause preview** affects only the canvas.

Try **Shoreline** to blend two patterns by hand. **Cue A** and **Cue B** preview either side privately. **Side step** swaps the end colors on strong bass hits. In WebDeckDJ, **Link DJ fader** ties the lights to the crossfader, and **Lights practice** in the crate has two short recordings for trying a transition.

See the [music guide and JavaScript API](music/README.md) and [integration study](music/study.md).

## Project Map

- Browser app shell and notebook router: `index.html`, `index.css`
- Active notebooks: `ipynb/`
- BLE controller: `bt.html`, `bt.css`, `lights.js`
- Strip simulation and audio inputs live in `preview/`. Shared audio controls live in `music/`.
- Browser file/Web Serial tooling: `upload.html`, `web.js`
- Firmware and lighting modes: `src/`, `platformio.ini`
- Earlier firmware/reference sketches: `lightstrip/`
- Compact ESP32-S3 controller hardware: `hardware/compact-esp32-s3-led-controller-v2/`
- Media/reference assets used by notebooks: `rsc/`

## Firmware and hardware limits

- Web Bluetooth supports correlated applied/error responses on a separate status characteristic, stable read-only capability snapshots, and legacy negotiation only after an actual `Ready`/`OK` response. Classic ESP32 builds use a 3000 mA ceiling for the user-assumed 5V / 15W, 300-LED setup; the S3 prototype retains a zero ceiling. Final-frame brightness/current scaling remains enabled.
- V2 hardware targets ESP32-S3-MINI-1-N8 and GPIO18 through a 5 V AHCT buffer. Firmware compilation now covers that configuration; electrical, fixture, current, timing and BLE bench validation remain release gates.
- The [serial page](upload.html) displays local source files and serial logs. Browser flashing is disabled because the firmware has no upload handler. Use PlatformIO with the matching board environment.
- The firmware targets 40 frames per second up to 500 LEDs, tapering to 20 at 1,000. Transfers cover the configured strip, with one extra tail clear after shortening. These are scheduling targets. The simulator cannot measure a board's timing, current or radio behavior.
- ESP32 mesh behavior is documented in the ESP32 and plan notebooks as ESP-NOW/ad-hoc mesh work. The checked-in firmware does not yet implement that mesh network.

## Active Hardware

- Revision: `Compact ESP32-S3 USB LED Controller V2`
- Status: design in progress; not fabrication-ready
- Module: ESP32-S3-MINI-1-N8 with 8 MB flash and embedded antenna
- Latest checked-in recovery snapshot: verified 19 × 23 mm 2026-08-04 recovery/reference snapshot with current EasyEDA source, selected automation, verification evidence, and current board image
- Snapshot metrics: two copper layers, 22 footprints, 45 copper tracks plus one outline track, 28 vias, two filled copper areas, 11/11 nets, and EasyEDA DRC 0
- Input: regulated 5 V pigtail landing; no bare LiPo support
- LED output: protected 5 V, level-shifted DATA, and common GND
- LED data path: GPIO18 through a 5 V AHCT buffer and 33 ohm series resistor
- Programming: six-pad UART fixture carrying 5V, GND, TX, RX, EN, and BOOT/GPIO0
- Assembly intent: JLC assembles ordinary bottom-side SMT; Carlos installs/reflows the top-side ESP32 module and handles pigtails separately
- Hardware authority: [`hardware/compact-esp32-s3-led-controller-v2/DESIGN.md`](hardware/compact-esp32-s3-led-controller-v2/DESIGN.md)

The latest checked-in hardware recovery point is the verified 19 × 23 mm snapshot under [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-04/`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-04/README.md). It captures the current EasyEDA source after V2 was restored/reopened from disk following the rejected V3 experiment, plus deterministic automation, verification JSON, a verified manifest, and Carlos's current board image. It is still not fabrication-ready and not final visual-layout acceptance.

EasyEDA remains the mutable PCB design authority. The repository snapshot is a recovery/reference archive, not an order package or substitute for release review.

The earlier 18 × 27 mm connector-first recovery snapshot remains under [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-03/`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-08-03/README.md), and the earlier no-USB 18 × 32 mm routed baseline remains under [`hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-07-31/`](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-07-31/README.md). Carlos's 18 × 29 mm top/bottom screenshots and the reason that compact placement was rejected are preserved as superseded historical review evidence under [`hardware/compact-esp32-s3-led-controller-v2/reviews/2026-07-31/`](hardware/compact-esp32-s3-led-controller-v2/reviews/2026-07-31/README.md). The later V3 document, placement script, and seed were deleted after rejection and should not be treated as retained design work.

The earlier [`2026-07-30` snapshot](hardware/compact-esp32-s3-led-controller-v2/snapshots/2026-07-30/README.md) is intentionally retained as historical transition evidence. Its USB-era source and old fixture geometry are not the current design and must not be manufactured.

## Local Verification

```bash
npm test
npm run build
npm start
```

`npm run build` checks the notebooks, links, runtime files and bundled renderer fingerprint. The bundled preview runs without a compiler. After changing firmware, host stubs or the renderer bridge, run `WASI_SDK_PATH=/path/to/wasi-sdk-25.0 npm run build:preview`. The builder uses ArduinoJson 6.21.6 from `.pio/libdeps/esp32dev/ArduinoJson/src` or `ARDUINOJSON_DIR`. Include the refreshed `preview/renderer.wasm` and `preview/renderer.sha256` with the source change.

`npm test` runs the browser client, bundled renderer and firmware with host I/O mocks. See [test requirements and board-build commands](tests/host/README.md).
