import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createSignals} from '../../music/analyzer.mjs';
import {effects, effectPatch} from '../../music/catalog.mjs';
import {compileMix, defaultMix} from '../../music/mapping.mjs';
import {createRenderer} from '../../preview/engine.mjs';
import {createRoomInput, roomMix} from '../../preview/room.mjs';
import {steadyMic} from '../../preview/music.mjs';

function capture() {
  const signals = createSignals(48000, 2048, createRoomInput());
  const bins = new Float32Array(1024).fill(-Infinity);
  const sample = steadyMic(() => signals(bins, .025), .92);
  return (bass, mids = 0, highs = 0) => {
    bins[4] = 20 * Math.log10(bass);
    bins[25] = 20 * Math.log10(mids);
    bins[225] = 20 * Math.log10(highs);
    return sample();
  };
}

test('the mic follows loud and soft passages and releases on a steady background', () => {
  const read = capture();
  for (const gain of [.001, .36, .002]) {
    const frames = Array.from({length: 200}, (_, i) =>
      read(gain * (i % 20 < 5 ? 1 : .05), gain * .5).all).slice(100);
    assert.equal(Math.max(...frames.map(f => f.level)), 1);
    assert.ok(Math.min(...frames.map(f => f.level)) < .1);
    assert.ok(frames.some(f => f.hit > .8));
    assert.equal(new Set(frames.map(f => f.step)).size, 2);
  }
  for (let i = 0; i < 160; i++) read(.06, .05, .02);
  for (const band of Object.values(read(.06, .05, .02))) {
    assert.deepEqual(band, {level: 0, hit: 0, flow: 0, step: 0});
  }
});

test('alternating kicks and hats come through even at constant total power', () => {
  const read = capture();
  for (let i = 0; i < 160; i++) {
    const kick = i % 20 < 5, hat = (i + 10) % 20 < 5;
    const f = read(kick ? .1 : 0, kick || hat ? 0 : .1, hat ? .1 : 0);
    if (i < 80) continue;
    if (i % 10 === 0) {
      assert.ok(f.all.hit > .8);
      assert.ok((kick ? f.bass : f.highs).hit > .8);
      assert.ok((kick ? f.highs : f.bass).hit < .3);
    }
  }
});

test('each mic recipe keeps its effect controls and light budget', () => {
  assert.equal(effects.length, 31);
  for (const {name} of effects) {
    const pattern = effectPatch(name);
    const original = defaultMix(pattern), phone = roomMix(pattern);
    const totals = mix => mix.routes.reduce((s, r) => {
      s[r.field] = (s[r.field] || 0) + r.amount;
      return s;
    }, {});
    assert.deepEqual(totals(phone), totals(original), name);
    const render = compileMix(pattern, phone);
    const input = value => Object.fromEntries(['all','bass','mids','highs'].map(b =>
      [b, {level:value, hit:value, flow:value, step:value}]));
    const loud = render(input(1), 20);
    const quiet = render(input(0), 20);
    assert.notDeepEqual([quiet.pattern, quiet.brightness], [loud.pattern, loud.brightness], name);
    assert.equal(loud.brightness, 20);
    assert.deepEqual(loud.pattern, pattern);
    assert.deepEqual(defaultMix(pattern), original);
  }
});

test('Percentage Tri-Color Fill controls the actual number of lit pixels at fixed brightness', async () => {
  const render = await createRenderer(await readFile(new URL('../../preview/renderer.wasm', import.meta.url)));
  const pattern = effectPatch('percenttri', {intensity: 100});
  const fill = compileMix(pattern, {...defaultMix(pattern), depth: 100});
  for (const [level, lit] of [[0, 0], [.5, 7], [1, 15]]) {
    const frame = fill({all: {level}}, 20);
    const pixels = render(lit * 50, {...frame.pattern, brightness: frame.brightness, ledCount: 15, live: 1});
    assert.equal(frame.brightness, 20);
    assert.equal(pixels.filter(Boolean).length, lit);
    if (lit) assert.equal(new Set(pixels.filter(Boolean)).size, 3);
  }
});
