import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRenderer} from '../../preview/engine.mjs';
import {
  adaptMix, blendExamples, compileMix, cueMix, keepAttacks, decodeMixFile, dryPattern, effectPatch, effects,
  encodeMixFile, examples, hiddenSide, keepSide, pairMix, replaceSide, sceneTuple, validateMix
} from '../../music/index.mjs';

const bytes = await readFile(new URL('../../preview/renderer.wasm', import.meta.url));
const strip = (pattern, brightness=100) => ({
  id: 2147483647, live: 1, ledCount: 15, brightness, maxCurrent: 3000, colorOrder: 'GRB',
  scene: sceneTuple(pattern.scene), transition: [0,0]
});
const one = (mode, settings) => ({pattern: effectPatch(mode, settings)});
const red = one('static', {colorOne: 0xff0000});
const blue = one('static', {colorOne: 0x0000ff});
const move = (item, position) => ({
  ...item, mix: {...item.mix, blend: {...item.mix.blend, position}}
});
const roundTrip = item => decodeMixFile(encodeMixFile(item.name, item.pattern, item.mix));
const signal = level => ({level, hit:level, flow:level});
const sample = {bass:signal(0.2), mids:signal(0.7), highs:signal(0.99), all:signal(0.6)};
const route = (field, band='bass', amount=100) => ({layer:0, field, band, amount, shape:'level'});
const identity = l => [l.id,l.role,l.mode,l.parent,l.seed];

test('all 961 effect pairs pack, mix, restore, and render as one 15-LED scene', async () => {
  const show = await createRenderer(bytes);
  let now = 0;
  for (const left of effects) for (const right of effects) {
    const item = pairMix(one(left.name), one(right.name), 43);
    const {pattern, mix} = roundTrip(item);
    assert.deepEqual(pattern, item.pattern);
    assert.deepEqual(mix, item.mix);
    const ids = pattern.scene.layers.map(identity);
    const dry = dryPattern(pattern, mix);
    const wet = compileMix(pattern, mix)(sample, 80);
    assert.deepEqual(compileMix(pattern, {...mix,depth:0})(sample, 80).pattern, dry);
    assert.deepEqual(wet.pattern.scene.layers.map(identity), ids);
    assert.ok(ids.length >= 2 && ids.length <= 6);
    for (const frame of [dry, wet.pattern]) {
      const command = strip(frame, 80);
      assert.ok(Buffer.byteLength(JSON.stringify(command)) <= 512);
      assert.equal(show(now+=100, command).length, 15);
    }
    assert.deepEqual(pattern, item.pattern, 'the normalized preset stays unchanged');
  }
});

test('the fader reaches both endpoints and only attenuates the underlying color once', async () => {
  const show = await createRenderer(bytes);
  const pair = pairMix(red, blue);
  for (const [position, rgb] of [[0,0xff0000], [50,0x7f007f], [100,0x0000ff]]) {
    const dry = dryPattern(pair.pattern, move(pair, position).mix);
    const pixels = show(position*10, strip(dry));
    assert.ok(pixels.every(pixel => pixel === rgb), pixels[0].toString(16));
  }
  const upper = structuredClone(pair.pattern);
  upper.scene.layers[0].colorOne = 0x0000ff;
  Object.assign(upper.scene.layers[1], {colorOne: 0x00ff00, opacity:50});
  const dense = pairMix(red, {name:'Green over blue',pattern:upper});
  const pixels = show(1300, strip(dryPattern(dense.pattern, dense.mix)));
  assert.equal(pixels[0], 0x7f3f3f, 'account for both opaque layers on B');
});

test('audio can move the light blend, preserving both input patterns and the dry fader', () => {
  const {pattern, mix} = pairMix(red, blue, 80);
  mix.routes = [route('blend'),route('leftLevel','mids'),route('rightLevel','highs',-100)];
  mix.depth = 100;
  const frame = compileMix(pattern, mix)(sample,40);
  assert.deepEqual(frame.controls, {blend:16,leftLevel:70,rightLevel:1});
  assert.equal(frame.pattern.scene.layers[1].opacity, 16);
  assert.equal(frame.pattern.scene.layers[0].gain, 70);
  assert.equal(frame.brightness, 40);
  assert.equal(dryPattern(pattern, mix).scene.layers[1].opacity, 80);
  assert.equal(pattern.scene.layers[1].opacity, 100);
  assert.equal(mix.blend.position, 80);
  const kick = blendExamples.find(e=>e.name==='Kick flip');
  const respond = compileMix(kick.pattern,kick.mix);
  assert.equal(respond({}).controls.blend,0);
  assert.equal(respond({bass:signal(1)}).controls.blend,100);
});

