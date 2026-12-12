import {createRenderer} from './engine.mjs';
import {audioInput} from './music.mjs?v=11';
import {roomMix} from './room.mjs';
import {adaptMix, compileMix, defaultMix, validateMix, solidLimit, musicBrightness} from '../music/mapping.mjs';
import {targets} from '../music/catalog.mjs';
import {describe, fieldName} from '../music/recipes.mjs';
import {keepAttacks, sameEffects} from '../music/continuity.mjs';
import {createHitWindow} from '../music/analyzer.mjs';
import {createSweepClock} from '../music/legacy.mjs';
import {normalizePattern, sceneTuple} from '../music/codec.mjs';
import {dryPattern} from '../music/blend.mjs';

const el = id => document.getElementById(id);
const canvas = el('stripCanvas'), ctx = canvas.getContext('2d');
const target = el('soundTarget'), depth = el('soundDepth'), send = el('sendMusic');
const soundValue = el('soundValue');
const state = el('previewState');
const sensitivity = el('soundSensitivity'), band = el('soundBand');
const panel = el('soundPanel'), pause = el('pauseStrip');
let rendererBytes, editor, loadingEditor, base;

// Authored routes run immediately. Only the tools for changing them need
// the editor, example patterns and private cue display.
async function openEditor() {
  if (!panel.open || editor || loadingEditor) return;
  loadingEditor = true;
  const host = el('soundMix');
  host.textContent = 'Loading mix controls…';
  try {
    const {createMusicEditor} = await import('../music/editor.mjs');
    editor = createMusicEditor(host, next => {
      const moved = next.blend && next.blend.position !== mix?.blend?.position;
      window.setMusicMix({enabled: true, mix: next});
      if (moved) sendPosition();
    }, window.addMusicPreset, null, () => createRenderer(rendererBytes));
    // Keep the starting points within thumb reach above the source settings.
    const start = el('mixStart');
    start.append(host.querySelector('.music-example'));
    start.append(host.querySelector('.music-message'));
    updateEditor();
  } catch {
    host.textContent = 'Mix controls unavailable. Reopen Music response to retry. Basic controls still work.';
  } finally {
    loadingEditor = false;
  }
}
panel.addEventListener('toggle', openEditor);
window.addEventListener('online', openEditor);
let pattern, evaluate, mixed, signals, mix;
let dryScene, audioProfile, pendingPosition, restoring;
let sweep = createSweepClock();
const hits = createHitWindow();
let singleDepth, singleSensitivity, showingFill = false;
let frame, paused = false, changed = true, live = true;
let listening = false, lastSent = '', sentAt = -Infinity;
let microphone = false, followMic = false, bandChosen = false, controlChosen = false;
const micBars = [...document.querySelectorAll('.mic-levels i')];
const micResponse = el('micResponse');
let previousLayerList = '', lastValue = '', lastProfile = '';
const isMeter = mode => mode === 'percent' || mode === 'percenttri';
const labels = new Map(Array.from(el('animationMode').options, o => [o.value, o.text]));
const gamma = Array.from({length:256}, (_,v) => Math.round(255*Math.pow(v/255,1/2.2)));

