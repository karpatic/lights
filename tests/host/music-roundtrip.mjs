// Optional cross-app check against two running local servers. Set PLAYWRIGHT_MODULE
// to the Playwright entry point if the package isn't installed in this checkout.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { examples } from '../../music/examples.mjs';
import { pairMix, replaceSide, keepSide } from '../../music/pair.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--mute-audio']
});

async function downloadMix(panel) {
  const [download] = await Promise.all([
    panel.page().waitForEvent('download'), panel.locator('.music-export').click()
  ]);
  const buffer = await readFile(await download.path());
  return { name: download.suggestedFilename(), mimeType: 'application/json', buffer };
}

async function setHardware(page, { ledCount, colorOrder, maxCurrent, brightness }) {
  await page.locator('#settingsOpen').click();
  await page.locator('#ledCount').fill(String(ledCount));
  await page.locator('#colorOrder').selectOption(colorOrder);
  await page.locator('#maxCurrent').fill(String(maxCurrent));
  await page.locator('#settingsClose').click();
  await page.locator('#sceneBrightness').fill(String(brightness));
}

function verifyPreset(profile, item, hardware, enabled = true) {
  assert.equal(profile.name, item.name);
  assert.deepEqual(profile.data.scene, item.pattern.scene);
  assert.deepEqual(profile.data.music, { enabled, mix: item.mix });
  const { ledCount, pixelCount, pixelPin, colorOrder, maxCurrent, brightness } = profile.data;
  assert.deepEqual({ ledCount, pixelCount, pixelPin, colorOrder, maxCurrent, brightness },
    { ...hardware, pixelCount: hardware.ledCount, pixelPin: 15 });
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  context.setDefaultTimeout(10000);
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'bluetooth', { value: {
      getDevices: async () => [], getAvailability: async () => false
    } });
  });
  const lights = await context.newPage();
  const panel = lights.locator('#soundPanel');
  const openPanel = async () => {
    await lights.waitForSelector('#stripCount:not(:empty)');
    if (!await panel.evaluate(el => el.open)) await panel.locator('summary').click();
    await panel.locator('.music-example').waitFor();
  };
  const stored = () => lights.evaluate(() => {
    const { profiles, activeProfileId } = JSON.parse(localStorage.getItem('ledControllerProfiles'));
    return { profiles, active: profiles.find(profile => profile.id === activeProfileId) };
  });
  const source = { ledCount: 137, colorOrder: 'BRG', maxCurrent: 2187, brightness: 37 };
  const destination = { ledCount: 29, colorOrder: 'GBR', maxCurrent: 1729, brightness: 23 };
  const item = structuredClone(examples.find(example => example.name === 'Tidal sparks'));
  await lights.goto(process.env.LIGHTS_TEST_URL || 'http://127.0.0.1:8881/bt.html');
  await openPanel();
  await panel.locator('.music-example').selectOption(item.name);
  await setHardware(lights, source);
  await panel.locator('.music-amount').last().fill('-63');
  item.mix.routes.at(-1).amount = -63;
  await lights.locator('#saveProfileBtn').click();
  await lights.reload();
  await openPanel();
  const original = await stored();
  verifyPreset(original.active, item, source);
  assert.equal(await panel.locator('.music-amount').last().inputValue(), '-63');
  const outgoing = await downloadMix(panel);
  const expected = { format: 'lights-mix', version: 1, name: item.name, pattern: item.pattern, mix: item.mix };
  assert.deepEqual(JSON.parse(outgoing.buffer.toString()), expected, 'only pattern and routes are portable');

  const dj = await context.newPage();
  await dj.goto(process.env.TEST_URL || 'http://127.0.0.1:8879/');
  await dj.locator('#lights-fx-toggle').click();
  const fx = dj.locator('#lights-fx');
  await fx.locator('.music-file').setInputFiles(outgoing);
  await fx.locator('.music-route').nth(3).waitFor();
  assert.equal(await fx.locator('.music-amount').last().inputValue(), '-63');
  assert.equal(await fx.locator('#lights-effect').inputValue(), 'scene');
  await fx.locator('#lights-depth').fill('48');
  await fx.locator('.music-band').first().selectOption('mids');
  const returned = await downloadMix(fx);
  expected.mix.depth = 48;
  expected.mix.routes[0].band = 'mids';
  assert.deepEqual(JSON.parse(returned.buffer.toString()), expected, 'DJ edits leave the complete scene intact');

  // Import into a different local setup to catch leaks in either direction.
  await setHardware(lights, destination);
  await panel.locator('.music-file').setInputFiles(returned);
  await lights.waitForFunction(id => window.activeProfileId !== id, original.active.id);
  await lights.reload();
  await openPanel();
  const result = await stored();
  assert.notEqual(result.active.id, original.active.id);
  assert.equal(result.profiles.length, original.profiles.length + 1);
  assert.deepEqual(result.profiles.filter(p => p.id !== result.active.id), original.profiles,
    'import preserves previously saved presets, including the one with the same name');
  verifyPreset(result.active, expected, destination);
  assert.equal(await lights.locator('#soundDepth').inputValue(), '48');
  assert.equal(await panel.locator('.music-band').first().inputValue(), 'mids');
  lights.once('dialog', dialog => dialog.accept('Mid tide'));
  await lights.locator('.profile-card.active [data-action="rename"]').click();
  const renamed = await downloadMix(panel);
  assert.deepEqual(JSON.parse(renamed.buffer.toString()), { ...expected, name: 'Mid tide' },
    'renaming a preset updates the exported name without another edit');

  // Pair a starting point with a saved preset. Loading the hidden side edits
  // this draft without adding another preset or saving the edits prematurely.
  const bands = examples.find(e => e.name === 'Three bands');
  const aurora = examples.find(e => e.name === 'Aurora fade');
  const picker = panel.locator('.music-pair');
  const position = panel.locator('.music-position');
  await panel.locator('.music-example').selectOption(bands.name);
  assert.equal(await picker.getAttribute('aria-label'), 'Blend with');
  await picker.selectOption({ label: 'Mid tide' });
  const initial = pairMix(bands, JSON.parse(renamed.buffer.toString()), 0);
  const created = await stored();
  verifyPreset(created.active, initial, destination);
  assert.equal(await position.inputValue(), '0');
  assert.equal(await picker.getAttribute('aria-label'), 'Load B');
  assert.equal(await panel.locator('.music-link').isVisible(), false);
  const [chooser] = await Promise.all([
    lights.waitForEvent('filechooser'), picker.selectOption('file')
  ]);
  await chooser.setFiles(outgoing);
  await panel.locator('.music-right').filter({ hasText: item.name }).waitFor();
  const queued = replaceSide(initial, 'right', JSON.parse(outgoing.buffer.toString()));
  await position.fill('100');
  assert.equal(await picker.getAttribute('aria-label'), 'Load A');
  await picker.selectOption({ label: aurora.name });
  queued.mix.blend.position = 100;
  const paired = replaceSide(queued, 'left', aurora);
  paired.name = created.active.name;
  await panel.locator('[data-scope=a]').click();
  await panel.getByRole('button', {name: 'Cue A', exact: true}).click();
  await panel.locator('.music-cue i').first().waitFor();
  await panel.locator('.music-palette input').first().fill('#efa046');
  paired.pattern.scene.layers.find(n => n.mode === 'aurora').colorOne = 0xefa046;
  assert.equal(await position.inputValue(), '100', 'previewing and recoloring A leaves B in charge');
  paired.mix.blend.position = 37;
  await position.fill('37');
  assert.equal(await picker.isDisabled(), true, 'both sides are visible at an intermediate position');
  assert.equal(await panel.locator('.music-percent-a').innerText(), 'A 63%');
  assert.equal(await panel.locator('.music-percent-b').innerText(), '37% B');
  assert.deepEqual(await stored(), created);

  const saveReload = async () => {
    await lights.locator('#saveProfileBtn').click();
    await lights.reload();
    await openPanel();
    return stored();
  };
  const saved = await saveReload();
  assert.equal(saved.active.id, created.active.id);
  verifyPreset(saved.active, paired, destination);
  assert.equal(await position.inputValue(), '37');
  assert.equal(await panel.locator('#sendMusic').isDisabled(), true);
  // A single control can temporarily take over without baking the fader
  // position into the saved layer opacities or losing the two sets of routes.
  await panel.locator('#soundTarget').selectOption('brightness');
  const paused = await saveReload();
  verifyPreset(paused.active, paired, destination, false);
  assert.equal(await position.isVisible(), false);
  await panel.locator('#soundTarget').selectOption('mix');
  assert.equal(await position.inputValue(), '37');
  const blendFile = await downloadMix(panel);
  const portable = { format: 'lights-mix', version: 2, ...paired };
  assert.deepEqual(JSON.parse(blendFile.buffer.toString()), portable);

  await fx.locator('.music-file').setInputFiles(blendFile);
  const djPosition = fx.locator('.music-position');
  await djPosition.waitFor();
  assert.equal(await djPosition.inputValue(), '37');
  assert.equal(await fx.locator('.music-left').innerText(), aurora.name);
  assert.equal(await fx.locator('.music-right').innerText(), item.name);
  assert.equal(await fx.locator('.music-link').getAttribute('aria-pressed'), 'false');
  await djPosition.fill('71');
  const djBlend = await downloadMix(fx);
  portable.mix.blend.position = 71;
  assert.deepEqual(JSON.parse(djBlend.buffer.toString()), portable, 'only the fader position changed');

  await setHardware(lights, source);
  await panel.locator('.music-file').setInputFiles(djBlend);
  await lights.waitForFunction(id => window.activeProfileId !== id, paused.active.id);
  await lights.reload();
  await openPanel();
  const imported = await stored();
  assert.deepEqual(imported.profiles.filter(p => p.id !== imported.active.id), paused.profiles);
  verifyPreset(imported.active, portable, source);
  assert.equal(await position.inputValue(), '71');
  for (const side of ['left', 'right']) {
    await lights.locator(`[data-profile-id="${imported.active.id}"] .profile-name`).click();
    await panel.locator('.music-keep-' + side).click();
    const kept = keepSide(portable, side);
    const single = await stored();
    verifyPreset(single.active, kept, source);
    assert.deepEqual(single.profiles.find(p => p.id === imported.active.id), imported.active);
    assert.equal(await position.isVisible(), false);
    const file = await downloadMix(panel);
    assert.deepEqual(JSON.parse(file.buffer.toString()), { format: 'lights-mix', version: 1, ...kept });
  }
  assert.deepEqual(errors, []);
  console.log('PASS: Lights to WebDeckDJ and back, saved routes, scenes, blends, separate presets and local hardware.');
} finally { await browser.close(); }
