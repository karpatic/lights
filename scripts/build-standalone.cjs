// Optional one-file controller. The hosted page needs no build tool.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
process.chdir(path.resolve(__dirname, '..'));
const output = path.resolve('.test-output');
const esbuild = require(require.resolve('esbuild', {paths: [output]}));
const text = file => fs.readFileSync(file, 'utf8');
const embed = (file, type) => 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');
const scripts = [];
const page = text('bt.html')
  .replace(/<link rel="stylesheet" href="\.\/([^"?]+)(?:\?[^"]*)?">/g, (_, file) =>
    '<style>' + esbuild.transformSync(text(file), {loader: 'css', minify: true}).code + '</style>')
  .replace(/<script type="module" src="\.\/([^"?]+)(?:\?[^"]*)?"><\/script>/g, (_, file) => {
    scripts.push(file);
    return '';
  })
  .replace('./preview/window-seat.mp3', () => embed('preview/window-seat.mp3', 'audio/mpeg'));
assert.deepEqual(scripts, ['lights.js', 'preview/strip.mjs']);
const bundle = esbuild.buildSync({
  stdin: {contents: scripts.map(file => 'import "./' + file + '";').join('\n'), resolveDir: process.cwd()},
  bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: true, write: false
}).outputFiles[0].text;
const wasm = /new URL\("\.\/renderer\.wasm",\s*import\.meta\.url\)/;
assert.match(bundle, wasm);
const script = bundle.replace(wasm, () => JSON.stringify(embed('preview/renderer.wasm', 'application/wasm')));
const html = page.replace('</body>', () => '<script type="module">\n/*\n' +
  text('preview/ArduinoJson-LICENSE.txt') + '*/\n' + script + '\n</script>\n</body>');
assert.ok(!html.includes('src="./') && !html.includes('href="./') && !html.includes(process.cwd()));
fs.mkdirSync(output, {recursive: true});
fs.writeFileSync(path.join(output, 'lights-mic.html'), html);
console.log('Built .test-output/lights-mic.html (' + Buffer.byteLength(html) + ' bytes)');
