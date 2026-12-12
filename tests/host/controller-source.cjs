// The VM and inline DOM fixtures run classic scripts to inspect the controller's
// private helpers. Inline its one static import from the same generated module.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const read = file => readFileSync(resolve(__dirname, '../..', file), 'utf8');
const registry = read('music/registry.mjs').replace(/^export const registry =/m, 'const EFFECT_REGISTRY =');
module.exports = read('lights.js').replace(
  "import { registry as EFFECT_REGISTRY } from './music/registry.mjs';", () => registry
);