// Avoid repainting unchanged rows between animation steps and on static presets.
const lastPixels = new Uint32Array(1000);
let previousCount = 0;
function dot(x, y, radius, alpha) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x,y,radius,0,2*Math.PI);
  ctx.fill();
}
function draw(pixels) {
  const width = canvas.clientWidth;
  if (!width) return;
  const count = pixels.length;
  const rows = Math.ceil(count / Math.max(1,Math.floor(width / (count>500 ? 4 : 7))));
  const cols = Math.ceil(count / rows);
  const height = Math.max(68,Math.min(196,rows*21+12));
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  if (canvas.width !== Math.round(width*dpr) || canvas.height !== Math.round(height*dpr)) {
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    canvas.style.height = height+'px';
  } else if (count === previousCount && pixels.every((pixel,i) => pixel === lastPixels[i])) {
    return;
  }
  previousCount = count;
  lastPixels.set(pixels);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);
  const dx = Math.min((width-6)/cols, 28), dy = height/rows;
  const radius = Math.max(0.8, Math.min(dx,dy)*0.38);
  const left = (width-cols*dx)/2;
  const glow = new Path2D();
  let paint;
  for (let i=0;i<count;i++) {
    const color = pixels[i], y = (Math.floor(i/cols)+0.5)*dy;
    const x = left + (i%cols+0.5)*dx;
    if (!color) {
      glow.moveTo(x+radius,y);
      glow.arc(x,y,radius,0,2*Math.PI);
      continue;
    }
    if (paint !== color) {
      paint = color;
      const r = gamma[(color>>16)&255], g = gamma[(color>>8)&255], b = gamma[color&255];
      ctx.fillStyle = 'rgb('+r+','+g+','+b+')';
    }
    dot(x,y,2.7*radius,.075);
    dot(x,y,1.6*radius,.16);
    dot(x,y,radius,1);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#27334a';
  ctx.fill(glow);
}

// Called immediately before a draft is saved. A structural edit must
// not leave a route pointing to a layer ID that can later be reused.
window.lightsFitMix = data => {
  if (!data.music || !pattern || lastProfile !== window.activeProfileId) return;
  try {
    const next = normalizePattern(data);
    const adapted = adaptMix(pattern, next, data.music.mix);
    if (microphone && !pattern.scene && !next.scene && pattern.lightMode !== next.lightMode) {
      adapted.routes = roomMix(next).routes;
    }
    data.music.mix = adapted;
  } catch {
    delete data.music;
    send.checked = followMic = false;
  }
};

function updateEditor() {
  const previous = pattern, previousMix = mix;
  const music = window.myData.music;
  pattern = normalizePattern(window.myData);
  mix = evaluate = mixed = null;
  let stored;
  if (music?.mix) {
    try {
      stored = validateMix(pattern, music.mix);
      if (music.enabled) mix = stored;
    } catch {
      send.checked = followMic = false;
      el('soundInfo').textContent = 'This mix has invalid controls. Choose a new effect mix.';
    }
  }
  // Give each fresh effect its own response without writing to a saved
  // preset when the mic starts. Solid and the meters have direct controls.
  const automatic = microphone && !music && !controlChosen && !pattern.scene &&
    pattern.lightMode !== 'static' && !isMeter(pattern.lightMode);
  if (automatic) {
    mix = roomMix(pattern);
    if (singleDepth != null) mix.depth = Number(singleDepth);
    if (singleSensitivity != null) mix.sensitivity = Number(singleSensitivity);
  }
  el('soundBandLabel').hidden = Boolean(mix);
  if (mix) target.value = 'mix';
  else if (target.value === 'mix') target.value = isMeter(pattern.lightMode) ? 'intensity' : 'brightness';
  if (!bandChosen) band.value = microphone || pattern.lightMode === 'percenttri' ? 'all' : 'bass';
  depth.value = mix?.depth ?? singleDepth ?? stored?.depth ?? (isMeter(pattern.lightMode) ? 100 : depth.defaultValue);
  sensitivity.value = mix?.sensitivity ?? singleSensitivity ?? stored?.sensitivity ?? sensitivity.defaultValue;
  el('responseDepth').value = depth.value + '%';
  el('responseSensitivity').value = sensitivity.value + '%';
  const layer = Number(target.value) || 0;
  const field = layer ? 'gain' : (mix ? 'brightness' : target.value);
  showingFill = isMeter(pattern.lightMode) && (mix
    ? mix.routes.some(r => r.field === 'intensity') : field === 'intensity');
  soundValue.hidden = microphone && showingFill;
  if (microphone) {
    micResponse.textContent = automatic ? describe(pattern.lightMode)
      : mix ? 'Effect mix · ' + mix.routes.length + ' routes'
      : band.selectedOptions[0].text + ' → ' + target.selectedOptions[0].text;
  }
  const manual = {
    depth: Number(depth.value), sensitivity: Number(sensitivity.value),
    routes: [{band: band.value, shape: 'level', amount: 100, layer, field}]
  };
  // Preserve attacks when only the hidden side changed. Switching saved
  // presets starts a new performance even if the two stacks look alike.
  const newProfile = audioProfile !== window.activeProfileId;
  if (newProfile || !keepAttacks(previous, previousMix, pattern, mix)) hits.reset();
  if (newProfile || !sameEffects(previous, pattern)) {
    sweep = createSweepClock();
    lastSent = '';
    clearTimeout(pendingPosition);
  }
  audioProfile = window.activeProfileId;
  const dry = dryPattern(pattern, stored);
  dryScene = stored?.blend ? sceneTuple(dry.scene) : null;
  const source = mix ? pattern : dry;
  evaluate = compileMix(source, mix || manual);
  if (editor) {
    const profile = window.settingsProfiles.find(p => p.id === window.activeProfileId);
    const sources = window.settingsProfiles.filter(p => p !== profile)
      .map(p => ({name: p.name, pattern: p.data, mix: p.data.music?.enabled ? p.data.music.mix : null}));
    editor.configure({pattern: source, name: profile?.name, mix, manual, locked: false,
      resume: !music?.enabled && stored, sources});
  }
  if (listening) evaluateAudio();
  else {
    editor?.meter(null);
    showValue();
  }
}

