import assert from 'node:assert/strict';
import test from 'node:test';
import { effects, effectPatch } from '../../music/catalog.mjs';
import { compileMix, defaultMix, destinations, maxRoutes, sensitivityLevel, validateMix } from '../../music/mapping.mjs';
import { describe } from '../../music/recipes.mjs';

const layer = (id, mode, role, parent = 0) => ({
  id, mode, role, parent, seed: 101 + id, blend: 'over', gain: 80, opacity: 60,
  colorOne: 0xffffff, colorTwo: 0xffffff, colorThree: 0xffffff,
  speed: 50, intensity: 75, count: 2, direction: 0,
  ...effects.find(e => e.name === mode).defaults
});
const scene = (...layers) => ({ scene: { version: 2, layers } });
const route = (amount, band = 'bass', shape = 'level', field = 'brightness', layer = 0) =>
  ({ amount, band, shape, field, layer });
const mix = (...routes) => ({ depth: 100, sensitivity: 100, routes });
const full = Object.fromEntries(['bass', 'mids', 'highs', 'all'].map(b => [b, { level: 1, hit: 1, flow: 1 }]));

function checkDefaults(pattern, name) {
  const settings = defaultMix(pattern);
  assert.deepEqual(validateMix(pattern, settings), settings, name);
  const sample = compileMix(pattern, settings);
  const loud = sample(full, 72);
  const quiet = sample({}, 72);
  assert.deepEqual(loud.pattern, pattern, name);
  assert.equal(loud.brightness, 72, name);
  const dry = compileMix(pattern, { ...settings, depth: 0 })({}, 72);
  assert.deepEqual(dry.pattern, pattern, name);
  assert.equal(dry.brightness, 72, name);
  for (const { field, layer } of settings.routes) {
    const value = frame => field === 'brightness' ? frame.brightness : layer
      ? frame.pattern.scene.layers.find(node => node.id === layer)[field] : frame.pattern[field];
    assert.ok(value(loud) > value(quiet), name + ' #' + layer + ' ' + field);
  }
  return settings.routes;
}

test('all 31 modes respond at their defaults, alone and in each supported scene role', () => {
  assert.equal(effects.length, 31);
  for (const { name, roles } of effects) {
    assert.notEqual(describe(name), describe(null), name + ' needs its own recipe');
    const flat = checkDefaults(effectPatch(name), name);
    for (const role of roles) {
      const base = role === 'base' ? [] : [layer(12, 'static', 'base')];
      const pattern = scene(...base, layer(251, name, role, role === 'modifier' ? 12 : 0));
      const routes = checkDefaults(pattern, name + ' ' + role);
      const expected = flat.map(r => ({
        ...r, layer: 251,
        field: r.field === 'brightness' ? (role === 'base' ? 'gain' : 'opacity') : r.field
      }));
      assert.deepEqual(routes.filter(r => r.layer === 251), expected);
      assert.ok(routes.every(r => r.layer !== 0), 'per-layer defaults must leave strip brightness alone');
    }
  }
});

test('sensitivity clamps the input and preserves headroom above unity', () => {
  for (const x of [-1, 0, NaN, Infinity, undefined, '0.7']) assert.equal(sensitivityLevel(x, 200), 0);
  assert.equal(sensitivityLevel(2, 25), 0.25);
  assert.equal(sensitivityLevel(0.8, 50), 0.4);
  assert.equal(sensitivityLevel(0.8, 100), 0.8);
  assert.ok(Math.abs(sensitivityLevel(0.8, 150) - 6 / 7) < 1e-12);
  assert.ok(sensitivityLevel(0.9, 200) > sensitivityLevel(0.8, 200));
  const sample = compileMix(null, { ...mix(route(100)), sensitivity: 200 });
  assert.deepEqual(sample({ bass: { level: 0.5 } }, 90),
    { pattern: null, brightness: 60, levels: [2 / 3], level: 2 / 3 });
  assert.equal(sample(full, 0).brightness, 0);
});

test('negative amounts duck, and zero amount leaves the authored ceiling intact', () => {
  const sample = compileMix(null, { ...mix(route(-75)), depth: 80 });
  assert.equal(sample({}, 80).brightness, 80);
  assert.equal(sample({ bass: { level: 0.25 } }, 80).brightness, 68);
  assert.equal(sample(full, 80).brightness, 32);
  assert.equal(compileMix(null, mix(route(0)))({}, 80).brightness, 80);
});

test('overlapping routes leave unused weight dry and normalize excess weight before rounding', () => {
  const partial = compileMix(null, mix(route(30), route(-20, 'mids', 'hit')));
  assert.equal(partial({ bass: { level: 0.4 }, mids: { hit: 0.8 } }).brightness, 66);
  const signals = { bass: { level: 0.2 }, highs: { flow: 0.4 } };
  const routes = [route(90), route(-60, 'highs', 'flow')];
  const sample = compileMix(null, mix(...routes));
  assert.deepEqual(sample(signals, 80), { pattern: null, brightness: 29, levels: [0.2, 0.4], level: 0.4 });
  assert.equal(compileMix(null, mix(...routes.reverse()))(signals, 80).brightness, 29);
  assert.equal(compileMix(null, mix(route(100), route(100)))(signals, 80).brightness, 16);
});

