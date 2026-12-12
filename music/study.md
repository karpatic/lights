# How WebDeckDJ drives a strip

Local integration study, December 12, 2026. Results below are from software renderers, recorded or synthetic audio, and a simulated Bluetooth peripheral. They describe behavior at the tested cadences. Actual wireless latency, ESP32 headroom, current draw and physical colors remain unmeasured.

## The musical idea

Let the pattern say what the strip can do. Give the DJ one control over how much the music changes it. At zero Depth the chosen pattern still runs on its own clock. At full Depth the mix can reshape several parts of it at once. Every intermediate position keeps the same layers and colors, so a DJ can bring the music in and out without rebuilding a scene.

Three choices make a route. Pick a sound, decide how it should move, then choose what it moves. A bass note has a sharp attack, a changing level and a longer swell. On a Meteor, the attack can reveal the head while the swell lengthens the trail. On Percentage Display, one direct connection from level to fill is enough. On a two-layer pattern a negative amount can make space for the layer underneath.

The most useful test on a short strip was separating these jobs. Three bands makes the frequency split visible with five LEDs per voice. Tidal sparks puts fast and slow responses on different controls. Aurora fade puts two competing responses on one control. Each uses the ordinary route editor and the same file format as a custom mix.

The DJ master is the shared source. A crossfade between decks changes all those inputs naturally. Routing a cue deck into the lights would reveal a track before the audience heard it. Independent per-deck lighting and addressing individual wearers are outside this design.

## What the experiments changed

| Observation | Design choice |
| --- | --- |
| Brightness alone correlated strongly with the music but could not change what the effect was doing. | Keep it as a single-control option. Give every effect its own editable combination of sources and destinations. |
| A fixed gain increase flattened sustained sound. At 200% sensitivity, the old hard clip put Flow at maximum for 95.8% of a scripted crossfade. | Above unity use `x * g / (1 + (g - 1) * x)`. The same Flow test retained contrast and had no clipped samples. |
| A transient can fall between two strip updates. Continuous level changes can also starve a rarer layer hit. | Sample at 40 Hz, hold new attacks for one sample and decay them. Only a full scene command consumes the 100 ms scene budget. A high hit in the timing regression reached 100% opacity instead of 65%. |
| An opaque black layer hides the pattern below, even at zero gain. | Use gain on the first base and opacity on upper layers. A modifier's opacity controls how much of its parent it changes. |
| A black or uniform previous frame has little for Shift to move. Sunrise speed represents minutes. Fireworks pauses only change after a burst. | Keep the stateful kernels, explain Shift and Sunrise in the editor, and avoid assigning audio to duration. Include a faster brightness response on slow effects. |
| On the older firmware every standalone Dual Color Sweep write also moves the heads. | Pace that effect by its clock. In a scene hold only the affected node while the other layers keep moving. |
| 300 white pixels at 80% in the 3000 mA simulation were pinned to nearly one level. | Scale music into the responsive range of the Solid Color model, preserving the exact dry ceiling. White recovered ten levels. At 15 pixels and 3000 mA this correction leaves every tested color alone. |
| Reconnecting to a strip left at a quiet level could turn 20% into 2%, then 0%. | Keep a short-lived record of the interrupted output inside the panel. Reuse the dry values only on deliberate reconnect with a matching device ID, hardware summary and complete single-effect readback. A changed preset or unrecognized blackout stays untouched. |

## What was exercised

