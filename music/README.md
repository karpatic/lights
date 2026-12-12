# Music in Lights

A **pattern** is a single effect or a stack of layers. A **route** tells one part of that pattern how to listen. A **mix** holds the routes, Depth and Sensitivity, and an optional A/B blend. The effect keeps its own animation, colors and speed limits. This library runs in either app without a server connection between them.

## Try it

In [Lights](../bt.html), open **Music response**, choose **Try a mix → Three bands** and press **Test beat**. [Window Seat](../preview/window-seat.mp3) is an original 24-second instrumental at 120 BPM. Watch the bass first, then listen for keys around four seconds and hats around eight. Try **Depth** at 0% and bring it back up while the beat plays.

Choose **Audio file** for your own track. For room sound, tap **Start mic** next to the preview. **Auto level** continuously adjusts to the room. Turn it off for manual **Mic gain**. The phone adapts the signal before Level, Hit, Flow and Step. Opening a mix keeps its saved routes. [Phone setup](../README.md#use-the-phone-microphone) covers Bluetooth and permissions.

For a quick comparison, choose **Percentage Tri-Color** and open **Music response → Music controls**. **Fill** changes the lit length, **Brightness** changes the light level, and **Effect mix** lets you edit or resume the routes. **Fill (%)** sets the longest lit section and **Depth** controls how far it can shrink. Single controls follow the full mix on the mic unless you select a band.

In WebDeckDJ, load a track, press Play and open **Audio FX**. WebDeckDJ listens to the master directly, including the faders, master gain and samples. Headphone cue stays private.

| Starting point | What to listen for | A useful edit |
| --- | --- | --- |
| Three bands | Bass, mids and highs light successive thirds. On 15 LEDs each band has five pixels. | Change the highs from Level to Hit to isolate attacks. |
| Tidal sparks | Bass drives Pacifica speed. High hits reveal a Meteor. Mids extend its tail. A Breath modifier attached to that Meteor backs off on high notes. | Turn the Meteor opacity amount negative to let a hit uncover the water. |
| Aurora fade | Two bases run together. Bass raises the upper Aurora's opacity. High hits pull it back, revealing Plasma. | Route a different band to the top layer's opacity. |
| Relay | Two opposing Bass Step routes alternate the amber ends. The middle stays blue. | Lower Depth to light both ends at once. |
| Shoreline | Three bands on A and Tidal sparks on B both hear the audience mix. | Move the fader by hand or choose Link DJ fader in WebDeckDJ. |
| Kick flip | A bass attack brings in warm colors, then the waves return. | Select Shared and change Hit to Flow for a slower return. |
| Side step | Strong bass hits switch the colors at the ends. The middle LEDs stay violet. | Choose A or B and change one of its three swatches. |

**Depth** crossfades from the authored pattern at 0% to the routed result at 100%. WebDeckDJ also exposes this as **Audio mix** when Audio FX is closed. **Sensitivity** adjusts how softly or strongly the signal responds. Above 100% it lifts quiet material while leaving room for louder hits.

A positive amount follows the sound. A negative amount dips when the sound gets louder. New routes start at zero. The small line below each frequency selector shows the incoming response. The colored number is the resulting preview control value after combining all routes. A color level is relative to its swatch. A control with a ceiling of zero stays at zero.

Use **Gain** to dim a layer's color. Use **Opacity** to reveal what is underneath. A modifier's opacity blends its parent with the modified result. An opaque layer with zero gain can still cover the one below. Layer IDs address parts of the same strip pattern. Every recipient would get the same pattern.

## Mix two patterns

1. Select a pattern for A. **Blend with** offers saved Lights presets or recent WebDeckDJ mixes, three starting points, all 31 effects and **Open file as B**. The new blend starts fully on A. Both sides keep their routes and use A's Depth and Sensitivity.
2. **Cue A** or **Cue B** opens a private row showing that pattern against the same master audio. Press it again to close. Cueing sends nothing and leaves the music alone. This second simulation starts its own animation clock. It shows up to 36 evenly spaced samples for long strips and all 15 pixels for a 15-LED strip.
3. **Light blend** moves from A at 0% to B at 100%. **Link DJ fader** makes the light balance follow the audio crossfader, including MIDI, even with Audio FX closed. The connection is one way. Moving a light slider never changes the audio. Unlink to move the lights independently.
4. **All**, **A**, **B** and **Shared** filter the route rows without changing playback. The counts refer to routes. A1 means layer 1 in A. B3 means layer 3 in B. A and B also expose the editable swatches on that side. A color edit is live if that side is visible.
5. Move completely to A to **Load B**, or completely to B to **Load A**. Pick the next pattern while watching its private cue. The playing side keeps its IDs, seeds and routes. Use **Keep A** or **Keep B** to take a single side back out as an editable layered scene.

A pair uses one ordinary scene on a single shared strip. It can have up to six nodes including helper layers and 18 routes in total. A modifier needs a surface. A sparse effect can need a black background. This is why two effects sometimes occupy more than two layers. A pair that will not fit is refused before changing the current mix. Turning a running single effect into its first scene can restart its animation.

### Let the music move the fader

Choose **Shoreline**, move fully toward B, then select **Shared → + Route**. Leave the target at **A/B blend**. Set the source to **Bass**, choose **Step**, and raise Amount to 100%. Set Depth to 100% for a full handoff. Switch Step to Hit and compare how long B remains visible.

When a route controls the blend, the slider sets the maximum share of B. The marker and percentages show the current preview balance. At zero B, music cannot expose B. At full B, the music can still expose A. Set Depth to zero to load A safely in this case. A level and B level adjust the strength of a whole side. Strip brightness affects both.

A **Step** route holds its value between strong attacks. It can drive any target, from a fill amount to an overlay's opacity. It listens for distinct rises in the selected band and resets after sustained quiet. It can skip subtle notes and respond to offbeats. Use the DJ link for a deliberate handoff.

## Move a mix between apps

1. Build a pattern in Lights. Choose **Music controls → Effect mix** for the starting routes. Edit the routes and choose **Save current** to keep the local preset.
2. **Save file** downloads a versioned `.lights.json` file. A single control exports as a single Level route. **Open mix** reads that file in either app. Importing into Lights creates a new preset using the receiving controller's hardware and brightness settings.
3. In WebDeckDJ choose **Connect Bluetooth** and select **Music Strip**. Disconnect the other controller first. Changes go live as you play. Open **Try a mix** for recent mixes in this panel session, or save a file to keep one.
4. **Disconnect** restores the authored values of the last active pattern and keeps that pattern on the strip. An existing scene on the board only exposes its summary. To edit its layers open the mix file and confirm the replacement.

A file contains a name, effect controls or up to six scene nodes, and 1–18 routes. Blends include both patterns and the fader position. Blends and mixes using Step use file version 2. Other mixes still use version 1. Full scenes still use schema 2. Cue selection and DJ linking stay in the current panel. It excludes audio, LED count, master brightness, GPIO, power limits, wire order and Bluetooth details. The ESP32 keeps its current rendered settings in RAM. The browser owns any saved presets.

## JavaScript API

Import [index.mjs](index.mjs) as a native ES module. A host can evaluate the same mix without any DOM, storage or device access.

```js
import { effectPatch, defaultMix, compileMix, encodeMixFile } from './music/index.mjs';

const pattern = effectPatch('sweep', { speed: 68, intensity: 80 });
const mix = defaultMix(pattern);
mix.routes[1] = { layer: 0, field: 'intensity', band: 'highs', shape: 'hit', amount: -75 };
const evaluate = compileMix(pattern, mix);
const frame = evaluate({ bass: { level: 0.7 }, highs: { hit: 1 } }, 20);
// frame.pattern.intensity is 26 and frame.brightness is 15.
// The authored intensity remains 80.
const json = encodeMixFile('Shorten the trail', pattern, mix);
```

- `effects`, `effectPatch` and `destinations` expose the registry, allowed settings and meaningful targets. `normalizePattern` strips hardware from a local controller snapshot. `decodeMixFile` validates the entire portable file, including layer references, before it is applied.
- Call `createAnalyzer(analyserNode)` once per connected audio graph. Call the returned function with monotonic milliseconds around every 25 ms. Alternatively, `createSignals(sampleRate, fftSize)` returns a function accepting a floating point dB spectrum and elapsed **seconds**. Keep the graph warm when changing effects.
- Each sample contains `bass` (35–220 Hz), `mids` (220–2600 Hz), `highs` (2600–14000 Hz) and `all` (35–14000 Hz). Each exposes four responses from 0 to 1. **Level** follows energy at the current gain, **Hit** catches local rises, **Flow** sustains motion across gaps, and **Step** toggles on strong attacks. No beat grid is required.
- For a slower output, create one `createHitWindow()` per link. Call `observe(sample, nowMs)` at analysis time and `read(sample, nowMs)` just before evaluating the next output. Call `consume()` when those hits have been used and `reset()` when switching patterns or sources. For an edit within a performance, `keepAttacks(oldPattern, oldMix, newPattern, newMix)` also accounts for a change to the hidden side. This keeps the strongest unsent rise per band for at most 150 ms. Level, Flow and Step stay current.
- A writer that retries explicit busy responses can keep the return value of `const restore = hits.consume()`. On rejection only, call `restore?.(nowMs)` just before trying again. It merges fresh attacks without extending their lifetime or carrying them into another pattern.
- Compile once per edit. `evaluate(signals, brightnessCeiling)` returns a fresh pattern, brightness, route levels and the strongest input. Layer 0 means the strip or a standalone effect. Other IDs refer to scene nodes, including attached modifiers. Use `adaptMix` after a structural edit to preserve stable IDs and give replaced effects fresh routes.
- For several inputs to one destination, each amount contributes its absolute percentage. Any share left below 100% stays at the original value. Above 100% the contributions are normalized by their total weight. Apply Depth once and round at the destination. RGB values scale by channel.
- For a fully known Solid Color, `solidLimit` and `musicBrightness` adapt the animated range to the receiver's current limiter. The firmware still enforces its own final-frame budget. Keep the original value for a dry mix and for restoration.
- Use `sceneTuple(scene)` at the wire boundary. A schema 2 scene requires a complete hardware envelope from the receiver. Only send absolute changed controls after the preceding command is acknowledged. A brightness-only update can leave the scene intact.

### Smaller layer updates

Both apps work with existing scene firmware. An ESP32 advertising `edits: 1`, `live: 1`, registry 1 and scene schema 2 can also receive just the changed layers. Check **Settings** in Lights or **Audio FX** on a connected WebDeckDJ scene for **Compact layer updates** or **Full scene updates**. The first scene on each connection always carries the complete pattern and hardware settings. This changes the size of each message without increasing the update rate.

Create one `createSceneEdits()` writer per compatible connection. Pass the full command to `writer.encode(command)` for live updates, then call `writer.applied(command, wire)` **only after the matching receipt**. For a full setup or restore, pass the same command twice to `applied`. On a missed receipt, send the full scene with a fresh ID before resuming edits. Discard the writer on disconnect.

For example, after full scene 41, this sets layer 2 to 85% opacity, 100% gain, speed 60 and intensity 74.

```json
{"id":42,"live":1,"edits":[41,[2,85,100,60,74]]}
```

Each row holds absolute values. If a color changes, append all three colors as packed RGB integers. A single command can include master `brightness` and up to six unique rows. The firmware rejects the whole change if the scene ID, layer IDs or values are invalid. Layer IDs refer to effects in one shared pattern, never to individual devices.

### Blending API

```js
import { examples, pairMix, compileMix, cueMix, replaceSide, hiddenSide,
         keepSide, dryPattern, sceneTuple } from './music/index.mjs';

const [bands, tide, aurora] = examples;
const pair = pairMix(bands, tide, 0);
const side = hiddenSide(pair.mix); // 'right'
const next = replaceSide(pair, side, aurora);
const { pattern, mix } = next;
const signals = { bass: { level: 0.72, hit: 1, step: 1 } };
const previewB = cueMix(pattern, mix, 'B')(signals, 40);
const balanced = { ...mix, blend: { ...mix.blend, position: 50 } };
const frame = compileMix(pattern, balanced)(signals, 40);
const wireScene = sceneTuple(frame.pattern.scene);
const baseScene = dryPattern(pattern, balanced);
const justA = keepSide(next, 'left');
```

Each input to `pairMix` needs a pattern and can supply a name and mix. The optional position defaults to 50. `hiddenSide` returns `null` when both sides can contribute. `replaceSide` rejects unsafe replacements. The first base layer of B marks the split. A modifier follows its parent even when their numeric IDs are far apart. Group targets at layer 0 use `blend`, `leftLevel` and `rightLevel`. Evaluated values appear in `frame.controls`.

`cueMix` returns a separate evaluator for the selected endpoint. Supply a separate renderer if you draw it. Send only the main frame to the strip. On Stop or deliberate disconnect, combine `dryPattern` with the original brightness. That keeps the chosen balance and strips out the momentary audio response.

## Maintaining the two copies

Lights owns the source. Run `npm run generate:effects` after editing `effects.json` or the controller's mode labels. Run `npm run build` and `npm test`. In WebDeckDJ run `node scripts/sync-lights-music.mjs` and then the same command with `--check`. Set `LIGHTS_DIR` if the checkouts are not siblings. The DJ bundle remains independently deployable.

With both apps served locally, `node tests/host/music-roundtrip.mjs` tests real downloads, reload and import through both UIs. Set `LIGHTS_TEST_URL`, `TEST_URL`, `CHROME_BIN` and `PLAYWRIGHT_MODULE` as needed. The separate `tests/host/music-browser.cjs` test accepts `LIGHTS_LEGACY=1` to exercise the instant-transition fallback.

See [the integration study](study.md) for timing, tradeoffs and physical test boundaries.

### Build the optional single-file controller

The [hosted controller](https://karpatic.github.io/lights/bt.html) needs no build step. To reproduce the [standalone download](https://github.com/karpatic/lights/releases/tag/audio-mixes-2026-12) from the Lights checkout, run these commands from the repository root.

```sh
npm install --prefix .test-output --no-save --no-package-lock esbuild@0.25.1
npm run build
node scripts/build-standalone.cjs
```

Serve `.test-output/lights-mic.html` over HTTPS or localhost for microphone and Bluetooth access. It includes the renderer, mix editor and test beat. The phone never needs to download a practice pack.
