// Build only when C++ changes. Controllers use the bundled reactor offline.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
process.chdir(path.resolve(__dirname, '..'));

const wasm = 'preview/renderer.wasm';
const stamp = 'preview/renderer.sha256';
function digest() {
  const files = ['preview/renderer.cpp', 'scripts/build-preview.cjs', wasm];
  for (const root of ['src', 'tests/host/stubs']) {
    for (const file of fs.readdirSync(root, {recursive:true})) {
      if (/\.(h|cpp)$/.test(file)) files.push(root + '/' + file);
    }
  }
  const hash = createHash('sha256');
  for (const file of files.sort()) hash.update(file + '\0').update(fs.readFileSync(file));
  return hash.digest('hex') + '\n';
}
if (process.argv.includes('--check')) {
  if (!fs.existsSync(wasm) || !fs.existsSync(stamp) || fs.readFileSync(stamp,'utf8') !== digest()) {
    throw Error('Preview differs from firmware. Run npm run build:preview with WASI SDK 25.');
  }
  console.log('PASS bundled strip renderer matches source fingerprint');
} else {
  const sdk = process.env.WASI_SDK_PATH;
  if (!sdk) throw Error('Set WASI_SDK_PATH to the extracted WASI SDK 25 directory.');
  const json = process.env.ARDUINOJSON_DIR || '.pio/libdeps/esp32dev/ArduinoJson/src';
  const target = wasm + '.tmp';
  const flags = ['-std=c++17','-Os','-mexec-model=reactor','-fno-exceptions','-fno-rtti',
    '-Itests/host/stubs','-Isrc','-I'+json,'-DARDUINOJSON_ENABLE_STD_STRING=1',
    '-DARDUINOJSON_ENABLE_ARDUINO_STRING=0','-DARDUINOJSON_ENABLE_ARDUINO_STREAM=0',
    '-DARDUINOJSON_ENABLE_ARDUINO_PRINT=0','-DLIGHTS_CURRENT_CEILING_MA=3000',
    '-Wl,--strip-all','-Wl,--export=lights_interval','-Wl,--export=lights_frame','-Wl,--export=lights_input','-Wl,--export=lights_output'];
  try {
    execFileSync(path.join(sdk,'bin/clang++'), [...flags, 'preview/renderer.cpp','-o', target], {stdio:'inherit'});
    fs.chmodSync(target, 0o644);
    fs.renameSync(target, wasm);
    fs.writeFileSync(stamp, digest());
  } finally {
    fs.rmSync(target, {force:true});
  }
}
