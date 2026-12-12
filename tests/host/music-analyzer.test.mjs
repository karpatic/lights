import assert from 'node:assert/strict';
import test from 'node:test';
import { bandLevel, createAnalyzer, createSignals, envelope } from '../../music/analyzer.mjs';
import { steadyMic } from '../../preview/music.mjs';

const silence = () => new Float32Array(1024).fill(-Infinity);
const zero = { level: 0, hit: 0, flow: 0, step: 0 };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected);

test('mic ignores level jitter while preserving fades, attacks and fresh starts', () => {
  const source = level => ({
    all: { level, hit: level, step: Number(level > .5), flow: level },
    bass: { level: 1 - level }, mids: { level: .24 }, highs: { level: .11 }
  });
  const read = steadyMic(source);
  read(.5);
  const small = read(.511);
  assert.deepEqual(small.all, { level: .5, hit: .511, flow: .511, step: 1 });
  assert.deepEqual(small.bass, { level: .5 });
  assert.equal(small.mids.level, .24);
  assert.equal(small.highs.level, .11);
  assert.equal(read(.523).all.level, .523);
  assert.equal(steadyMic(source)(.511).all.level, .511);
  read(.012);
  const edge = read(.004);
  assert.equal(edge.all.level, 0);
  assert.equal(edge.bass.level, 1);
});

test('separate bands include their lower edge, exclude their upper edge and average linear power', () => {
  const bins = silence();
  bins[0] = bins[1] = bins[700] = 0; // DC, 20 Hz and 14 kHz fall outside the mix.
  bins[2] = -20;
  bins[11] = -40;
  bins[130] = -60;
  close(bandLevel(bins, 20, 'bass'), 0.1 / Math.sqrt(9));
  close(bandLevel(bins, 20, 'mids'), 0.01 / Math.sqrt(119));
  close(bandLevel(bins, 20, 'highs'), 0.001 / Math.sqrt(570));
  close(bandLevel(bins, 20, 'all'), Math.sqrt((0.01 + 0.0001 + 0.000001) / 698));
  assert.equal(bandLevel(new Uint8Array(1024).fill(255), 20, 'bass'), 1);
});

test('a rising hit lasts into the next sample, then fades on a steady tone while flow builds', () => {
  const bins = silence();
  bins[4] = -20;
  const analyze = createSignals(48000, 2048);
  const first = analyze(bins, 0.025);
  assert.deepEqual(first.mids, zero);
  assert.deepEqual(first.highs, zero);
  assert.equal(first.bass.hit, 1);
  assert.ok(first.bass.level > 0.5 && first.bass.level < 0.6 && first.bass.flow < 0.1);
  assert.equal(analyze(bins, 0.025).bass.hit, 1);
  let frame;
  for (let i = 0; i < 40; i++) frame = analyze(bins, 0.025);
  assert.ok(frame.bass.hit < 0.001 && frame.bass.flow > 0.99);
  assert.ok(Math.abs(frame.bass.level - 0.89) < 0.002, 'Level keeps headroom while Flow adapts');
  assert.equal(first.bass.hit, 1, 'a new sample must not mutate retained frames');
  bins.fill(-Infinity);
  for (let i = 0; i < 3; i++) frame = analyze(bins, 0.025);
  assert.ok(frame.bass.flow > 0.9 && frame.bass.level < 0.55);
  for (let i = 0; i < 40; i++) frame = analyze(bins, 0.025);
  for (const band of Object.values(frame)) assert.deepEqual(band, zero, 'mute returns to rest');
});

test('Level respects a fader on the way up and down and never recovers a held attenuation', () => {
  const read = createSignals(48000, 2048);
  const bins = silence();
  const hold = (gain, seconds) => {
    const offset = 20 * Math.log10(gain);
    bins[4] = -24 + offset;
    bins[32] = -32 + offset;
    bins[256] = -37 + offset;
    let frame;
    for (let i = 0; i < seconds * 40; i++) frame = read(bins, 0.025);
    return frame;
  };
  const half = hold(0.5, 1), full = hold(1, 1);
  const quiet = hold(0.1, 2), held = hold(0.1, 15);
  const rising = hold(0.5, 1), muted = hold(0, 1);
  for (const band of ['bass', 'mids', 'highs', 'all']) {
    const max = full[band].level;
    assert.ok(max > 0.5 && max < 0.7);
    // The per-bin noise floor removes up to 2.5 points in this high band.
    assert.ok(Math.abs(half[band].level - 0.5 * max) < 0.015);
    assert.ok(Math.abs(quiet[band].level - 0.1 * max) < 0.025);
    close(quiet[band].level, held[band].level);
    close(rising[band].level, half[band].level);
    assert.ok(held[band].flow > quiet[band].flow, 'Flow still adapts as the fader stays down');
    assert.deepEqual(muted[band], zero);
  }
  assert.ok(held.bass.flow > 0.99, 'the quieter bass can eventually drive full motion');
});

test('loud passages retain headroom and a muted meter decays before returning to zero', () => {
  const read = createSignals(48000, 2048);
  const bins = silence();
  const settle = magnitude => {
    bins[4] = 20 * Math.log10(magnitude);
    let frame;
    for (let i = 0; i < 40; i++) frame = read(bins, 0.025);
    return frame.bass.level;
  };
  const knee = settle(0.07), loud = settle(0.10), louder = settle(0.15);
  assert.ok(Math.abs(knee - 0.7) < 0.001);
  assert.ok(knee < loud && loud < louder && louder < 1);
  bins.fill(-Infinity);
  const first = read(bins, 0.025).bass.level;
  const next = read(bins, 0.025).bass.level;
  assert.ok(louder > first && first > next && next > 0);
  assert.equal(settle(0), 0);
});