- **Audio.** The three original DJ tutorial tracks were decoded at 48 kHz. A modeled 2048-point Web Audio spectrum fed the shared JavaScript analyzer. All 257,892 band and envelope values were finite and in range. Under even timing, both phases of a 20 Hz sampler retained the 1,124 identified full-band peaks from the 40 Hz pass. Hit is an onset detector, so it can also fire between beats.
- **Patterns.** Twenty-second excerpts of each track drove all 31 standalone modes at 15 and 300 LEDs in the current WebAssembly and older C++ hosts. All 372 comparisons differed from equal-timing dry renders. Separate 15-LED tests covered all 32 allowed combinations of effect and scene role. Comparisons establish that the audio influenced pixels. They do not judge the musical quality of a particular mapping.
- **Application.** A muted browser played a deck while cycling all 31 effects, repeatedly returning to Solid, changing single controls, layering and switching rapidly. Both firmware hosts accepted every legacy command in three runs of 1,077, 1,097 and 1,081 writes. All 160 sampled Solid frames per run matched the requested red and transmitted brightness. The simulated link never had more than one pending command.
- **Listening test.** At a 393-pixel touch viewport, both apps played the same Window Seat MP3 through their own audio graphs, with 15 simulated LEDs. During the opening bass passage the second and third groups stayed at the 10% floor. The second responded when the keys came in, then the third responded to the hats. Changing Depth to zero returned all three groups to 100% of their swatches. Tidal sparks and Aurora fade could be loaded during playback.
- **Round trip.** Lights saved a layered preset, reloaded it, and exported it to WebDeckDJ. The DJ changed a band and depth and exported back to a different Lights hardware configuration. The complete scene survived, each preset remained independent and the receiving hardware settings stayed local.
- **Repeatable checks.** See [mapping tests](../tests/host/music-mapping.test.mjs), [analyzer tests](../tests/host/music-analyzer.test.mjs), [file and firmware tests](../tests/host/music-codec.test.mjs), [cross-app browser test](../tests/host/music-roundtrip.mjs) and WebDeckDJ's `tests/lights-*.mjs` tests. Larger sweeps above were exploratory runs.

## Mixing two patterns in performance

The crossfader has two roles. Its equal-power curve sets the audio gains. At center, each channel has about 71% gain. The optional light link reads the same fader position as a 50% blend. Each pattern still hears the same post-fader spectrum. Private monitoring runs a separate renderer with the light blend pinned to one endpoint. It uses the same spectrum and has no writer.

### Level at different gains

An adaptive normalization had a surprising result. A held channel fader at half volume eventually made the lights almost as bright as full volume. The revised Level uses a fixed per-band reference, compensates for the number of FFT bins and bends smoothly above 70%. Hit and Flow still use the adaptive reference.

In the muted browser, three DJ tutorial tracks and Window Seat were played through WebDeckDJ at full, half and one-tenth volume. For each of the three band readouts the mean of the same central passage was divided by its full-volume mean. The table gives the median across the twelve comparisons. Real-time results vary with sampling.

| Channel fader | Previous Level | Revised Level |
| --- | ---: | ---: |
| 10% | 12.7% | 9.4% |
| 50% | 98.4% | 52.1% |

Offline Web Audio at 48 kHz supplied identical spectra from all four complete recordings to both versions. Across 22,451 frames, all 179,608 Hit and Flow values matched. Quiet high frequencies can read lower. Sensitivity lifts them. The single analyzer measures a mono fold, so opposite-phase stereo signals can cancel. The two-deck browser test uses distinct tones to separate gains, headphone cue and master mute.

### A held response on a slow link

Step changes the meaning of an attack. Instead of a short peak, each band maintains a switch. It starts at zero, arms when Hit falls to 0.30, and changes state on a fresh rise of at least 0.60 with Level at least 0.10. A 75 ms initial delay and 250 ms separation between accepted attacks reject startup noise and fast doubles. Below or at 4% Level for 800 ms the switch returns to zero. A silence reset can occur shortly before the next attack. The receiver gets absolute values, so it never has to count messages to recover the current state.

In four timing and gain conditions, Window Seat produced 39 changes on 39 bass attacks after startup. Paper Lanterns produced 24 to 27 changes with its more complex percussion. A doubled 120 BPM synthetic pattern still gave 21 changes for 21 main attacks. Attaching to a sustained note, silence, a slow ramp and quiet noise gave none. In Side step the middle five lights hold their color and the two outer groups switch places. Step detects strong musical accents, with no guarantee of one change per beat.

### Two ways to move light from one end to the other

Side step exchanges coral and turquoise between two complete patterns. Relay uses one Static Tri-Color pattern. Both ends have the same amber swatch. Two Bass Step routes at −100% for Color 1 and +100% for Color 3 pass the emphasis back and forth. The center stays blue. At Depth 92% there is a little amber left on the quiet end. On 15 pixels the two states preserve the same sum for each RGB channel in the simulator.

In a 24-second offline replay of Window Seat, the two designs each produced 41 writes, counting an initial full configuration. With sequential IDs starting at 1, a 15-LED profile, 40% brightness and live editing, WebDeckDJ encoded 8,765 bytes for Side step and 2,494 for Relay. After setup the largest Relay change was 59 bytes for the two colors plus ID and live flag. Side step used up to 214 bytes for a full scene. This compares the JSON payloads for two different looks. Bluetooth overhead, mesh rebroadcasts, retries and a final disconnect are outside this count.