test('tri-color scales the RGB channels separately in each section, without changing master brightness', () => {
  const pattern = effectPatch('statictri', { colorOne: 0xf0800c, colorTwo: 0x14e084, colorThree: 0x0c20c0 });
  const sample = compileMix(pattern, { ...defaultMix(pattern), depth: 100 });
  const result = sample({ bass: { level: 0.25 }, mids: { level: 0.5 }, highs: { level: 0.75 } }, 63);
  assert.deepEqual(result.pattern, { ...pattern, colorOne: 0x3c2003, colorTwo: 0x0a7042, colorThree: 0x091890 });
  assert.equal(result.brightness, 63);
});

test('independent layer IDs, recipe copies, compiled state and retained frames never share edits', () => {
  const pattern = scene(layer(51, 'static', 'base'), layer(7, 'meteor', 'overlay'), layer(91, 'meteor', 'overlay'));
  const settings = mix(route(100, 'bass', 'hit', 'opacity', 91), route(-100, 'mids', 'flow', 'opacity', 7));
  const signals = { bass: { hit: 0.4 }, mids: { flow: 0.2 } };
  const saved = structuredClone({ pattern, settings, signals });
  const defaults = defaultMix(pattern);
  defaults.routes[0].amount = 0;
  assert.equal(defaultMix(pattern).routes[0].amount, 100);
  const validated = validateMix(pattern, settings);
  validated.routes[0].amount = 0;
  const sample = compileMix(pattern, settings);
  const first = sample(signals);
  assert.deepEqual(first.pattern.scene.layers.map(l => l.opacity), [60, 48, 24]);
  assert.deepEqual({ pattern, settings, signals }, saved);
  const expected = structuredClone(first);
  pattern.scene.layers[2].opacity = 0;
  settings.routes[0].band = 'highs';
  first.pattern.scene.layers[0].gain = 0;
  first.pattern.scene.layers[2].opacity = 0;
  first.levels[0] = 0;
  sample({});
  assert.deepEqual(sample(signals), expected);
});

test('only known sources, destinations and exact mix keys can be compiled', () => {
  const pattern = effectPatch('sunrise', { speed: 120 });
  const valid = mix(route(100));
  assert.ok(!destinations(pattern).some(d => d.field === 'speed'), 'Sunrise speed is a duration');
  for (const bad of [
    null, [], { routes: valid.routes, depth: 90 }, { ...valid, ledCount: 15 }, { ...valid, depth: 101 },
    { ...valid, depth: -1 }, { ...valid, depth: 25.5 }, { ...valid, sensitivity: 24 },
    { ...valid, sensitivity: 201 }, { ...valid, routes: null }, mix(), mix(null), mix({}),
    mix(...Array(maxRoutes + 1).fill(route(10)))
  ]) assert.throws(() => compileMix(pattern, bad));
  for (const invalid of [
    { live: 1 }, { field: 'maxCurrent' }, { field: 'speed' }, { field: 'colorOne' },
    { field: 'count' }, { field: 'gain' }, { layer: '0' }, { layer: 1 }, { field: '__proto__' },
    { band: 'constructor' }, { band: ['bass'] }, { shape: 'beat' }, { shape: '__proto__' },
    { amount: -101 }, { amount: 101 }, { amount: 0.2 }, { amount: '40' }
  ]) assert.throws(() => compileMix(pattern, mix({ ...route(100), ...invalid })), JSON.stringify(invalid));
  const layered = scene(layer(23, 'static', 'base'));
  assert.throws(() => compileMix(layered, mix(route(100, 'all', 'flow', 'gain', 24))));
  assert.throws(() => compileMix(layered, mix(route(100, 'all', 'flow', 'brightness', 23))));
  assert.equal(validateMix(pattern, mix(...Array(maxRoutes).fill(route(-100)))).routes.length, maxRoutes);
});

test('scene editing keeps existing voice IDs, drops deleted routes, and replaces a reused ID with its own recipe', async () => {
  const {adaptMix} = await import('../../music/mapping.mjs');
  const {examples} = await import('../../music/examples.mjs');
  const {pattern, mix} = structuredClone(examples[1]);
  const [wave, meteor, filter] = pattern.scene.layers;
  const stack = (...layers) => ({scene: {version: 2, layers}});
  const reordered = stack(wave, filter, meteor);
  assert.deepEqual(adaptMix(pattern, reordered, mix), mix);
  const single = stack(wave);
  const reduced = adaptMix(reordered, single, mix);
  assert.deepEqual(reduced.routes, mix.routes.filter(r => r.layer === wave.id));
  const newPattern = stack(wave, {...meteor, mode: 'sweep'});
  const next = adaptMix(single, newPattern, reduced);
  assert.equal(next.depth, mix.depth);
  assert.equal(next.sensitivity, mix.sensitivity);
  assert.deepEqual(next.routes.filter(r => r.layer === meteor.id), defaultMix(newPattern).routes.filter(r => r.layer === meteor.id));
  const flat = {lightMode: 'static', speed: 50, colorOne: 0xffffff};
  assert.deepEqual(adaptMix(newPattern, flat, next).routes, defaultMix(flat).routes);
});

test('the upper of two bases naturally reveals the lower one instead of producing opaque black', () => {
  const pattern = scene(layer(21, 'static', 'base'), layer(82, 'aurora', 'base'));
  const {routes} = defaultMix(pattern);
  assert.equal(routes.find(r => r.layer === 21).field, 'gain');
  assert.equal(routes.find(r => r.layer === 82).field, 'opacity');
});
