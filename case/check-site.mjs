import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { STLLoader } from './vendor/STLLoader.module.js';

const root = new URL('./', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  const target = match[1];
  if (/^(?:https?:|data:|#)/.test(target)) continue;
  assert((await stat(new URL(target, root))).isFile(), target);
}
assert(html.includes('PROTOTYPE') && html.includes('Physical fit unverified'));
const report = JSON.parse(await readFile(new URL('verification.json', root), 'utf8'));
for (const [name, expected] of Object.entries({ ...report.sha256, ...report.source_and_builder_sha256 })) {
  const bytes = await readFile(new URL(name, root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, name);
}
const sizes = {};
for (const name of ['base', 'lid', 'print-layout']) {
  const bytes = await readFile(new URL(`assets/${name}.stl`, root));
  const geometry = new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const positions = geometry.getAttribute('position');
  assert(positions.count > 0 && positions.count % 3 === 0);
  assert.equal(positions.count / 3, report.stl[`${name}.stl`].facets);
  assert(Array.from(positions.array).every(Number.isFinite));
  geometry.computeBoundingBox();
  sizes[name] = { facets: positions.count / 3, min: geometry.boundingBox.min.toArray(), max: geometry.boundingBox.max.toArray() };
  assert(Math.abs(geometry.boundingBox.min.z) < 1e-5);
  geometry.dispose();
}
console.log(JSON.stringify({ status: 'PASS', local_links: 'resolved', artifact_hashes: 'matched', stl_loader: sizes }, null, 2));
