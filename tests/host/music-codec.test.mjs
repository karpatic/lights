import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import controllerSource from './controller-source.cjs';
import { decodeMixFile, encodeMixFile, normalizePattern, sceneTuple } from '../../music/codec.mjs';
import { effectPatch, effects, limits } from '../../music/catalog.mjs';
import { createSceneEdits } from '../../music/edits.mjs';
import { createRenderer } from '../../preview/engine.mjs';

// Use the existing controller as an independent reference for the wire format.
const file = name => readFileSync(new URL('../../' + name, import.meta.url));
const editor = vm.runInNewContext(controllerSource + '\n;({layerDefaults,sceneTuple,normalizeSettings})',
  { window: { __lightsDisableAutoBind: true } });
const registry = JSON.parse(file('effects.json'));
const mix = {
  depth: 90, sensitivity: 100,
  routes: [{ layer: 0, field: 'brightness', band: 'bass', shape: 'level', amount: 100 }]
};
const hardware = {
  ledCount: 300, pixelCount: 300, colorOrder: 'RGB', maxCurrent: 50000,
  brightness: 100, pixelPin: 5, transition: [1, 2000], id: 42, live: 1
};
const layer = (mode, role, id, parent = 0) => ({ ...editor.layerDefaults(mode, role, id, parent) });
const example = () => ({ version: 2, layers: [
  layer('pacifica', 'base', 11),
  { ...layer('meteor', 'overlay', 22), blend: 'add', gain: 64, seed: 0xffffffff },
  { ...layer('blink', 'modifier', 33, 11), opacity: 23 }
] });

test('all single effects transfer only their controls and keep a compatible speed', () => {
  assert.equal(effects.length, registry.length);
  for (const { name, defaults } of registry) {
    const input = editor.normalizeSettings({ ...defaults, lightMode: name, ...hardware, scene: null });
    const pattern = effectPatch(name, input);
    assert.deepEqual(normalizePattern(input), pattern);
    const text = encodeMixFile('  My mix  ', input, mix);
    assert.deepEqual(JSON.parse(text), { format: 'lights-mix', version: 1, name: 'My mix', pattern, mix });
    assert.deepEqual(decodeMixFile(text), { name: 'My mix', pattern, mix });
    for (const field of Object.keys(hardware)) assert.ok(!Object.hasOwn(pattern, field));
  }
  assert.deepEqual(normalizePattern({ lightMode: 'static', speed: 120, colorOne: 0 }),
    { lightMode: 'static', speed: 50, colorOne: 0 });
});

test('every controller role packs identically and runs in the firmware preview at 15 LEDs', async () => {
  const render = await createRenderer(file('preview/renderer.wasm'));
  let now = 0;
  const verify = scene => {
    const tuple = sceneTuple(scene);
    assert.deepEqual(tuple, JSON.parse(JSON.stringify(editor.sceneTuple(scene))));
    assert.ok(tuple[1].every(node => /^[0-9a-f]{45}$/.test(node)));
    const command = {
      scene: tuple, ledCount: 15, colorOrder: 'GRB', brightness: 20, maxCurrent: 3000,
      transition: [0, 0], id: 0xffffffff, live: 1
    };
    assert.ok(Buffer.byteLength(JSON.stringify(command)) <= 512);
    assert.equal(render(now += 50, command).length, 15);
  };
  for (const { name, roles } of registry) {
    for (const role of roles) {
      const base = role === 'base' ? [] : [layer('static', 'base', 1)];
      const node = layer(name, role, 255, role === 'modifier' ? 1 : 0);
      verify({ version: 2, layers: [...base, node] });
      for (const endpoint of [0, 1]) {
        const edge = { ...node, gain: endpoint * 100, opacity: endpoint * 100 };
        for (const key of ['colorOne', 'colorTwo', 'colorThree', 'speed', 'intensity', 'direction', 'count']) {
          edge[key] = limits(name, key)[endpoint];
        }
        verify({ version: 2, layers: [...base, edge] });
      }
    }
  }
  const scene = example();
  scene.layers.push({ ...layer('sunrise', 'base', 44), speed: 120 },
    layer('breath', 'modifier', 55, 66), layer('sweep', 'overlay', 66));
  verify(scene);
});

test('an editor scene overrides the previous flat effect and retains independent node identities', () => {
  const input = { ...hardware, lightMode: 'static', scene: example() };
  const pattern = normalizePattern(input);
  assert.deepEqual(pattern, { scene: example() });
  const text = encodeMixFile('Tide', input, mix);
  input.scene.layers[0].gain = 0;
  assert.deepEqual(pattern, { scene: example() });
  assert.deepEqual(decodeMixFile(text), { name: 'Tide', pattern, mix });
  const raw = example();
  raw.layers[1].seed = 0;
  assert.equal(sceneTuple(raw)[1][1].slice(-8), '00000000');
});