test('the original single-band envelope remains adaptive for compatibility', () => {
  const follow = envelope();
  let peak;
  for (let i = 0; i < 40; i++) peak = follow(0.002, 0.025);
  assert.ok(peak > 0.99);
  for (let i = 0; i < 40; i++) peak = follow(0, 0.025);
  assert.equal(peak, 0);
});

test('a loud kick cannot suppress a quieter high-frequency route', () => {
  const single = createSignals(48000, 2048);
  const mixed = createSignals(48000, 2048);
  const bins = silence();
  for (let i = 0; i < 30; i++) {
    bins[3] = -Infinity;
    bins[310] = i % 10 < 3 ? -35 : -80;
    const a = single(bins, 0.025);
    bins[3] = -8;
    const b = mixed(bins, 0.025);
    assert.deepEqual(b.highs, a.highs);
    assert.ok(b.bass.level > 0 && b.all.level > 0);
  }
});

test('one reused float spectrum feeds the four bands across audio sample rates', () => {
  for (const [sampleRate, expectedSize] of [[44100, 2048], [48000, 2048], [96000, 4096]]) {
    let reads = 0, view;
    const node = {
      context: { sampleRate },
      get frequencyBinCount() { return this.fftSize / 2; },
      getFloatFrequencyData(bins) {
        assert.ok(bins instanceof Float32Array);
        assert.equal(bins.length, expectedSize / 2);
        if (view) assert.equal(view, bins);
        view = bins;
        bins.fill(-Infinity);
        bins[4] = -20;
        reads++;
      }
    };
    const sample = createAnalyzer(node);
    const reference = createSignals(sampleRate, expectedSize);
    for (const t of [400, 425, 450]) {
      const frame = sample(t);
      assert.deepEqual(frame, reference(view, 0.025));
      assert.deepEqual(Object.keys(frame), ['bass', 'mids', 'highs', 'all']);
    }
    assert.equal(reads, 3);
    assert.ok(Math.abs(sample(700).bass.level - 0.89) < 0.002, 'calibration follows the FFT bin count');
  }
});

test('silent and nonfinite bins are inert, and a stale interval is bounded', () => {
  const a = createSignals(48000, 2048), b = createSignals(48000, 2048);
  const bins = silence();
  bins[4] = NaN;
  bins[350] = Infinity;
  bins[300] = 1e9; // Invalid dB input must never poison subsequent frames.
  for (const band of Object.values(a(bins, 0.025))) assert.deepEqual(band, zero);
  bins.fill(-Infinity);
  bins[4] = -12;
  for (const band of Object.values(a(bins, 0))) assert.deepEqual(band, zero);
  a(bins, 0.025);
  b(bins, 0.025);
  bins.fill(-Infinity);
  assert.deepEqual(a(bins, 120), b(bins, 0.25));
});

test('a busy writer retains only fresh unsent attacks and never freezes other envelopes', async () => {
  const { createHitWindow } = await import('../../music/analyzer.mjs');
  const buffer = createHitWindow();
  const early = {bass:{level:0.8,hit:1,flow:0.9}, highs:{level:0.5,hit:0.2,flow:0.3}};
  const latest = {bass:{level:0.1,hit:0.2,flow:0.6}, highs:{level:0.7,hit:0.9,flow:0.4}};
  buffer.observe(early, 25);
  buffer.observe(latest, 75);
  const sent = buffer.read(latest, 175);
  assert.deepEqual(sent.bass,{level:0.1,hit:1,flow:0.6});
  assert.equal(sent.highs.hit, 0.9);
  assert.equal(latest.bass.hit, 0.2, 'the preview stays current');
  assert.equal(buffer.read(latest, 176), latest, 'discard an attack after 150 ms');
  buffer.reset();
  buffer.observe(early, 220);
  buffer.consume();
  buffer.observe(latest, 240);
  assert.equal(buffer.read(latest, 250), latest, 'a falling hit is not a new attack');
  buffer.observe(early,300);
  buffer.observe(null,320);
  assert.equal(buffer.read(latest,330),latest,'stopping clears any waiting peak');
  buffer.observe(early, 400);
  const expired = buffer.consume();
  expired(551);
  assert.equal(buffer.read(latest, 551), latest, 'a rejection cannot extend the life of a hit');
  buffer.reset();
  buffer.observe(early, 600);
  const rejected = buffer.consume();
  buffer.reset();
  rejected(650);
  assert.equal(buffer.read(latest, 650), latest, 'an old write cannot leak a hit across presets');
});

test('Step switches once per strong attack, holds between hits, ignores fast echoes and resets after silence', () => {
  const bins = silence();
  const read = createSignals(48000, 2048);
  function step(db, frames = 1) {
    bins[4] = db;
    let result;
    for (let i = 0; i < frames; ++i) {
      result = read(bins, 0.025);
      assert.equal(result.highs.step, 0);
    }
    return result.bass.step;
  }
  assert.equal(step(-20, 40), 0, 'attaching to a playing tone is not an attack');
  assert.equal(step(-Infinity, 18), 0);
  assert.equal(step(-20), 1);
  assert.equal(step(-Infinity, 7), 1);
  assert.equal(step(-20, 3), 1, 'early second hit cannot switch or fire after the lockout');
  assert.equal(step(-Infinity, 13), 1);
  assert.equal(step(-20, 2), 0, 'a separate kick returns to the other side');
  assert.equal(step(-Infinity, 18), 0);
  assert.equal(step(-20, 9), 1);
  assert.equal(step(-Infinity, 50), 0);
  assert.equal(step(-64, 6), 0, 'a very quiet transient is ignored even when the adaptive Hit is strong');
});