Two 375-pixel browser views also played the complete Window Seat MP3 in real time from the WebDeckDJ crate. The simulated Bluetooth devices each recorded 43 writes through the end of playback. Relay used 2,582 JSON bytes compared with 9,193 for Side step, a 72% reduction. Both ended with zero pending commands before disconnect. The exact number of detected accents can vary with real-time sampling. Both approaches send a shared result without assigning an ID to a particular wearer.

### Scene continuity

Both endpoints were compared with independent, equivalently layered sources across all 961 ordered pairs of single effects at Depth 0%, 90% and 100% on two firmware simulators. All endpoints matched across 5,766 cases. At 15 LEDs the mean midpoint error for each sweep was below 0.41 on a 0–255 channel scale. The blend is computed through layer opacity and gain. Saturated additive layers, sparse coverage and current limiting can make arbitrary midpoints nonlinear.

On either end of the fader, the same playing side was compared before and after replacing the other pattern. All 55,488 frames in 2,312 combinations matched. This tests replacing a hidden side inside a blend. Lifting a flat effect into a new scene can start a fresh animation clock. The [pair regressions](../tests/host/music-pair.test.mjs) also exercise colliding IDs, attached modifiers, transport size and private cue isolation.

In the mobile and desktop browser runs both practice tracks were loaded from the crate, started together and crossfaded through Shoreline. The linked fader followed through the handoff, the simulated strip used 15 LEDs and every transmitted command parsed in the actual WebAssembly renderer. The largest Shoreline command was 311 bytes. The independent offline video run used 960 analyzer frames and 240 opportunities to update the shared scene in 24 seconds.

### Live editing on a small screen

In a 375-pixel browser viewport two looped practice tracks played for eight minutes while a simulated controller moved the crossfader. The test changed patterns, replaced the hidden side, adjusted routes and folded the editor away. Both decks stayed active at all 20 checkpoints. All 4,058 sampled commands rendered as 15 pixels. One command was outstanding at most. Disconnect restored 40% brightness and the strip length stayed at 15.

The shortest observed interval between full scenes was 99.8 ms. Starting the 100 ms timer after the synchronous Bluetooth handoff avoids counting render and setup time toward the interval. The subsequent two-minute pass with 1,005 sampled commands recorded a minimum of 100 ms. The simulated peripheral delayed its replies by 32 to 206 ms.

The editor also used to rewrite the route controls for every fader movement. In a separate 120-move MIDI test on a six-layer, 18-route mix, the browser observed 5,130 attribute changes under the route list. Skipping unchanged controls brought that count to zero while still updating live values. This is a measurement of DOM work in desktop Chrome at a narrow viewport. Phone CPU performance can differ.

## The transport boundary

Both apps compute one shared set of absolute effect values. The DJ writer waits for both completion of the GATT write and an applied notification, merges edits into the next frame and skips identical output. Missing notifications permit readback only where every changed field can be verified. A scene summary cannot prove that its individual nodes were applied. If the board reports a scene with matching length, brightness, wire order and power limit, the writer can repeat the complete scene once with a fresh command ID. The new command still needs its own receipt.

In a separate timing test, 960 samples of the original Window Seat recording drove Tidal sparks at 12 different starting offsets. A simulated 100 ms acknowledgment delay with ±15% jitter caught only 13 to 16 of 27 strong attacks when sampling the latest value alone. Keeping each band's strongest unsent rise for up to 150 ms caught all 27 at all 12 offsets, with 230 writes in the first run both ways. At 150 ms with the same jitter the new writer caught 22 to 27. A hit can be up to 150 ms old before transmission. Level, Flow and Step always use the latest sample. Browser throttling and radio delays can add more latency.

A busy response explicitly rejects the write. In the Plasma regression, retrying from scratch gave 10% brightness after a rejected 20% hit. Restoring only unexpired attacks recovered that 20% peak while applying the newest bass-driven speed. A reset clears it, and retries never reset a hit's timestamp.

Lights can recover from one busy reply, a missing receipt or an outdated scene reference during a music update. Once the Bluetooth write finishes, it sends current values in a complete command with a fresh ID. A queued preset change or Stop takes priority. A second failure appears in the controller. If the transport itself times out, Lights closes the connection so a queued restore cannot overlap the stalled write.