// Mirror the firmware's output gate. A quiet passage can still drive a
// pattern, but a zero master or exhausted budget cannot light any pixels.
function outputOff() {
  const ceiling = window.bleCapabilities?.currentCeiling ?? 3000;
  if (!ceiling) return 'Output off. Firmware ceiling is 0 mA.';
  if (Math.min(ceiling, base.maxCurrent) <= 500 + base.ledCount) return 'Output off. Check Current Budget in Settings.';
  return base.brightness ? '' : 'Output off. Brightness is zero.';
}

function updateTargets() {
  // Rebuild the dry board command on edits, never on the audio clock.
  base = window.lightsPreviewPayload();
  const count = base.ledCount + (base.ledCount === 1 ? ' LED' : ' LEDs');
  if (el('stripCount').textContent !== count) el('stripCount').textContent = count;
  if (outputOff()) {
    hits.reset();
    lastSent = '';
  }
  const layers = window.myData?.scene?.layers || [];
  const mode = window.myData.lightMode;
  const list = layers.length ? layers.map(l => [l.id, l.mode, l.role].join('-')).join(',') : mode;
  const profile = window.activeProfileId;
  if (list === previousLayerList && profile === lastProfile) {
    updateEditor();
    return route();
  }
  const selected = target.value;
  controlChosen = false;
  previousLayerList = list;
  target.replaceChildren(new Option('Effect mix','mix'), new Option('Brightness','brightness'));
  if (!layers.length) {
    for (const field of targets(mode)) {
      if (field !== 'brightness') target.add(new Option(fieldName(mode, field), field));
    }
  }
  for (const layer of layers) {
    target.add(new Option('#'+layer.id+' '+(labels.get(layer.mode) || layer.mode)+' gain', String(layer.id)));
  }
  target.value = !layers.length && isMeter(mode) ? 'intensity' : 'brightness';
  if (profile === lastProfile && layers.some(l => String(l.id) === selected)) target.value = selected;
  // Never silently redirect a layer modulation to a different preset or the entire strip.
  if (Number(selected) && target.value !== selected) send.checked = followMic = false;
  if (lastProfile && profile !== lastProfile) send.checked = false;
  lastProfile = profile;
  updateEditor();
  route();
}

