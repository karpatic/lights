import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSweepClock} from '../../music/legacy.mjs';
import {examples} from '../../music/examples.mjs';

test('slow legacy sweep holds only its own edits, while a faster hit can advance the step', () => {
  const clock = createSweepClock();
  const {pattern} = structuredClone(examples[1]);
  const wave = pattern.scene.layers[0], sweep = pattern.scene.layers[1];
  Object.assign(sweep, {mode:'sweepdual', speed:0});
  clock.applied(pattern, 100);
  const active = structuredClone(pattern);
  active.scene.layers[0].gain = 60;
  active.scene.layers[1].opacity = 10;
  const held = clock.pace(active, 200);
  assert.equal(held.wait, 850);
  assert.equal(held.pattern.scene.layers[0].gain, 60);
  assert.equal(held.pattern.scene.layers[1].opacity, sweep.opacity);
  assert.equal(active.scene.layers[1].opacity, 10);
  assert.equal(pattern.scene.layers[0], wave);
  clock.applied(held.pattern, 250);
  assert.equal(clock.pace(active, 1050).wait, 0, 'unrelated writes do not reset the sweep timer');
  active.scene.layers[1].speed = 100;
  assert.equal(clock.pace(active, 260).wait, 0);
});

test('static or different layers never inherit a sweep timer after a mode change', () => {
  const clock = createSweepClock();
  const slow = {lightMode:'sweepdual', speed:10};
  clock.applied(slow, 40);
  assert.ok(clock.pace(slow, 100).wait > 0);
  assert.equal(clock.pace({lightMode:'static'}, 120).wait, 0);
  clock.applied(null, 140);
  assert.equal(clock.pace(slow, 141).wait, 0);
});

test('an unmasked legacy sweep cannot leak across a blend endpoint', () => {
  const clock = createSweepClock();
  const {pattern} = structuredClone(examples[1]);
  const sweep = pattern.scene.layers[1];
  Object.assign(sweep, {mode:'sweepdual', speed:0, gain:100, opacity:100});
  clock.applied(pattern, 0);
  const hidden = structuredClone(pattern);
  hidden.scene.layers[1].opacity = 0;
  assert.equal(clock.pace(hidden, 100).wait, 0);
  clock.applied(hidden, 100);
  assert.equal(clock.pace(pattern, 200).wait, 0);
  clock.applied(pattern, 200);
  Object.assign(hidden.scene.layers[1], {opacity:100, gain:0});
  assert.equal(clock.pace(hidden, 300).wait, 0);
});
