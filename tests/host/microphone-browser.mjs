// Run against the Lights static server with LIGHTS_TEST_URL, PLAYWRIGHT_MODULE
// and CHROME_BIN if needed. Chromium reads our WAVE instead of a real microphone.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.LIGHTS_TEST_URL || 'http://127.0.0.1:8000/bt.html';

function bassPulse() {
  // Repeating 110 Hz bass followed by silence, both long enough for the
  // analyser and the slower strip writer to reach their steady values.
  const rate = 48000;
  const wave = Buffer.alloc(44 + 2 * rate);
  wave.write('RIFF');
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(rate, 24);
  wave.writeUInt32LE(rate * 2, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write('data', 36);
  wave.writeUInt32LE(rate * 2, 40);
  for (let i = 0; i < rate / 2; i++) {
    wave.writeInt16LE(Math.round(24000 * Math.sin(2 * Math.PI * 110 * i / rate)), 44 + i * 2);
  }
  return wave;
}

function devices() {
  const writes = window.writes = [];
  const statusUuid = 'beb5483e-36e1-4688-b7f5-ea07361b2625';
  const bytes = text => new TextEncoder().encode(text);
  const status = Object.assign(new EventTarget(), { async startNotifications() { return this; } });
  const info = { readValue: async () => bytes(JSON.stringify({
    edits: window.advertiseEdits,
    protocol: 2, pixelPin: 15, currentCeiling: 3000, live: 1, statusUuid, scene: [2,6,512], registry: 1
  })) };
  const device = Object.assign(new EventTarget(), { name: 'Music Strip', id: 'test-mic' });
  const command = {
    service: { device },
    async writeValueWithResponse(data) {
      const payload = JSON.parse(new TextDecoder().decode(data));
      writes.push(payload);
      if (window.holdDim && payload.brightness < 20) {
        window.holdDim = false;
        await new Promise(resolve => { window.finishDim = resolve; });
      }
      window.lastAck = payload.id;
      status.value = bytes('A:' + payload.id);
      status.dispatchEvent(new Event('characteristicvaluechanged'));
    }
  };
  device.gatt = { connected: true, getPrimaryService: async () => ({
    getCharacteristic: async uuid => uuid === statusUuid ? status : uuid.endsWith('24') ? info : command
  }) };
  Object.defineProperty(navigator, 'bluetooth', { value: {
    getDevices: async () => [], requestDevice: async () => device
  } });

  const capture = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  window.inputs = [];
  navigator.mediaDevices.getUserMedia = async options => {
    inputs.push(options);
    if (window.deny) throw new DOMException('Denied', 'NotAllowedError');
    const stream = await capture(options);
    window.track = stream.getAudioTracks()[0];
    if (window.deferInput) await new Promise(resolve => { window.completeInput = resolve; });
    return stream;
  };
  const connect = AudioNode.prototype.connect;
  window.speakerConnections = 0;
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target === this.context.destination) window.speakerConnections++;
    return connect.call(this, target, ...rest);
  };
}

