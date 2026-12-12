import {defaultMix} from '../music/mapping.mjs';

const clamp = x => Math.max(0, Math.min(1, x));
const ordered = xs => xs.sort((a, b) => a - b);
const at = (sorted, q) => Math.max(.00004, sorted[Math.floor((sorted.length - 1) * q)]);
const spread = (sorted, q) => 20 * Math.log10(at(sorted, q) / at(sorted, .20));

// At 40 Hz, 72 readings cover roughly four beats at 120 BPM. Ignore single
// loud outliers and leave a little space above the steady room sound. Bass
// has very few FFT bins, so its noise floor fluctuates more than the others.
function meter(minDb, widthDb, margin, span, soloDb = minDb) {
  const history = [];
  let activity = 0, independent = 0, previous = 0;
  return (raw, dt) => {
    history.push(raw);
    if (history.length > 72) history.shift();
    const sorted = ordered(history.slice());
    const base = at(sorted, .20);
    const low = base * (1 + margin);
    const motion = spread(sorted, .95);
    const moving = clamp((motion - minDb) / widthDb);
    // A band can open the gate on its own if its changes are strong and
    // recent. Close during breaks before the old peaks leave the window.
    const recent = spread(ordered(history.slice(-36)), .92);
    const solo = clamp(Math.min(motion - soloDb, recent - soloDb + .5) / 1.3);
    const rate = 1 - Math.exp(-dt / .058);
    activity += ((history.length < 10 ? 0 : moving) - activity) * rate;
    independent += ((history.length < 12 ? 0 : solo) - independent) * rate;
    const range = Math.max(at(sorted, .95) - low, base * span);
    const value = clamp((raw - low) / range) * activity;
    // Emphasize new energy. Taking the loudest band alone would stay
    // pinned when several instruments take turns with no gaps.
    const accent = independent * clamp(.28 * value + 3 * Math.max(0, value - previous));
    previous = value;
    return {independent, value, accent};
  };
}

// One instance per mic session. Condition magnitudes *before* the four
// followers so a pause cannot turn ambient hiss into Hit or Step events.
export function createRoomInput() {
  const bass = meter(4.6, 2.8, .19, .9, 7);
  const mids = meter(1.45, 2.1, .09, .5, 2.6);
  const highs = meter(1.18, 1.45, .10, .25, 2.4);
  const all = meter(2.35, 1.3, .08, .28);
  let bassShare = 0;
  return (raw, dt) => {
    const room = all(raw.all, dt);
    const low = bass(raw.bass, dt), mid = mids(raw.mids, dt), high = highs(raw.highs, dt);
    // When low rumble dominates the mic, require movement within a band.
    // Strong bass pulses still qualify even with no mids or highs.
    bassShare += (raw.bass / Math.max(.00004, raw.all) - bassShare) * (1 - Math.exp(-dt / .24));
    room.independent *= clamp((.87 - bassShare) / .13);
    const gate = Math.max(room.independent, low.independent, mid.independent, high.independent);
    const level = x => gate < .25 || x < .085 ? 0 : 1.23 * x;
    // A heavily compressed track can trade bass for hats at almost constant
    // power. Let those accents carry the meter when total energy is flat.
    const accent = Math.max(low.accent, mid.accent, high.accent);
    return {
      bass: level(low.value * gate),
      mids: level(mid.value * gate),
      highs: level(high.value * gate),
      all: level(Math.max(room.value * room.independent, accent * (1 - room.independent)))
    };
  };
}

// On a small wearable, movement alone can hide a beat. Split the existing
// light budget between the effect's own band and short, full-mix accents.
// Keep the DJ movement routes and authored mixes intact.
export function roomMix(pattern) {
  const mix = defaultMix(pattern);
  if (pattern.scene) return mix;
  const light = mix.routes.find(r => r.field === (pattern.lightMode === 'blinkrandom' ? 'intensity' : 'brightness'));
  if (light && !(light.shape === 'hit' && light.band === 'all')) {
    const amount = Math.round(light.amount * (light.shape === 'hit' ? .30 : .50));
    light.amount -= amount;
    mix.routes.push({...light, band: 'all', shape: 'hit', amount});
  }
  return mix;
}