function route() {
  const caps = window.bleCapabilities;
  const compatible = caps?.live === 1 || (caps?.protocol === 2 && caps.live == null && caps.transitions?.includes('instant'));
  const ready = window.charac?.service?.device?.gatt?.connected && compatible &&
    !window.bleApplyStatus?.failed && !el('bleDisconnect').disabled;
  send.disabled = !ready || !listening;
  if (microphone) {
    // The Start mic gesture arms live output in either connection order.
    // An explicit preview-only choice survives edits and reconnection.
    send.checked = Boolean(ready && followMic);
    const status = el('micStatus');
    const text = send.checked ? outputOff() || 'Live on ' + el('stripCount').textContent
      : !followMic ? 'Preview only. Enable Send to strip in Music response.'
      : el('bleDisconnect').disabled ? 'Preview only. Disconnecting…'
      : window.bleApplyStatus?.failed ? 'Preview only. Check the connection above.'
      : !navigator.bluetooth?.requestDevice ? 'Preview only. Try Chrome on Android for Bluetooth.'
      : !ready && window.charac ? 'Preview only. This firmware lacks live control.'
      : 'Preview only. Connect Bluetooth to go live.';
    if (status.textContent !== text) status.textContent = text;
  } else if (send.disabled) send.checked = false;
  el('soundDestination').hidden = microphone;
  el('soundDestination').textContent = !ready
    ? 'Preview only. Connect a strip with live control firmware to send music.'
    : send.checked && listening ? outputOff() || (caps.live === 1 ? 'Sending music to the strip. The preset sets the maximum level.'
      : 'Sending music with instant transitions for this firmware.')
    : 'Preview only. The strip uses its regular preset.';
}

function currentRange() {
  const budget = Math.min(window.myData.maxCurrent, window.bleCapabilities?.currentCeiling ?? 3000);
  return solidLimit(pattern, window.myData.ledCount, budget);
}

function evaluateFrame(sample) {
  const ceiling = window.myData.brightness;
  const result = evaluate(sample, ceiling);
  result.brightness = musicBrightness(result.brightness, ceiling, currentRange());
  return result;
}
function showValue() {
  const current = mixed?.pattern || pattern;
  let text = '';
  if (showingFill) {
    const fill = current.intensity;
    const count = base.ledCount;
    text = 'Fill ' + fill + '% · ' + Math.floor(count * fill / 100) + '/' + count + ' LEDs';
    if (microphone && micResponse.textContent !== text) micResponse.textContent = text;
  } else if (!mix && target.value === 'brightness') {
    text = (mixed?.brightness ?? base.brightness) + '%';
  } else if (!mix && current && Object.hasOwn(current, target.value)) {
    text = current[target.value] + '%';
  }
  if (soundValue.textContent !== text) soundValue.textContent = text;
}
function evaluateAudio() {
  mixed = evaluateFrame(signals);
  if (panel.open || (microphone && showingFill)) showValue();
  el('levelMeter').value = mixed.level;
  if (microphone && signals && !document.hidden) {
    micBars[0].style.transform = 'scaleX(' + signals.bass.level + ')';
    micBars[1].style.transform = 'scaleX(' + signals.mids.level + ')';
    micBars[2].style.transform = 'scaleX(' + signals.highs.level + ')';
  }
  if (mix && panel.open) editor?.meter(mixed);
}

function applyLevel(payload, frame = mixed) {
  if (!frame) return payload;
  const output = {...payload, brightness: frame.brightness};
  if (frame.pattern.scene) output.scene = sceneTuple(frame.pattern.scene);
  else for (const [key, value] of Object.entries(frame.pattern)) {
    if (value !== pattern[key]) output[key] = value;
  }
  return output;
}
const idle = payload => dryScene && payload.scene ? {...payload, scene: dryScene} : payload;
function outputFrame(now) {
  const input = hits.read(signals, now);
  return input === signals ? mixed : evaluateFrame(input);
}
window.lightsModulate = (payload, music) => {
  // A full write can move the strip away from the last sampled value.
  if (!music) {
    lastSent = '';
    sentAt = performance.now();
  }
  if (!listening || !send.checked || send.disabled || outputOff()) return idle(payload);
  if (music) return applyLevel(payload, music);
  // A full write can be the retry of a rejected tick. Use the latest
  // controls and any unplayed attack that is still in its original window.
  const current = outputFrame(sentAt);
  hits.consume();
  return applyLevel(payload, current);
};

