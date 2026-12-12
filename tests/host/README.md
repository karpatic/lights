Author: Codex app agent — 2026-09-22

# Bounded Lights verification

Run from the repository root. Requirements: Node, Python 3, g++, installed ArduinoJson 6.21.6 and PlatformIO dependencies. Install firmware dependencies with `pio run -e esp32dev`; host compilation uses `.pio/libdeps/esp32dev/ArduinoJson/src`, or an explicit `ARDUINOJSON_DIR` pointing to that version's source.

```sh
npm test
npm run build
pio run -e lights_v1 -e lights_v4 -e esp32dev -e lights_s3
node tests/host/browser-dom.cjs /path/to/chromium-or-headless-shell
```

`npm test` runs the actual lights.js in a Node VM with GATT/DOM/storage/timer mocks, generates all 31 real browser payloads, compiles actual firmware sources with I/O mocks and ASan/UBSan/float sanitizers, and executes bounded checks. It fails nonzero on assertions or sanitizer/process failures. All generated files stay in ignored `.test-output/`.

- The WebAssembly preview runs all 31 single effects through the final output model, plus 37 layered payloads. It also checks the adaptive frame interval, zero budget, invalid commands and audio modulation. Rebuild the bundled renderer as described in the [README](../../README.md) after changing C++.
- The live tests cover the browser write queue, exact-device reconnect, preset isolation, layer seeds, unavailable scene memory, 25/50 ms timing, actual RGB output, all 101 Meteor speed settings, rollover, sustained bounce height, Fireworks clearing, Heartbeat intensity and short-strip Perlin Move.
- 130 original review diagnostic/boundary cases cover 31 modes at four strip/control configurations plus six diagnostics. Each mode runs 240 frames.
- 114 visible effect controls, both initial settings and live edits, with deterministic seeds/time. These prove influence on rendered sequences, not visual quality or unique response at every slider increment.
- Focused assertions: malformed/unknown commands and types; canonical count; FIFO/error/applied behavior and overflow; readback; Heartbeat envelope; moving independent sweeps; immutable Breath; interrupted/repeated-update transitions; bounce round trips/full wipes; percentages; Tetrix pixel-zero landing; final-frame brightness/current budgets, including zero.
- 31 modes × four sequential resizes/re-entry, 8,680 frames with edits; host `new` counter asserts no rendering allocations. An additional 961 ordered transitions assert captured displayed sources, one show per update and no allocations.
- Browser VM tests: normalization, control visibility, evidenced Ready/OK legacy negotiation, coalescing, initial failure, correlated applied/error, stale IDs, application timeout, transport failure, disconnect and bounded retries.
- Independent-review regressions: capability fragments remain stable across render status and command writes; an incoming original-UUID command survives a render notification before its callback; read/status ATT permissions; original-UUID ID-less compatibility; full-sun → sunset continuity and endpoints. `review.cpp` checks application invariants with mocked GATT event boundaries, not the complete BLE stack. `browser-review.cjs` covers 20 negotiation/error cases including failed/timed-out discovery and reads, old/new protocol-2 layouts, Ready/OK, invalid responses, and legacy rejection visibility.
- Optional Chromium test uses the real bt.html DOM, actual lights.js, an isolated profile and mocked Bluetooth. It checks every mode's field visibility and payload, actual bound input events, labels/ranges, fixed pin and visible applied/zero-ceiling status. It opens no physical device and needs no web server.

For responsive layout, keyboard and audio integration, set `PUPPETEER_PATH` to an installed Puppeteer module. Run `npm start` in a second terminal for the music test. The tests use an isolated Chromium with simulated audio input and Bluetooth.

```sh
node tests/host/controller-ux.cjs /path/to/chromium-or-headless-shell
node tests/host/music-browser.cjs /path/to/chromium-or-headless-shell
```

Run `node tests/host/microphone-browser.mjs` with Playwright installed or `PLAYWRIGHT_MODULE` pointing to its ESM entry. Set `CHROME_BIN` to your Chromium executable and `LIGHTS_TEST_URL` if the controller is served somewhere other than `http://127.0.0.1:8000/bt.html`. The isolated browser uses a generated WAVE as a fake microphone. It checks both connection orders, the 15-LED touch default, canvas pixels, BLE writes, output opt-out, restoration, denied and late permission, interruptions and source changes.

Focused reruns after building the host targets:

```sh
node tests/host/browser-review.cjs
ASAN_OPTIONS=detect_leaks=0 .test-output/review fragments
ASAN_OPTIONS=detect_leaks=0 .test-output/review fragments-write
ASAN_OPTIONS=detect_leaks=0 .test-output/review write-race
ASAN_OPTIONS=detect_leaks=0 .test-output/sunrise-review
```

For the prepared-write tests, use a full Git checkout or set `LIGHTS_PUBLISHED_CLIENT` to the earlier published `lights.js` from 4d1cee07921f678f6fd2708140c534c639a6d800. Set `ARDUINO_ESP32_DIR` if the pinned Arduino ESP32 framework is outside `$HOME/.platformio/packages/framework-arduinoespressif32`.

The host tests use simulated output and radio behavior. They cannot establish physical timing, electrical limits or Bluetooth performance.