async function check(browser, mobile) {
  const page = await browser.newPage({
    viewport: { width: mobile ? 360 : 1280, height: 820 }, isMobile: mobile, hasTouch: mobile
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7000);
  await page.addInitScript(devices);
  // The optional standalone download embeds these files instead.
  const separateAssets = new URL(url).pathname.endsWith('/bt.html');
  const offlinePreview = separateAssets && !mobile;
  let editors = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('/music/editor.mjs')) editors++;
  });
  if (offlinePreview) {
    await page.route('**/preview/renderer.wasm', route => route.abort(), { times: 1 });
  }
  await page.goto(url);
  const el = id => page.locator('#' + id);
  const tap = id => mobile ? el(id).tap() : el(id).click();
  await page.waitForSelector('#stripCount:not(:empty)');
  await tap('stripCount');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ledCount');
  if (mobile) assert.equal(await el('ledCount').inputValue(), '15');
  else await el('ledCount').fill('15');
  await tap('settingsClose');
  await page.waitForFunction(() => document.querySelector('#stripCount').textContent === '15 LEDs');
  const connect = async () => {
    const before = await page.evaluate(() => writes.length);
    await tap('btConnect');
    await page.waitForFunction(before => writes.length > before && !window.bleConnecting, before);
  };
  // The user can either connect first or listen in preview before pairing.
  if (!mobile) await connect();
  assert.equal(await page.evaluate(() => inputs.length), 0);
  await tap('phoneMic');
  await page.waitForFunction(() => window.track?.readyState === 'live' && document.querySelector('#levelMeter').value > 0.25);
  assert.equal(await el('phoneMic').getAttribute('aria-pressed'), 'true');
  assert.ok(await el('micAuto').isChecked());
  assert.ok(await el('micGain').isHidden());
  const input = await page.evaluate(() => inputs[0]);
  assert.ok(input.audio && !input.video);
  if (mobile) {
    // The preview uses the actual firmware renderer. For the centered
    // 15-pixel red strip, the central pixel should follow the bass.
    const readPixel = loud => page.waitForFunction(loud => {
      const meter = document.querySelector('#levelMeter');
      if (loud ? meter.value < 0.8 : meter.value > 0.2) return false;
      const canvas = document.querySelector('#stripCanvas');
      return [canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[0]];
    }, loud).then(handle => handle.jsonValue());
    const [peak] = await readPixel(true);
    const [quiet] = await readPixel(false);
    assert.ok(peak > quiet, 'the local preview follows the microphone before connecting');
    assert.equal(await page.evaluate(() => writes.length), 0);
    await connect();
  }
  await page.waitForFunction(() => document.querySelector('#sendMusic').checked &&
    new Set(writes.map(w => w.brightness).filter(Number.isInteger)).size >= 3);
  assert.equal(await page.evaluate(() => writes[0].ledCount), 15);
  assert.equal(await page.evaluate(() => speakerConnections), 0, 'the mic never feeds the speaker');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await page.evaluate(() => window.myData.brightness), 20, 'preset stays dry');
  assert.equal(editors, 0, 'the mic and live output do not need the mix editor');
  if (offlinePreview) {
    assert.equal(await el('pauseStrip').textContent(), 'Retry preview');
    await tap('pauseStrip');
    await page.waitForFunction(() => document.querySelector('#previewState').textContent.startsWith('Simulation'));
    assert.ok(await el('sendMusic').isChecked(), 'preview retry leaves the mic live');
  }
  if (offlinePreview) await page.context().setOffline(true);
  if (!await el('soundPanel').evaluate(panel => panel.open)) await tap('soundPanel summary');
  if (offlinePreview) {
    await page.waitForFunction(() => document.querySelector('#soundMix').textContent.includes('unavailable'));
    await page.context().setOffline(false);
  }
  await page.waitForSelector('.music-example');
  if (separateAssets) assert.equal(editors, offlinePreview ? 2 : 1);
  assert.ok(await el('sendMusic').isChecked(), 'opening or recovering the editor keeps the strip live');
  if (!mobile) {
    // A changing color route should go quiet on the wire only when the
    // user blacks out the whole strip. The source and controls stay live.
    await page.selectOption('.music-example', 'Three bands');
    await el('sceneBrightness').fill('0');
    await page.waitForFunction(() => writes.at(-1).brightness === 0 && !window.processing);
    const dark = await page.evaluate(() => writes.length);
    assert.match(await el('micStatus').textContent(), /Brightness is zero/);
    await page.waitForFunction(() => document.querySelector('#levelMeter').value > .8);
    await page.waitForFunction(() => document.querySelector('#levelMeter').value < .2);
    assert.equal(await page.evaluate(() => writes.length), dark, 'skip color deltas during blackout');
    await tap('stripCount');
    await el('ledCount').fill('12');
    await tap('settingsClose');
    await page.waitForFunction(() => writes.at(-1).ledCount === 12 && !window.processing);
    assert.match(await el('micStatus').textContent(), /Brightness is zero/);
    await el('sceneBrightness').fill('20');
    assert.equal(await el('micStatus').textContent(), 'Live on 12 LEDs');
    await page.waitForFunction(() => writes.at(-1).colorOne != null && !('lightMode' in writes.at(-1)));
    await tap('settingsOpen');
    await el('maxCurrent').fill('0');
    await tap('settingsClose');
    await page.waitForFunction(() => writes.at(-1).maxCurrent === 0 && !window.processing);
    const off = await page.evaluate(() => writes.length);
    assert.match(await el('micStatus').textContent(), /Current Budget/);
    await page.waitForFunction(() => document.querySelector('#levelMeter').value > .8);
    await page.waitForFunction(() => document.querySelector('#levelMeter').value < .2);
    assert.equal(await page.evaluate(() => writes.length), off);
    await tap('settingsOpen');
    await el('maxCurrent').fill('3000');
    await tap('settingsClose');
    await page.waitForFunction(() => writes.length > 1 && writes.at(-1).colorOne != null && !('lightMode' in writes.at(-1)));
    await el('soundTarget').selectOption('brightness');
    await el('animationMode').selectOption('static');
  }
  if (mobile) {
    const target = el('soundTarget');
    await el('animationMode').selectOption('pacifica');
    assert.equal(await target.inputValue(), 'mix');
    assert.match(await el('micResponse').textContent(), /waves/);
    assert.ok(await page.evaluate(() => !myData.music), 'mic defaults do not write a mix into the draft');
    await el('animationMode').selectOption('percenttri');
    assert.equal(await target.inputValue(), 'intensity');
    assert.deepEqual(await target.locator('option').allTextContents(), ['Effect mix', 'Brightness', 'Fill']);
    assert.equal(await el('soundDepth').inputValue(), '100');
    assert.equal(await el('intensity').inputValue(), '100');
    const start = await page.evaluate(() => writes.length);
    await page.waitForFunction(start => writes.slice(start).some(w => w.intensity === 100), start);
    await page.waitForFunction(() => document.querySelector('#micResponse').textContent.includes('15/15'));
    // Hold silence beyond the pulse's release tail without stopping capture.
    await page.evaluate(() => { track.enabled = false; });
    await page.waitForFunction(() => writes.at(-1).intensity === 0);
    assert.match(await el('micResponse').textContent(), /Fill 0% · 0\/15 LEDs/);
    assert.ok(await page.evaluate(start => writes.slice(start).every(w =>
      w.brightness == null || w.brightness === 20), start), 'Fill keeps brightness steady');
    await target.selectOption('brightness');
    await page.waitForFunction(() => writes.at(-1).brightness === 0 && writes.at(-1).intensity === 100);
    await target.selectOption('intensity');
    await page.waitForFunction(() => writes.at(-1).brightness === 20 && writes.at(-1).intensity === 0);
    await page.evaluate(() => { track.enabled = true; });
    await page.waitForFunction(() => writes.at(-1).intensity > 80);
    await el('animationMode').selectOption('static');
    assert.equal(await target.inputValue(), 'brightness');
    assert.ok(await el('sendMusic').isChecked(), 'returning to Solid keeps the mic live');
    await page.waitForFunction(() => writes.at(-1).brightness < 20);

    await tap('sendMusic');
    await page.waitForFunction(() => writes.at(-1).brightness === 20 && !window.processing);
    await tap('micAuto');
    await el('micGain').fill('-18');
    assert.equal(await el('micGainValue').textContent(), '-18 dB');
    await tap('micAuto');
    assert.equal(await el('sendMusic').isChecked(), false, 'input changes respect preview only');
    assert.equal(await page.evaluate(() => inputs.length), 1, 'auto and manual share the same capture');
    await tap('bleDisconnect');
    await connect();
    assert.equal(await el('sendMusic').isChecked(), false, 'reconnecting respects a manual opt-out');
    const before = await page.evaluate(() => writes.length);
    await page.waitForFunction(() => document.querySelector('#levelMeter').value > 0.8);
    await page.waitForFunction(() => document.querySelector('#levelMeter').value < 0.2);
    assert.equal(await page.evaluate(() => writes.length), before, 'preview continues with output disabled');
    await tap('sendMusic');
    await page.waitForFunction(() => writes.at(-1).brightness < 20);
  }
  await tap(mobile ? 'phoneMic' : 'stopAudio');
  await page.waitForFunction(() => track.readyState === 'ended' && !window.processing &&
    writes.at(-1).brightness === 20 && !document.querySelector('#sendMusic').checked);
  assert.equal(await el('phoneMic').getAttribute('aria-pressed'), 'false');
  assert.equal(await el('levelMeter').evaluate(m => m.value), 0);

  const count = await page.evaluate(() => { window.deny = true; return writes.length; });
  await tap('phoneMic');
  await page.waitForFunction(() => inputs.length === 2 && /denied|allow|permission|blocked/i.test(document.querySelector('#micStatus').textContent));
  assert.equal(await el('sendMusic').isChecked(), false);
  assert.equal(await page.evaluate(() => writes.length), count, 'denied audio cannot change the strip');
  // The browser can finish a permission prompt after the user has moved
  // to another source. The late microphone must release its tracks.
  await page.evaluate(() => { window.deny = false; window.deferInput = true; });
  await tap('phoneMic');
  await page.waitForFunction(() => window.completeInput);
  if (!await el('soundPanel').evaluate(panel => panel.open)) await tap('soundPanel summary');
  await tap('testBeat');
  await page.evaluate(() => completeInput());
  await page.waitForFunction(() => track.readyState === 'ended');
  await page.waitForFunction(() => document.querySelector('#levelMeter').value > 0.2);
  assert.equal(await el('sendMusic').isChecked(), false, 'file playback is still opt-in');
  await tap('stopAudio');

  // Interrupt a dimmed frame. Never leave capture running in the background.
  await page.evaluate(() => { window.deferInput = false; });
  if (mobile) {
    for (const action of ['twice', 'stopFirst', 'restart']) {
      await page.evaluate(() => { window.holdDim = true; window.finishDim = null; });
      await tap('phoneMic');
      await page.waitForFunction(() => window.finishDim);
      if (action === 'stopFirst') await tap('phoneMic');
      await tap('bleDisconnect');
      if (action === 'twice') await el('bleDisconnect').evaluate(button => button.click());
      if (action === 'restart') {
        await tap('phoneMic');
        await page.waitForFunction(() => track.readyState === 'live');
        assert.equal(await el('sendMusic').isChecked(), false);
      }
      assert.ok(await page.evaluate(() => !!window.charac), 'keep the link until the pending write finishes');
      await page.evaluate(() => finishDim());
      await page.waitForFunction(() => !window.charac);
      assert.equal(await page.evaluate(() => writes.at(-1).brightness), 20, 'restore before disconnect');
      assert.ok(await page.evaluate(() => lastAck === writes.at(-1).id));
      if (action === 'restart') await tap('phoneMic');
      assert.equal(await page.evaluate(() => track.readyState), 'ended');
      await connect();
    }
  }
  await tap('phoneMic');
  await page.waitForFunction(() => track.readyState === 'live' && writes.at(-1).brightness < 20);
  await page.evaluate(mobile => {
    if (mobile) {
      Object.defineProperty(document, 'hidden', { value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    } else track.dispatchEvent(new Event('mute'));
  }, mobile);
  await page.waitForFunction(() => track.readyState === 'ended' && writes.at(-1).brightness === 20);

  // Start a fresh session after the interruption. Only the phone's board
  // advertises layer edits. Both boards must receive the full preset on Stop.
  await page.reload();
  if (mobile) await page.evaluate(() => { window.advertiseEdits = 1; });
  await tap('soundPanel summary');
  await page.selectOption('.music-example', 'Tidal sparks');
  await connect();
  await tap('phoneMic');
  await page.waitForFunction(() => writes.length >= 4);
  await tap('phoneMic');
  await page.waitForFunction(() => track.readyState === 'ended' && !window.processing);
  const [initial, ...updates] = await page.evaluate(() => writes);
  const restored = updates.pop();
  assert.equal(initial.scene[1].length, 3);
  const mode = mobile ? 'Compact layer updates' : 'Full scene updates';
  assert.ok((await el('deviceDetails').textContent()).includes(mode));
  assert.deepEqual(restored, {...initial, id: restored.id, live: 1});
  if (mobile) {
    assert.ok(updates.every(w => w.live === 1 && !w.scene && w.edits?.[0] === initial.id &&
      w.edits.length > 1 && w.edits.slice(1).every(row => row.length === 5)));
  } else assert.ok(updates.every(w => w.scene && !w.edits));
  assert.deepEqual(errors, []);
  await page.close();
}

const folder = await mkdtemp(join(tmpdir(), 'lights-mic-'));
let browser;
try {
  const path = join(folder, 'pulse.wav');
  await writeFile(path, bassPulse());
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', headless: true,
    args: ['--mute-audio', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + path]
  });
  await check(browser, true);
  await check(browser, false);
  console.log('PASS fake mic, mobile and desktop, both connection orders, 15 LEDs, automatic BLE writes, reconnect, no feedback, rapid stop/disconnect, denial, late permission, file fallback, interruption, scene edits, fallback and full restore.');
} finally {
  await browser?.close();
  await rm(folder, { recursive: true, force: true });
}