test('scene validation rejects malformed nodes, controls and modifier targets before packing', () => {
  for (const bad of [
    { version: 1 }, { layers: [] }, { layers: Array(7) }, { layers: [null] },
    { layers: [layer('meteor', 'overlay', 1)] }, { brightness: 70 }
  ]) assert.throws(() => sceneTuple({ ...example(), ...bad }));
  for (const [index, bad] of [
    [0, { mode: 'unknown' }], [0, { id: 0 }], [0, { id: 256 }], [1, { id: 11 }],
    [0, { seed: -1 }], [0, { seed: 0x100000000 }], [0, { parent: 22 }],
    [1, { role: 'modifier', parent: 11 }], [2, { parent: 33 }], [2, { parent: 4 }],
    [2, { blend: 'add' }], [1, { blend: 'subtract' }], [0, { opacity: -1 }],
    [0, { direction: 2 }], [1, { intensity: 101 }], [1, { speed: 101 }], [0, { count: 1.5 }],
    [1, { mode: 'juggle', count: 9 }], [2, { mode: 'washingmachine', count: 1 }],
    [0, { colorOne: '#f00' }], [1, { colorThree: 0x1000000 }], [2, { gain: NaN }],
    [1, { maxCurrent: 3000 }]
  ]) {
    const scene = example();
    Object.assign(scene.layers[index], bad);
    assert.throws(() => sceneTuple(scene), JSON.stringify(bad));
  }
  const scene = example();
  delete scene.layers[1].seed;
  assert.throws(() => normalizePattern({ scene }));
});

test('files reject unknown keys, invalid versions, unsafe controls and conflicting modes', () => {
  const text = encodeMixFile('Tide', { scene: example() }, mix);
  const flat = JSON.parse(encodeMixFile('Solid', { lightMode: 'static' }, mix)).pattern;
  for (const mutate of [
    f => { f.format = 'other'; }, f => { f.version = 2; }, f => { f.live = 1; },
    f => { delete f.name; }, f => { f.name = ' '; }, f => { f.name = 'abc\nxyz'; },
    f => { f.pattern.lightMode = 'static'; }, f => { f.pattern.ledCount = 300; },
    f => { f.pattern.scene.layers[1].pixelPin = 5; }, f => { f.pattern.scene.layers[0].gain = 101; },
    f => { f.pattern = { ...flat, count: 1 }; }, f => { f.pattern = { ...flat, speed: 90 }; },
    f => { f.pattern = { ...flat, colorOne: -1 }; }, f => { f.mix.maxCurrent = 50000; },
    f => { f.mix.routes[0].field = 'ledCount'; }, f => { f.mix.routes[0].live = 1; }
  ]) {
    const payload = JSON.parse(text);
    mutate(payload);
    assert.throws(() => decodeMixFile(JSON.stringify(payload)), String(mutate));
  }
  assert.throws(() => encodeMixFile('Test', flat, { ...mix, depth: 101 }));
  assert.throws(() => encodeMixFile('a'.repeat(81), flat, mix));
  for (const invalid of ['{', 'null', '[]', 42, null]) assert.throws(() => decodeMixFile(invalid));
});

test('32 KiB import limit counts UTF-8 bytes, including multibyte names', () => {
  const text = encodeMixFile('🎵', { lightMode: 'static' }, mix);
  const exact = text + ' '.repeat(32 * 1024 - Buffer.byteLength(text));
  assert.equal(decodeMixFile(exact).name, '🎵');
  assert.throws(() => decodeMixFile(exact + ' '), /32 KiB/);
});

test('live edits match full scene output and only advance after a receipt', async () => {
  const writer = createSceneEdits();
  const bytes = file('preview/renderer.wasm');
  const full = await createRenderer(bytes), compact = await createRenderer(bytes);
  const scene = example();
  const setup = {id: 1, live: 1, brightness: 17, ledCount: 15, maxCurrent: 3000,
    transition: [0,0], colorOrder: 'GRB', scene: sceneTuple(scene)};
  assert.equal(writer.encode(setup), setup);
  full(0, setup);
  compact(0, setup);
  writer.applied(setup, setup);
  for (let id = 2; id <= 60; id++) {
    scene.layers[0].speed = id;
    scene.layers[1].colorOne = id * 0x010402;
    scene.layers[2].opacity = id % 8;
    const next = {...setup, id, scene: sceneTuple(scene), brightness: id % 18};
    const wire = writer.encode(next);
    assert.equal(wire.edits[0], setup.id);
    assert.deepEqual(wire.edits.slice(1).map(row => row.length), [5,8,5]);
    assert.deepEqual(writer.encode(next), wire);
    assert.deepEqual(compact(id * 100, wire), full(id * 100, next));
    writer.applied(next, wire);
  }
  for (const change of [{ledCount: 16}, {maxCurrent: 1500}, {colorOrder: 'RGB'}, {live: 0}, {transition: [1,500]}]) {
    const cmd = {...setup, id: 61, ...change};
    assert.equal(writer.encode(cmd), cmd);
  }
  for (const change of [{seed: 1}, {id: 77}, {blend: 'over'}, {direction: 1}, {count: 3}]) {
    const pattern = example();
    Object.assign(pattern.layers[1], change);
    const cmd = {...setup, id: 61, scene: sceneTuple(pattern)};
    assert.notEqual(cmd.scene[1][1], setup.scene[1][1]);
    assert.equal(writer.encode(cmd), cmd);
  }
});