// Moving the fader is a normal live pattern edit even when music is off.
// If music is already in flight, its next frame carries the position.
function sendPosition() {
  clearTimeout(pendingPosition);
  if (!dryScene || !window.charac?.service?.device?.gatt?.connected || window.bleApplyStatus?.failed ||
      (listening && send.checked && !send.disabled)) return;
  const wait = sentAt + 100 - performance.now();
  if (wait > 0) {
    pendingPosition = setTimeout(sendPosition, Math.ceil(wait));
    return;
  }
  sentAt = performance.now();
  window.bleWrite({live:true});
}
function restore() {
  lastSent = '';
  if (window.charac?.service?.device?.gatt?.connected && !window.bleApplyStatus?.failed) {
    restoring = window.bleWrite({live:true});
  }
}
const sample = audioInput((active, mic) => {
  const wasSending = listening && send.checked;
  const wasMic = microphone;
  listening = active;
  microphone = followMic = mic;
  signals = mixed = null;
  hits.reset();
  clearTimeout(pendingPosition);
  sweep = createSweepClock();
  editor?.meter(null);
  lastValue = lastSent = '';
  el('levelMeter').value = 0;
  // Speech, claps and phone speakers have little bass. Follow the full
  // room by default, preserving any manual band choice or authored routes.
  if (mic !== wasMic) updateEditor();
  if (!active) showValue();
  route();
  if (!active && wasSending) restore();
});
// An intentional disconnect can still finish a restore, even if Stop was
// tapped while an earlier frame was waiting for its acknowledgement.
window.lightsStopOutput = () => {
  if (send.checked && !send.disabled) {
    if (microphone) el('stopAudio').click();
    else send.click(); // Keep a file or tab playing locally.
  }
  if (window.processing && restoring === window.bleWriteTask) return restoring;
};
send.addEventListener('change', () => {
  if (microphone) followMic = send.checked;
  route();
  lastSent = '';
  sweep = createSweepClock();
  hits.reset();
  if (!send.checked) restore();
});
function adjust() {
  if (mix) {
    window.setMusicMix({enabled: true, mix: {...mix, depth: Number(depth.value), sensitivity: Number(sensitivity.value)}});
  } else {
    singleDepth = depth.value;
    singleSensitivity = sensitivity.value;
    updateEditor();
  }
}
band.addEventListener('input', () => { controlChosen = bandChosen = true; updateEditor(); });
for (const control of [depth, sensitivity]) control.addEventListener('input', adjust);
target.addEventListener('input', () => {
  controlChosen = target.value !== 'mix';
  if (target.value === 'mix') {
    const next = window.myData.music?.mix || (microphone ? roomMix(pattern) : defaultMix(pattern));
    window.setMusicMix({enabled:true, mix:{...next, depth:Number(depth.value), sensitivity:Number(sensitivity.value)}});
  } else if (mix && window.myData.music) {
    singleDepth = mix.depth;
    singleSensitivity = mix.sensitivity;
    window.setMusicMix({enabled:false, mix});
  } else updateEditor();
});
window.addEventListener('lightsProfileRenamed', updateEditor);
window.addEventListener('lightsSettingsChanged', e => {
  live = Boolean(e.detail.live);
  changed = true;
  updateTargets();
});
for (const event of ['bleConnected','bleDisconnected','bleWriteFailed','bleApplyStatus']) {
  window.addEventListener(event, () => {
    if (event === 'bleDisconnected' || event === 'bleWriteFailed') send.checked = false;
    if (event === 'bleConnected' || event === 'bleDisconnected') {
      lastValue = lastSent = '';
      clearTimeout(pendingPosition);
      sweep = createSweepClock();
      hits.reset();
    }
    route();
  });
}
pause.addEventListener('click', () => {
  if (!frame) return loadRenderer();
  paused = !paused;
  pause.textContent = paused ? 'Resume preview' : 'Pause preview';
  if (paused) state.textContent = 'Preview paused. Connected lights are unaffected.';
});