The phone uses the same 150 ms window as the DJ for rejected attacks. In a simulated 15-LED test, the first attempt to flash Solid at 20% met a busy reply. Previously the retry sent 11% because the sound was already fading. The revised retry at 106 ms kept the 20% peak. At 206 ms the attack had expired and the current 4% went through. A missing receipt alone never replays an old attack because the strip might already have displayed it.

### How much data moves?

A 12-minute two-deck recording produced 5,683 commands. Replaying exactly those changes with [compact layer updates](README.md#smaller-layer-updates) reduced the JSON payload from 1,115,046 to 451,478 bytes. All 85,245 simulated pixel colors matched. The 95th percentile fell from 312 to 125 bytes per message. A full scene still took up to 408 bytes. The busiest second contained 31 single-effect updates. Layered updates peaked at 10 per second. Bluetooth framing, confirmations and radio forwarding are outside these figures.

A virtual-clock WebDeckDJ stress test used 90 simulated minutes, 216,000 input samples and 102,436 write attempts with jitter, busy replies and missing receipts. At most one write was pending. Full scenes stayed at least 100 ms apart during performance. A deliberate disconnect can send the unmodulated restoration immediately. Late confirmations cannot restore a queued replacement. The latest fader position is sampled again after pairing and after a user approves replacing an unknown scene.

### One message for every receiver

The current implementation controls one ESP32 over Bluetooth. A future broadcast could share the effect and music controls while each receiver keeps its own wiring, strip length and power limits. The full six-layer definition would need its own delivery plan. Its six 45-digit strings take 138 bytes if packed into 23 bytes per layer, before a header.

In an offline experiment I dropped every possible run of three edits followed by another edit in the same scene. With the current changed-layer messages, 2,994 of 3,537 cases matched the intended layer settings on the next delivery. Repeating the latest values of controls touched in the previous three updates recovered all 3,537 cases for 2.5% more JSON over the session. The test assumed successful scene setup. It measured settings, leaving animation timing, missed definitions and actual radio performance open. The acknowledged Bluetooth path skips this repetition.

## Hearing the room through a phone

WebDeckDJ has a direct audio feed. If the DJ lowers the master, Level should fall with it. A phone in a crowd needs to find the musical changes inside a shifting sound level. The phone therefore adjusts incoming band magnitudes before the shared Level, Hit, Flow and Step analysis. Files, shared tabs and the DJ master keep their original gain response.

At 40 samples per second, the phone compares the last 1.8 seconds of each band with its recent low and high levels. A shorter window helps it settle during breaks. If the overall level stays flat, rises in individual bands can still drive the full-mix meter. The mic starts with the same movement and color controls as the DJ recipes. Many patterns share their brightness response between a specific band and a brief full-mix accent. The two percentage effects can put the whole response into lit length.

These are simulated full-mix Level readings at the 10th, 50th and 90th percentiles. Each row uses seconds 1 through 23 of a 24-second mono input at 48 kHz with a 2,048-sample FFT. The music tests use [Window Seat](../preview/window-seat.mp3) with a simulated phone frequency response and room reflections.

| Input | Previous mic at +12 dB | Auto level |
| --- | --- | --- |
| Quiet music, −48 dBFS RMS | 3 / 5 / 7% | 11 / 56 / 96% |
| Loud music, −7.8 dBFS RMS, 2.8% of samples clipped | 100 / 100 / 100% | 11 / 57 / 96% |
| Music with a steady room background | 96 / 100 / 100% | 10 / 47 / 91% |
| The same background alone | 87 / 89 / 91% | 0 / 0 / 0% |

The longest uninterrupted period at or above 98% on the loud track fell from 13.95 seconds to 150 ms. Abrupt gain changes and low rumble can still cause false hits. A phone that clips the input has already lost detail. Actual Android mic processing and radio timing need a physical test.

## Comparing the preview with a 15-LED strip

Set **LED count** to 15 before connecting in WebDeckDJ. Load Window Seat on A, start **Three bands**, and connect only WebDeckDJ. Watch the three groups join in order. During the second half, switch to **Tidal sparks**, then back to **Solid Color** with **Effect mix** selected and a visible color. Move **Depth** to zero and back up. A steady color at zero and a bass pulse above zero distinguish the original pattern from its audio response.

If the pulse disappears, compare the master meters, the route's input bar, the numeric preview value and the actual light in that order. A moving bar with a constant value points to the mapping or a zero ceiling. A changing value with a steady physical output calls for checking the connection status, power limiting and device behavior. The preview value alone cannot confirm what reached the LEDs.
