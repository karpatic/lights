// Real browser payloads pass through the bundled C++ parser, rendering and limiting.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRenderer} from '../../preview/engine.mjs';
import {modulate, bandLevel, envelope} from '../../preview/music.mjs';

const bytes = readFileSync('preview/renderer.wasm');
const readLines = name => readFileSync('.test-output/'+name+'.jsonl','utf8').trim().split('\n').map(JSON.parse);
const payloads = readLines('payloads');
const scenes = readLines('scenes-wire');
assert.equal(payloads.length,31);
assert.ok(scenes.length>=32);
const still = new Set(['static','statictri','percent','percenttri']);
const render = await createRenderer(bytes);
let ms = 0;
const frame = payload => render(ms+=render.interval(),payload);
assert.equal(render.interval(),25);
frame({ledCount:1000,live:1});
assert.equal(render.interval(),50);
frame({ledCount:300,live:1});
assert.equal(render.interval(),25);
for (const payload of payloads) {
  frame({lightMode:'statictri',colorOne:0xff0000,colorTwo:0xff00,colorThree:255,live:1});
  const initial = frame({...payload, live:1}).slice();
  let lit = initial.some(Boolean), changed = false;
  assert.equal(initial.length,300);
  for (let i=1;i<480;i++) {
    const pixels = frame();
    lit ||= pixels.some(Boolean);
    changed ||= pixels.some((c,j)=>c!==initial[j]);
    let sum = 0;
    for(const c of pixels) sum += (c>>16)+(c>>8&255)+(c&255);
    assert.ok(sum*25<=(3000-500-pixels.length)*255, payload.lightMode+' exceeds the model budget');
  }
  assert.ok(lit, payload.lightMode+' stayed black');
  assert.equal(changed,!still.has(payload.lightMode), payload.lightMode+' motion');
}
// The browser writes every registry role in order, then multi-layer fixtures.
const registry = JSON.parse(readFileSync('effects.json','utf8'));
const roles = registry.flatMap(effect => effect.roles.map(role=>[effect,role]));
assert.equal(roles.length,32);
for (const [index,scene] of scenes.entries()) {
  const initial = frame({...scene,live:1}).slice();
  assert.equal(initial.length,scene.ledCount);
  let lit = initial.some(Boolean), changed = false;
  for (let i=1;i<480;i++) {
    const pixels = frame();
    lit ||= pixels.some(Boolean);
    changed ||= pixels.some((p,j)=>p!==initial[j]);
  }
  if (index>=roles.length) continue;
  const [effect,role] = roles[index];
  const node = scene.scene[1].at(-1);
  assert.equal(parseInt(node.slice(3,5),16),effect.id);
  assert.equal(['base','overlay','modifier'][node[2]],role);
  assert.ok(lit,effect.name+'/'+role+' stayed black');
  // A uniform parent looks identical when rotated. Also test a colored pattern.
  assert.equal(changed,!still.has(effect.name) && effect.name!=='shift',effect.name+'/'+role+' motion');
  if (effect.name==='shift') {
    const base = scenes[roles.findIndex(([e])=>e.name==='statictri')].scene[1][0];
    const first = frame({...scene,scene:[2,[base,node]],live:1}).slice();
    let shifted=false;
    for(let i=0;i<50;i++) shifted ||= frame().some((p,j)=>p!==first[j]);
    assert.ok(shifted,'Shift must rotate the parent pattern');
  }
}
assert.ok(frame({maxCurrent:0,live:1}).every(c=>c===0));
assert.throws(()=>frame({lightMode:'missing'}),/rejected/);
assert.ok(frame().every(c=>c===0));
assert.throws(()=>frame({x:'z'.repeat(513)}),/512/);
const bins=new Uint8Array(1024);
bins.fill(255,2,9);
assert.ok(bandLevel(bins, 24,'bass')>.85);
assert.equal(bandLevel(bins, 24,'highs'),0);
const follow=envelope();
assert.equal(follow(0,0.05),0);
const transient=follow(1,0.05);
assert.ok(transient>.8 && follow(0,0.05)<transient);
const data={brightness:80,scene:{version:2,layers:[{id:1,gain:30},{id:2,gain:90}]}};
const original=JSON.stringify(data);
const dimmed=modulate(data,data,'2',.5,x=>x);
assert.deepEqual(dimmed.scene.layers.map(l=>l.gain),[30,45]);
assert.equal(modulate(data,data,'',.4).brightness,32);
assert.equal(modulate(data,data,'',2).brightness,80);
assert.equal(JSON.stringify(data),original);
console.log('PASS WebAssembly output for all 31 effects and '+scenes.length+' scene payloads, blackout, invalid input and non-destructive audio modulation');