function transmit(now) {
  // Editing or restoring a preset still sends its full state. A deliberate
  // blackout only silences the stream of music-driven changes.
  if (!send.checked || send.disabled || outputOff()) return;
  if (mix) hits.observe(signals, now);
  if (window.processing || window.bleConnecting || window.bleApplyStatus?.failed || now - sentAt < 100) return;
  const frame = outputFrame(now);
  const legacy = window.bleCapabilities?.live !== 1;
  const clock = sweep;
  const pace = legacy ? clock.pace(frame.pattern, now) : {pattern: frame.pattern, wait: 0};
  if (pace.wait && !frame.pattern.scene) return;

  // Only the physical receiver sees a held sweep or a retained attack.
  const music = pace.wait ? {...frame, pattern: pace.pattern} : frame;
  const key = JSON.stringify([music.brightness, music.pattern]);
  const restoreHits = hits.consume();
  if (lastSent === key) return;
  lastSent = key;
  sentAt = now;
  const task = window.bleWrite({live: true, music, restoreHits});
  if (legacy) task.then(ok => { if (ok) clock.applied(pace.pattern, performance.now()); });
}

function tick() {
  const now = performance.now();
  try {
    if (listening) {
      signals = sample(now);
      evaluateAudio();
      transmit(now);
    }
    if (!frame || paused || document.hidden) return;
    const payload = listening ? applyLevel(base) : idle(base);
    const ceiling = Math.min(window.bleCapabilities?.currentCeiling ?? 3000,3000);
    const key = ceiling + (listening ? JSON.stringify(payload) : '');
    let command;
    if (key !== lastValue || changed) {
      command = {...payload};
      command.maxCurrent = Math.min(command.maxCurrent, ceiling);
      if (!lastValue || !changed || live) command.live = 1;
    }
    const pixels = frame(now,command);
    changed = false;
    lastValue = key;
    draw(pixels);
    if (mix?.blend && panel.open) {
      editor?.cue(now, signals, base.brightness, base.ledCount, Math.min(base.maxCurrent, ceiling), !listening);
    }
    const reason = outputOff() || (listening && currentRange() < base.brightness
        ? 'Solid music range · current limiting starts around ' + Math.round(currentRange()) + '% brightness.'
      : base.lightMode === 'shift' ? 'Shift rotates the previous pattern. A solid color looks stationary.'
      : base.lightMode === 'sunrise' && base.speed ? 'Sunrise uses real minutes. Set duration to 0 for full sun.'
      : 'Simulation · '+ceiling.toLocaleString()+' mA ceiling');
    if (state.textContent !== reason) state.textContent = reason;
  } catch (error) {
    state.textContent = 'Preview unavailable. '+error.message;
  }
}

async function loadRenderer() {
  pause.disabled = true;
  state.textContent = 'Loading the effect renderer…';
  try {
    const res = await fetch(new URL('./renderer.wasm', import.meta.url), {cache:'no-cache'});
    if (!res.ok) throw Error('Could not load the effect renderer.');
    rendererBytes = await res.arrayBuffer();
    frame = await createRenderer(rendererBytes);
    pause.textContent = 'Pause preview';
  } catch {
    state.textContent = 'Preview unavailable. Strip controls still work.';
    pause.textContent = 'Retry preview';
  } finally {
    pause.disabled = false;
  }
}

function pump() {
  const start = performance.now();
  tick();
  const interval = listening ? 25 : (!frame || paused || document.hidden) ? 150 : frame.interval();
  setTimeout(pump, Math.max(1, interval - (performance.now() - start)));
}
updateTargets();
openEditor();
loadRenderer();
pump();