test('version 2 blends validate every identifier, reference and control', () => {
  const plain = examples[1], pair = pairMix(plain, examples[2]);
  const json = encodeMixFile(pair.name,pair.pattern,pair.mix);
  assert.equal(JSON.parse(json).version,2);
  assert.equal(JSON.parse(encodeMixFile(plain.name,plain.pattern,plain.mix)).version,1);
  assert.deepEqual(roundTrip(pair),pair);
  for (const bad of [{layer: 1}, {layer:2}, {layer:255}, {layer:'4'}, {position:-1}, {position:101}, {position:0.5},
    {left:''}, {right:7}, {left:'X'.repeat(81)}, {right:'two\nlines'}, {linked:true}, {ledCount:15}]) {
    const file=JSON.parse(json);
    Object.assign(file.mix.blend,bad);
    assert.throws(()=>decodeMixFile(JSON.stringify(file)),undefined,JSON.stringify(bad));
  }
  for (const mutate of [
    f=>{f.version=1;}, f=>{delete f.mix.blend;}, f=>{f.mix.blend=null;},
    f=>{f.pattern.scene.layers[1].ledCount=12;}, f=>{f.mix.routes[0].field='brightness';}
  ]) {
    const file=JSON.parse(json);
    mutate(file);
    assert.throws(()=>decodeMixFile(JSON.stringify(file)));
  }
  assert.throws(()=>pairMix(pair,red),/single mix/);
  assert.throws(()=>validateMix(red.pattern,{...pair.mix,routes:[route('blend')]}),/base/);
  assert.throws(()=>validateMix(red.pattern,{...plain.mix,routes:[route('blend')]}),/destination/);
});

test('the six-layer limit and the route limit refuse the whole operation', () => {
  const six = pairMix(one('sweepdual'),one('sweepdual'));
  assert.equal(six.pattern.scene.layers.length,6);
  const side = keepSide(six,'right');
  const four = structuredClone(side);
  four.pattern.scene.layers.push({...four.pattern.scene.layers[0],id:255});
  const original=structuredClone(four);
  assert.throws(()=>pairMix(side,four),/7 layers/);
  assert.deepEqual(original,four);
  const large=structuredClone(examples[0]);
  large.mix.routes=Array.from({length:17},()=>route('brightness'));
  assert.equal(pairMix(red,large).mix.routes.length,18);
  assert.throws(()=>pairMix(large,examples[0]),/20 routes/);
});

test('cueing a new pattern changes only the hidden side and keeps all parent and route IDs', () => {
  const a=examples[0], b=examples[1], c=examples[2];
  const pair = pairMix(a,b,100);
  const original=structuredClone(pair);
  const playing = keepSide(pair,'right');
  assert.equal(hiddenSide(pair.mix),'left');
  assert.throws(()=>replaceSide(pair,'right',c), /Fade fully/);
  const next = replaceSide(pair,'left',c);
  assert.equal(next.mix.blend.position,100);
  assert.deepEqual(keepSide(next,'right'),playing);
  assert.deepEqual(pair,original);
  const incoming = keepSide(next,'left');
  const again = replaceSide(move(next,0),'right',one('sweepdual'));
  assert.deepEqual(keepSide(again,'left'), incoming);
  assert.equal(hiddenSide(again.mix),'right');
  assert.equal(hiddenSide(move(next,50).mix),null);
  pair.mix.routes.push(route('blend'));
  assert.equal(hiddenSide(pair.mix),null,'music can still bring A back');
  assert.equal(hiddenSide(move(pair,0).mix),'right');
  assert.equal(hiddenSide({...pair.mix,depth:0}),'left');
  assert.deepEqual(roundTrip(again),again);
});

