// The VM and inline DOM fixtures run classic scripts to inspect the controller's
// private helpers. Inline the same modules the browser loads.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const read = file => readFileSync(resolve(__dirname, '../..', file), 'utf8');
const registry = read('music/registry.mjs').replace(/^export const registry =/m, 'const EFFECT_REGISTRY =');
module.exports = read('lights.js').replace(
  "import { registry as EFFECT_REGISTRY } from './music/registry.mjs';", () => registry
).replace(
  "import { createSceneEdits } from './music/edits.mjs';", () => read('music/edits.mjs').replace('export function', 'function')
);