test('modifiers follow their parents across reordering and a deleted boundary cannot come back by ID', () => {
  const {pattern,mix} = pairMix(examples[1],examples[1]);
  const nodes=pattern.scene.layers;
  const moving=nodes.pop();
  nodes.splice(1,0,moving);
  const upper=keepSide({pattern,mix},'right');
  assert.equal(upper.pattern.scene.layers.length,3);
  assert.equal(upper.pattern.scene.layers[0].role,'base');
  assert.equal(upper.pattern.scene.layers.find(n=>n.role==='modifier').parent, moving.parent);
  const after=keepSide({pattern,mix},'left').pattern;
  const adapted=adaptMix(pattern,after,mix);
  assert.ok(!adapted.blend);
  assert.ok(!adaptMix(after,pattern,adapted).blend);
});

test('Keep A preserves independent strip and group levels and never silently merges incompatible routes', () => {
  const item=pairMix(red,blue);
  item.mix.depth=100;
  item.mix.routes=[route('leftLevel'),route('brightness','mids')];
  const kept=keepSide(item,'left');
  const evaluate=compileMix(kept.pattern,kept.mix);
  const dark=evaluate({bass:signal(0),mids:signal(1)},80);
  assert.equal(dark.pattern.scene.layers[0].gain,0);
  assert.equal(dark.brightness,80);
  item.mix.routes.push({...route('gain','highs'),layer:1});
  assert.throws(()=>keepSide(item,'left'),/independent/);
});

test('a private cue pins only the blend, never the side levels or the authored mix', () => {
  const {pattern, mix} = structuredClone(blendExamples[1]);
  mix.routes.push(route('leftLevel', 'highs', 100), route('rightLevel', 'mids', 100));
  const original = structuredClone({pattern, mix});
  const actual = compileMix(pattern, mix)(sample);
  const left = cueMix(pattern, mix, 'A')(sample);
  const right = cueMix(pattern, mix, 'B')(sample);
  assert.equal(actual.controls.blend, 20);
  assert.equal(left.controls.blend, 0);
  assert.equal(right.controls.blend, 100);
  assert.equal(left.controls.leftLevel, 99);
  assert.equal(right.controls.rightLevel, 70);
  const dry = cueMix(pattern, mix, 'B', true)(sample);
  assert.equal(dry.controls.rightLevel, 100);
  assert.deepEqual(dry.pattern, dryPattern(pattern, mix));
  assert.deepEqual({pattern, mix}, original);
  assert.throws(() => cueMix(pattern, mix, 'other'));
});

test('pending attacks stay with the playing side until it or its routing changes', () => {
  for (const [position, hidden] of [[0, 'right'], [100, 'left']]) {
    const before = pairMix(red, blue, position);
    const after = replaceSide(before, hidden, examples[1]);
    assert.equal(keepAttacks(before.pattern, before.mix, after.pattern, after.mix), true);
    assert.equal(keepAttacks(before.pattern, before.mix, after.pattern, move(after, 50).mix), false);
    const playing = after.pattern.scene.layers.find(layer => layer.mode === 'static');
    playing.colorOne = 0x666666;
    assert.equal(keepAttacks(before.pattern, before.mix, after.pattern, after.mix), false);
  }
});

test('Side step holds two absolute scenes and can change 15 LEDs without pulsing overall brightness', async () => {
  const item = blendExamples.find(e => e.name === 'Side step');
  const {pattern, mix} = roundTrip(item);
  const play = compileMix(pattern, mix), render = await createRenderer(bytes);
  const sampleAt = step => play({bass: {step, hit: 1-step}}, 80);
  const left = sampleAt(0), right = sampleAt(1);
  assert.equal(left.controls.blend, 0);
  assert.equal(right.controls.blend, 100);
  assert.deepEqual(left, sampleAt(0), 'the analyzer owns the switch, never the renderer');
  const a = [...render(100, strip(left.pattern, left.brightness))];
  const b = [...render(600, strip(right.pattern, right.brightness))];
  assert.notEqual(a[0], a[14]);
  assert.deepEqual(a.slice(5,10), b.slice(5,10));
  assert.deepEqual(a, b.reverse());

  // Step can also drive any standalone control without a blend.
  const plain = {depth: 100, sensitivity: 100, routes: [{...route('brightness'), shape:'step'}]};
  const text = encodeMixFile('Held light', red.pattern, plain);
  assert.equal(JSON.parse(text).version, 2);
  assert.deepEqual(decodeMixFile(text).mix, plain);
  assert.throws(() => decodeMixFile(JSON.stringify({...JSON.parse(text),version:1})));
});
