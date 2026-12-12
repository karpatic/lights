const SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c3319123';
const CHARACTERISTIC_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b2623';
const CAPABILITIES_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b2624';
const STATUS_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b2625';
const ESP_NAME = 'Music Strip';
const STORAGE_KEYS = ['ledControllerDefaults', 'ledControllerSettings'];
const LAST_DEVICE_ID_KEY = 'ledControllerLastDeviceId';
const PROFILE_STORAGE_KEY = 'ledControllerProfiles';
const ACTIVE_PROFILE_KEY = 'ledControllerActiveProfileId';

const DEFAULT_VALUES = {
  colorOne: 0xff0000,
  colorTwo: 0x00ff00,
  colorThree: 0x0000ff,
  brightness: 20,
  speed: 50,
  intensity: 75,
  count: 2,
  direction: 0,
  ledCount: 300,
  pixelCount: 300,
  pixelPin: 15,
  maxCurrent: 3000,
  colorOrder: 'GRB',
  lightMode: 'static',
  updated: true
};

const COLOR_FIELDS = ['colorOne', 'colorTwo', 'colorThree'];
const NUMBER_FIELDS = ['brightness', 'speed', 'intensity', 'count', 'ledCount', 'pixelPin', 'maxCurrent'];
const SELECT_FIELDS = ['animationMode', 'colorOrder', 'direction'];
const MODE_TUNABLE_FIELDS = ['colorOne', 'colorTwo', 'colorThree', 'brightness', 'speed', 'intensity', 'count', 'direction'];
const COLOR_ORDERS = new Set(['RGB', 'RBG', 'GRB', 'GBR', 'BRG', 'BGR']);
const FIELD_MAP = {
  animationMode: 'lightMode',
  colorOrder: 'colorOrder',
  colorOne: 'colorOne',
  colorTwo: 'colorTwo',
  colorThree: 'colorThree',
  brightness: 'brightness',
  speed: 'speed',
  intensity: 'intensity',
  count: 'count',
  direction: 'direction',
  ledCount: 'ledCount',
  pixelPin: 'pixelPin',
  maxCurrent: 'maxCurrent'
};

// BEGIN GENERATED EFFECT REGISTRY
const EFFECT_REGISTRY = [
  {
    "id": 0,
    "name": "static",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness"
    ],
    "defaults": {
      "colorOne": "#ff0000",
      "brightness": 20
    }
  },
  {
    "id": 1,
    "name": "statictri",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "colorThree",
      "brightness"
    ],
    "defaults": {
      "colorOne": "#ff0000",
      "colorTwo": "#00ff00",
      "colorThree": "#0000ff",
      "brightness": 20
    }
  },
  {
    "id": 2,
    "name": "perlinmove",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity",
      "direction"
    ],
    "defaults": {
      "colorOne": "#4f86f7",
      "colorTwo": "#7bdff2",
      "colorThree": "#b2f7ef",
      "brightness": 35,
      "speed": 45,
      "intensity": 70,
      "direction": 2
    }
  },
  {
    "id": 3,
    "name": "stream",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "brightness",
      "speed",
      "intensity",
      "direction"
    ],
    "defaults": {
      "colorOne": "#00d4ff",
      "colorTwo": "#ffffff",
      "colorThree": "#0088ff",
      "brightness": 30,
      "speed": 60,
      "intensity": 65,
      "direction": 0
    }
  },
  {
    "id": 4,
    "name": "palette",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "colorThree",
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#ff006e",
      "colorTwo": "#fb5607",
      "colorThree": "#ffbe0b",
      "brightness": 30,
      "speed": 50,
      "intensity": 75
    }
  },
  {
    "id": 5,
    "name": "plasma",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#6a00f4",
      "colorTwo": "#00b4d8",
      "colorThree": "#90e0ef",
      "brightness": 35,
      "speed": 55,
      "intensity": 80
    }
  },
  {
    "id": 6,
    "name": "pacifica",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity",
      "direction"
    ],
    "defaults": {
      "colorOne": "#003049",
      "colorTwo": "#2a9d8f",
      "colorThree": "#8ecae6",
      "brightness": 25,
      "speed": 35,
      "intensity": 70
    }
  },
  {
    "id": 7,
    "name": "sunrise",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "brightness",
      "speed",
      "intensity",
      "direction"
    ],
    "defaults": {
      "colorOne": "#ff4d00",
      "colorTwo": "#ffb703",
      "colorThree": "#ffd166",
      "brightness": 40,
      "speed": 20,
      "intensity": 65
    }
  },
  {
    "id": 8,
    "name": "aurora",
    "roles": [
      "base"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "brightness",
      "speed",
      "intensity",
      "direction"
    ],
    "defaults": {
      "colorOne": "#00f5d4",
      "colorTwo": "#9b5de5",
      "colorThree": "#f15bb5",
      "brightness": 30,
      "speed": 40,
      "intensity": 70
    }
  },
  {
    "id": 9,
    "name": "percent",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#00ff00",
      "brightness": 25,
      "count": 2
    }
  },
  {
    "id": 10,
    "name": "percenttri",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "colorThree",
      "brightness",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#00ff00",
      "colorTwo": "#ffff00",
      "colorThree": "#ff0000",
      "brightness": 25,
      "count": 3
    }
  },
  {
    "id": 11,
    "name": "shift",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "brightness",
      "speed",
      "direction"
    ],
    "defaults": {
      "colorOne": "#ff0054",
      "colorTwo": "#00bbf9",
      "colorThree": "#fee440",
      "brightness": 30,
      "speed": 55,
      "intensity": 70,
      "direction": 0
    }
  },
  {
    "id": 12,
    "name": "washingmachine",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "brightness",
      "speed",
      "intensity",
      "count",
      "direction"
    ],
    "defaults": {
      "colorOne": "#3a86ff",
      "colorTwo": "#8338ec",
      "colorThree": "#ff006e",
      "brightness": 30,
      "speed": 60,
      "intensity": 75,
      "count": 6,
      "direction": 0
    }
  },
  {
    "id": 13,
    "name": "blink",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness",
      "speed"
    ],
    "defaults": {
      "colorOne": "#ffffff",
      "brightness": 30,
      "speed": 70
    }
  },
  {
    "id": 14,
    "name": "blinktoggle",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "brightness",
      "speed"
    ],
    "defaults": {
      "colorOne": "#ffffff",
      "colorTwo": "#ff0000",
      "brightness": 30,
      "speed": 65
    }
  },
  {
    "id": 15,
    "name": "blinkrandom",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "brightness": 30,
      "speed": 65,
      "intensity": 80
    }
  },
  {
    "id": 16,
    "name": "heartbeat",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#ff0033",
      "brightness": 30,
      "speed": 45,
      "intensity": 70
    }
  },
  {
    "id": 17,
    "name": "twinkles",
    "roles": [
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#ffffff",
      "colorTwo": "#caffbf",
      "colorThree": "#9bf6ff",
      "brightness": 25,
      "speed": 50,
      "intensity": 75,
      "count": 4
    }
  },
  {
    "id": 18,
    "name": "swipe",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "colorTwo",
      "brightness",
      "speed",
      "direction"
    ],
    "defaults": {
      "colorOne": "#00f5ff",
      "colorTwo": "#006dff",
      "brightness": 30,
      "speed": 55,
      "direction": 0
    }
  },
  {
    "id": 19,
    "name": "swiperandom",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "brightness",
      "speed",
      "intensity",
      "direction"
    ],
    "defaults": {
      "brightness": 30,
      "speed": 60,
      "intensity": 80,
      "direction": 0
    }
  },
  {
    "id": 20,
    "name": "colorloop",
    "roles": [
      "overlay"
    ],
    "coverage": "full",
    "settings": [
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#ff0000",
      "colorTwo": "#00ff00",
      "colorThree": "#0000ff",
      "brightness": 30,
      "speed": 50
    }
  },
  {
    "id": 21,
    "name": "breath",
    "roles": [
      "overlay",
      "modifier"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "colorTwo",
      "colorThree",
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#00e5ff",
      "colorTwo": "#0055ff",
      "brightness": 25,
      "speed": 35,
      "intensity": 70
    }
  },
  {
    "id": 22,
    "name": "sweep",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity",
      "count",
      "direction"
    ],
    "defaults": {
      "colorOne": "#ffd60a",
      "brightness": 30,
      "speed": 60,
      "direction": 0
    }
  },
  {
    "id": 23,
    "name": "sweepdual",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "colorTwo",
      "brightness",
      "speed",
      "intensity",
      "count",
      "direction"
    ],
    "defaults": {
      "colorOne": "#ffd60a",
      "colorTwo": "#00b4d8",
      "brightness": 30,
      "speed": 60,
      "direction": 2
    }
  },
  {
    "id": 24,
    "name": "theater",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "brightness",
      "speed",
      "intensity",
      "count",
      "direction"
    ],
    "defaults": {
      "colorOne": "#ffffff",
      "colorTwo": "#ff006e",
      "colorThree": "#8338ec",
      "brightness": 30,
      "speed": 70,
      "count": 3,
      "direction": 0
    }
  },
  {
    "id": 25,
    "name": "fireworks",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity"
    ],
    "defaults": {
      "colorOne": "#ffbe0b",
      "colorTwo": "#fb5607",
      "colorThree": "#ff006e",
      "brightness": 35,
      "speed": 60,
      "intensity": 80,
      "count": 4
    }
  },
  {
    "id": 26,
    "name": "juggle",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "colorTwo",
      "colorThree",
      "brightness",
      "speed",
      "intensity",
      "count"
    ],
    "defaults": {
      "colorOne": "#38b000",
      "colorTwo": "#70e000",
      "colorThree": "#ccff33",
      "brightness": 30,
      "speed": 55,
      "count": 4,
      "direction": 0
    }
  },
  {
    "id": 27,
    "name": "bouncingballs",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "colorTwo",
      "colorThree",
      "brightness",
      "speed",
      "intensity",
      "count"
    ],
    "defaults": {
      "colorOne": "#caf0f8",
      "colorTwo": "#90e0ef",
      "colorThree": "#00b4d8",
      "brightness": 30,
      "speed": 45,
      "intensity": 75,
      "count": 3,
      "direction": 2
    }
  },
  {
    "id": 28,
    "name": "meteor",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity",
      "direction"
    ],
    "defaults": {
      "colorOne": "#f72585",
      "colorTwo": "#7209b7",
      "colorThree": "#3a0ca3",
      "brightness": 30,
      "speed": 65,
      "intensity": 75,
      "direction": 0
    }
  },
  {
    "id": 29,
    "name": "tetrix",
    "roles": [
      "overlay"
    ],
    "coverage": "sparse",
    "settings": [
      "colorOne",
      "colorTwo",
      "brightness",
      "speed"
    ],
    "defaults": {
      "colorOne": "#f77f00",
      "colorTwo": "#fcbf49",
      "colorThree": "#eae2b7",
      "brightness": 30,
      "speed": 55,
      "intensity": 70,
      "count": 4,
      "direction": 0
    }
  },
  {
    "id": 30,
    "name": "candle",
    "roles": [
      "overlay"
    ],
    "coverage": "full",
    "settings": [
      "colorOne",
      "brightness",
      "speed",
      "intensity",
      "count"
    ],
    "defaults": {
      "colorOne": "#ff6d00",
      "colorTwo": "#ff8500",
      "colorThree": "#ffd166",
      "brightness": 20,
      "speed": 25,
      "intensity": 85
    }
  }
];
const MODE_SETTINGS_CONFIG = Object.fromEntries(EFFECT_REGISTRY.map(e=>[e.name,{settings:e.settings,defaults:e.defaults}]));
// END GENERATED EFFECT REGISTRY

window.charac = window.charac || null;
window.notificationsActive = window.notificationsActive || false;
window.queued = window.queued || false;
window.processing = window.processing || false;
window.bleConnecting = window.bleConnecting || null;
window.settingsProfiles = window.settingsProfiles || [];
window.activeProfileId = window.activeProfileId || null;

function clampNumber(value, fallback, min, max) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

// A temporarily empty input (especially 0 mA) must never become a default command.
function validNumber(raw, min, max, decimal = false) {
  const syntax = decimal ? /^(?:\d+|\d*\.\d+)$/ : /^\d+$/;
  const value = Number(raw);
  return syntax.test(String(raw)) && Number.isFinite(value) && value >= min && value <= max ? value : null;
}

function bindNumberInput(input, current, accept, event = 'input', decimal = false) {
  const read = () => validNumber(input.value, Number(input.min || 0), Number(input.max || 100), decimal);
  input.addEventListener(event, () => {
    const value = read();
    input.setAttribute('aria-invalid', String(value === null));
    if (value !== null) accept(value);
  });
  input.addEventListener('blur', () => {
    if (read() === null) input.value = current();
    input.removeAttribute('aria-invalid');
  });
}

function rgbStringToHexInt(value) {
  const parts = String(value).split(',').map((part) => clampNumber(part.trim(), 0, 0, 255));
  if (parts.length !== 3) {
    return null;
  }
  return (parts[0] << 16) | (parts[1] << 8) | parts[2];
}

function normalizeColorValue(value, fallback = 0) {
  if (typeof value === 'string') {
    if (value.startsWith('#')) {
      const parsed = Number.parseInt(value.slice(1), 16);
      return Number.isNaN(parsed) ? fallback : parsed & 0xffffff;
    }

    if (value.includes(',')) {
      const parsed = rgbStringToHexInt(value);
      return parsed === null ? fallback : parsed;
    }
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed & 0xffffff : fallback;
}

function colorToHexInt(colorString) {
  return normalizeColorValue(colorString);
}

function hexIntToColor(value) {
  return `#${normalizeColorValue(value).toString(16).padStart(6, '0')}`;
}

function hexIntToRgbString(value) {
  const color = normalizeColorValue(value);
  const red = (color >> 16) & 0xff;
  const green = (color >> 8) & 0xff;
  const blue = color & 0xff;
  return `${red},${green},${blue}`;
}

function normalizeColorOrder(value) {
  const order = String(value || DEFAULT_VALUES.colorOrder).replace(/^NEO_/, '').toUpperCase();
  return COLOR_ORDERS.has(order) ? order : DEFAULT_VALUES.colorOrder;
}

function normalizeSettings(settings = {}) {
  const normalized = { ...DEFAULT_VALUES, ...settings };

  normalized.colorOne = normalizeColorValue(normalized.colorOne, DEFAULT_VALUES.colorOne);
  normalized.colorTwo = normalizeColorValue(normalized.colorTwo, DEFAULT_VALUES.colorTwo);
  normalized.colorThree = normalizeColorValue(normalized.colorThree, DEFAULT_VALUES.colorThree);
  normalized.brightness = clampNumber(normalized.brightness, DEFAULT_VALUES.brightness, 0, 100);
  normalized.speed = clampNumber(normalized.speed, DEFAULT_VALUES.speed, 0, normalized.lightMode === 'sunrise' ? 120 : 100);
  normalized.intensity = clampNumber(normalized.intensity, DEFAULT_VALUES.intensity, 0, 100);
  normalized.count = clampNumber(normalized.count, DEFAULT_VALUES.count, normalized.lightMode === 'washingmachine' ? 2 : 0, ['juggle','bouncingballs'].includes(normalized.lightMode) ? 8 : normalized.lightMode === 'candle' ? 16 : 100);
  normalized.direction = clampNumber(normalized.direction, DEFAULT_VALUES.direction, 0, ['washingmachine','pacifica','aurora','sunrise'].includes(normalized.lightMode) ? 1 : 2);
  normalized.ledCount = clampNumber(normalized.ledCount, DEFAULT_VALUES.ledCount, 1, 1000);
  normalized.pixelCount = normalized.ledCount;
  normalized.pixelPin = clampNumber(normalized.pixelPin, DEFAULT_VALUES.pixelPin, 0, 48);
  normalized.maxCurrent = clampNumber(normalized.maxCurrent, DEFAULT_VALUES.maxCurrent, 0, 50000);
  normalized.colorOrder = normalizeColorOrder(normalized.colorOrder);
  normalized.lightMode = Object.prototype.hasOwnProperty.call(MODE_SETTINGS_CONFIG, normalized.lightMode) ? normalized.lightMode : DEFAULT_VALUES.lightMode;
  if (normalized.scene) normalized.scene = migrateScene(normalized.scene);
  if (normalized.transition) normalized.transition = { ...normalized.transition };
  normalized.updated = true;

  return normalized;
}

// Schema 2 has six total nodes. Descriptive local presets remain lossless;
// fixed-width encoding is used only at the transport boundary.
const SCENE_NODE_LIMIT = 6;
function effectDefinition(name) { return EFFECT_REGISTRY.find(e=>e.name===name); }
function layerDefaults(mode, role, id, parent=0) {
  const d=normalizeSettings({...DEFAULT_VALUES,...effectDefinition(mode).defaults,lightMode:mode});
  return {id,role,parent,mode,colorOne:d.colorOne,colorTwo:d.colorTwo,colorThree:d.colorThree,
    speed:d.speed,intensity:d.intensity,direction:d.direction,count:d.count,gain:100,opacity:100,blend:'over',seed:id};
}
function newScene() {
  return { version: 2, layers: [{...layerDefaults('static','base',1),colorOne:0x001040}] };
}
function nextLayerIdentity(scene) {
  let id = 1;
  while (scene.layers.some(layer => layer.id === id)) id++;
  let seed = id;
  while (scene.layers.some(layer => layer.seed === seed)) seed++;
  return { id, seed };
}
function migrateScene(input) {
  const scene=JSON.parse(JSON.stringify(input));
  if(scene.version===1) {
    scene.layers=scene.layers.map((l,i)=>({...layerDefaults(l.mode,i?'overlay':'base',l.id),...l,role:i?'overlay':'base',parent:0,gain:100}));
    scene.version=2;
  }
  // Earlier drafts kept seed 0, which becomes 1 on the strip.
  if(scene.version===2 && Array.isArray(scene.layers)) {
    for(const layer of scene.layers) {
      if(layer?.seed!==0) continue;
      let seed=Number.isInteger(layer.id) && layer.id>0 && layer.id<=255 ? layer.id : 1;
      while(scene.layers.some(other=>other?.seed===seed)) seed++;
      layer.seed=seed;
    }
  }
  return scene;
}
function sceneTuple(input) {
  const scene=migrateScene(input);
  if(scene?.version!==2 || !Array.isArray(scene.layers) || scene.layers.length<1 || scene.layers.length>SCENE_NODE_LIMIT)
    throw Error('Scene requires 1–6 total layers and attached modifiers.');
  if(scene.layers[0].role!=='base') throw Error('The first layer must be a base.');
  const ids=new Set();
  return [2,scene.layers.map(l=>{
    const effect=effectDefinition(l.mode);
    if(!effect?.roles.includes(l.role)) throw Error(`Mode “${l.mode}” is unavailable as ${l.role}.`);
    if(!Number.isInteger(l.id) || l.id<1 || l.id>255 || ids.has(l.id)) throw Error('Invalid or duplicate layer identity.');
    ids.add(l.id);
    if(l.role==='modifier' ? !scene.layers.some(p=>p.id===l.parent && p.role!=='modifier') : l.parent!==0) throw Error('Invalid modifier target.');
    if(!['over','add'].includes(l.blend) || (l.role==='modifier' && l.blend!=='over')) throw Error('Invalid blend.');
    const fields=[[l.id,2,255],[['base','overlay','modifier'].indexOf(l.role),1,2],[effect.id,2,EFFECT_REGISTRY.length-1],[l.parent,2,255],
      [l.colorOne,6,0xffffff],[l.colorTwo,6,0xffffff],[l.colorThree,6,0xffffff],
      [l.opacity,2,100],[l.blend==='add'?1:0,1,1],[l.speed,2,l.mode==='sunrise'?120:100],
      [l.intensity,2,100],[l.direction,1,2],[l.count,2,100],[l.gain,2,100],[l.seed,8,0xffffffff]];
    return fields.map(([n,width,max])=>{
      if(!Number.isInteger(n) || n<0 || n>max) throw Error('Invalid layer controls.');
      return n.toString(16).padStart(width,'0');
    }).join('');
  })];
}
function transitionTuple(value = { type: 'crossfade', durationMs: 2500 }) {
  if (!['instant', 'crossfade'].includes(value.type) || !Number.isInteger(value.durationMs) || value.durationMs < 0 || value.durationMs > 60000) throw Error('Transition must be instant or crossfade, with duration 0–60 seconds.');
  return [value.type === 'instant' ? 0 : 1, value.durationMs];
}
function buildScenePayload(data) {
  const settings=normalizeSettings(data);
  return {scene:sceneTuple(settings.scene),ledCount:settings.ledCount,brightness:settings.brightness,
    maxCurrent:settings.maxCurrent,colorOrder:settings.colorOrder,transition:transitionTuple(settings.transition)};
}
function sceneFirmwareSupported() {
  const c=window.bleCapabilities?.scene;
  return window.bleProtocol===2 && Array.isArray(c) && c[0]===2 && c[1]>=SCENE_NODE_LIMIT && c[2]>=512 && window.bleCapabilities.registry===1;
}
function transitionFirmwareSupported() {
  const c=window.bleCapabilities?.scene;
  const transitions=window.bleCapabilities?.transitions;
  return window.bleProtocol===2 && (
    (Array.isArray(transitions) && transitions.includes('instant') && transitions.includes('crossfade')) ||
    (Array.isArray(c) && [1,2].includes(c[0]) && c[2]>=512)
  );
}
function importPresetLayer(profile,role,parent=0) {
  if(!profile || profile.data?.scene) throw Error('Choose a single-effect preset to copy.');
  const p=normalizeSettings(profile.data),effect=effectDefinition(p.lightMode);
  if(!effect?.roles.includes(role)) throw Error(`Mode “${p.lightMode}” is unavailable as a layered ${role}.`);
  const scene=migrateScene(window.myData.scene || newScene());
  if(scene.layers.length>=SCENE_NODE_LIMIT) throw Error('Maximum six total nodes.');
  const {id,seed}=nextLayerIdentity(scene);
  scene.layers.push({...layerDefaults(p.lightMode,role,id,parent),seed,colorOne:p.colorOne,colorTwo:p.colorTwo,colorThree:p.colorThree,
    speed:p.speed,intensity:p.intensity,direction:p.direction,count:p.count,gain:p.brightness});
  return scene;
}

function buildEsp32Payload(data) {
  if (data.scene) return buildScenePayload(data);
  const settings = normalizeSettings(data);

  return {
    brightness: settings.brightness,
    lightMode: String(settings.lightMode).slice(0, 31),
    colorOne: hexIntToRgbString(settings.colorOne),
    colorTwo: hexIntToRgbString(settings.colorTwo),
    colorThree: hexIntToRgbString(settings.colorThree),
    ledCount: settings.ledCount,
    colorOrder: settings.colorOrder,
    maxCurrent: settings.maxCurrent,
    pixelPin: settings.pixelPin,
    pixelCount: settings.pixelCount,
    speed: settings.speed,
    intensity: settings.intensity,
    count: settings.count,
    direction: settings.direction,
    ...(settings.transition ? { transition: transitionTuple(settings.transition) } : {})
  };
}

function mergeStoredSettings() {
  const merged = {};

  for (const storageKey of STORAGE_KEYS) {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      continue;
    }

    try {
      Object.assign(merged, JSON.parse(raw));
    } catch (error) {
      console.error(`Failed to parse ${storageKey}:`, error);
    }
  }

  // A fresh phone starts with the short strip. Never resize an existing
  // preset on a device change, a rotation or a return visit.
  if (!Object.keys(merged).length && window.matchMedia?.('(pointer: coarse) and (max-width: 700px), (pointer: coarse) and (max-height: 540px)')?.matches) {
    merged.ledCount = 15;
  }
  return normalizeSettings(merged);
}

function persistSettings({ live = false, mapped = false } = {}) {
  if (!mapped) window.lightsFitMix?.(window.myData);
  const payload = JSON.stringify(window.myData);
  for (const storageKey of STORAGE_KEYS) {
    localStorage.setItem(storageKey, payload);
  }
  window.dispatchEvent(new CustomEvent('lightsSettingsChanged', { detail: { live } }));
}

function nextPresetName(profiles) {
  let index = 1;
  const taken = new Set(profiles.map((profile) => profile.name));
  while (taken.has(`Preset ${index}`)) {
    index += 1;
  }
  return `Preset ${index}`;
}

function buildProfileData(data) {
  return normalizeSettings(JSON.parse(JSON.stringify(data)));
}

function saveProfiles() {
  const payload = {
    profiles: window.settingsProfiles,
    activeProfileId: window.activeProfileId
  };
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(payload));

  if (window.activeProfileId) {
    localStorage.setItem(ACTIVE_PROFILE_KEY, window.activeProfileId);
  }
}

function parseStoredProfiles() {
  const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
  if (!raw) {
    return { profiles: [], activeProfileId: localStorage.getItem(ACTIVE_PROFILE_KEY) };
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      profiles: Array.isArray(parsed?.profiles) ? parsed.profiles : [],
      activeProfileId: parsed?.activeProfileId || localStorage.getItem(ACTIVE_PROFILE_KEY)
    };
  } catch (error) {
    console.error('Failed to parse profile storage:', error);
    return { profiles: [], activeProfileId: localStorage.getItem(ACTIVE_PROFILE_KEY) };
  }
}

function buildNewProfile(name, data) {
  return {
    id: `profile_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    data: buildProfileData(data),
    updatedAt: Date.now()
  };
}

const modeLabels = new Map();
function profileModeLabel(mode) {
  const options = document.getElementById('animationMode')?.options || [];
  for (const option of options) if (!modeLabels.has(option.value)) modeLabels.set(option.value, option.text);
  return modeLabels.get(mode) || mode;
}

function profileSettingsSummary(data) {
  const normalized = normalizeSettings(data || {});
  return `Br ${normalized.brightness}% · Sp ${normalized.speed}% · In ${normalized.intensity}% · Ct ${normalized.count}`;
}

function activeProfile() {
  return window.settingsProfiles.find((profile) => profile.id === window.activeProfileId) || null;
}

const presetDrafts = new Map();
const sceneDrafts = new Map();
let selectedNodeId = null;
const layerUIStates = new Map();
let layerUIProfile = null;
function layerUI() {
  if (!layerUIStates.has(window.activeProfileId)) layerUIStates.set(window.activeProfileId, {id:null, draft:null, creating:false});
  return layerUIStates.get(window.activeProfileId);
}
function pendingNode() { return window.myData?.scene && layerUI().creating ? layerUI().draft : null; }
function rememberDraft() {
  if (window.activeProfileId) presetDrafts.set(window.activeProfileId, buildProfileData(window.myData));
}
function updateUnsavedState() {
  const status = document.getElementById('unsavedState');
  if (!status) return;
  // The device supplies a fixed, read-only pin. Connecting cannot dirty the preset.
  const editable = data => {
    const settings = buildProfileData(data);
    delete settings.pixelPin;
    return JSON.stringify(settings);
  };
  status.textContent = editable(window.myData) === editable(activeProfile()?.data || {}) ? 'Saved' : 'Unsaved changes';
}
function renderProfileCards() {
  updateUnsavedState();
  const container = document.getElementById('profileCards');
  if (!container) {
    return;
  }

  const focused = document.activeElement;
  const focusedProfile = focused?.closest?.('[data-profile-id]')?.dataset.profileId;
  const focusedAction = focused?.dataset?.action;
  container.innerHTML = '';
  const copyContext = document.getElementById('copyContext');
  if (copyContext) {
    copyContext.hidden = !window.myData.scene;
    const role = document.getElementById('newLayerRole')?.value || 'overlay';
    const target = document.getElementById('newLayerTarget')?.selectedOptions?.[0]?.textContent;
    copyContext.textContent = 'Use in scene: copy as ' + role + (role === 'modifier' ? ' onto ' + target : '') + '. Use New layer to choose another role.';
  }

  window.settingsProfiles.forEach((profile) => {
    const card = document.createElement('div');
    card.dataset.profileId = profile.id;
    card.className = `profile-card${profile.id === window.activeProfileId ? ' active' : ''}`;


    const header = document.createElement('div');
    header.className = 'profile-card-header';

    const name = document.createElement('button');
    name.className = 'profile-name'; name.dataset.action='select';
    name.textContent = profile.name;

    const actions = document.createElement('div');
    actions.className = 'profile-actions';

    const edit = document.createElement('button');
    edit.className = 'profile-edit-btn';
    edit.type = 'button'; edit.dataset.action='rename';
    edit.textContent = 'Rename';
    edit.addEventListener('click', (event) => {
      event.stopPropagation();
      const nextName = window.prompt('Rename saved setting', profile.name);
      if (!nextName) {
        return;
      }

      const cleaned = nextName.trim();
      if (!cleaned) {
        return;
      }

      profile.name = cleaned;
      profile.updatedAt = Date.now();
      saveProfiles();
      renderProfileCards();
      if (window.activeProfileId === profile.id) window.dispatchEvent(new CustomEvent('lightsProfileRenamed'));
    });

    const remove = document.createElement('button');
    remove.className = 'profile-remove-btn';
    remove.type = 'button'; remove.dataset.action='delete';
    remove.textContent = 'Delete';
    remove.addEventListener('click', (event) => {
      event.stopPropagation();

      if (window.settingsProfiles.length <= 1) {
        window.alert('At least one preset is required.');
        return;
      }

      const confirmed = window.confirm(`Remove saved setting "${profile.name}"?`);
      if (!confirmed) {
        return;
      }

      const removedIndex = window.settingsProfiles.findIndex((item) => item.id === profile.id);
      if (removedIndex < 0) {
        return;
      }

      const wasActive = profile.id === window.activeProfileId;
      window.settingsProfiles.splice(removedIndex, 1);
      presetDrafts.delete(profile.id);
      sceneDrafts.delete(profile.id);
      layerUIStates.delete(profile.id);

      if (wasActive) {
        const fallbackIndex = Math.max(0, removedIndex - 1);
        const fallbackProfile = window.settingsProfiles[fallbackIndex] || window.settingsProfiles[0];
        if (fallbackProfile) {
          window.activeProfileId = fallbackProfile.id;
          window.myData = buildProfileData(presetDrafts.get(fallbackProfile.id) || fallbackProfile.data);
          persistSettings();
          applyDataToUI();
          if (isConnected()) {
            window.bleWrite();
          }
        }
      }

      saveProfiles();
      renderProfileCards();
    });

    const duplicate = document.createElement('button');
    duplicate.dataset.action='duplicate'; duplicate.textContent = 'Duplicate'; duplicate.className = 'profile-edit-btn';
    duplicate.addEventListener('click', () => {
      rememberDraft();
      const copy = buildNewProfile(profile.name + ' copy', profile.id === window.activeProfileId ? window.myData : (presetDrafts.get(profile.id) || profile.data));
      window.settingsProfiles.push(copy); window.activeProfileId = copy.id;
      window.myData = buildProfileData(copy.data); persistSettings(); saveProfiles(); applyDataToUI(); renderProfileCards();
      if (isConnected()) window.bleWrite();
    });
    actions.append(edit, duplicate, remove);
    if (window.myData.scene && !profile.data.scene) {
      const use = document.createElement('button'); use.dataset.action='copy'; use.textContent = 'Use in scene'; use.className = 'profile-edit-btn';
      const role = document.getElementById('newLayerRole')?.value || 'overlay';
      use.disabled = !effectDefinition(profile.data.lightMode)?.roles.includes(role) || window.myData.scene.layers.length >= SCENE_NODE_LIMIT;
      const target = document.getElementById('newLayerTarget')?.selectedOptions?.[0]?.textContent;
      use.title = 'Copy as ' + role + (role === 'modifier' ? ' onto ' + target : '');
      const roles = document.createElement('small'); roles.className='copy-roles';
      roles.textContent = 'Copy roles: ' + (effectDefinition(profile.data.lightMode)?.roles.join(', ') || 'none');
      actions.append(roles);
      use.addEventListener('click', () => copyPresetToScene(profile));
      actions.append(use);
    }
    header.append(name, actions);

    const sourceData = profile.id === window.activeProfileId ? window.myData : profile.data;

    const mode = document.createElement('div');
    mode.className = 'profile-mode';
    mode.textContent = sourceData.scene ? `Layered Scene · ${sourceData.scene.layers.length} layers` : profileModeLabel(sourceData.lightMode || DEFAULT_VALUES.lightMode);

    const settings = document.createElement('div');
    settings.className = 'profile-settings';
    settings.textContent = profileSettingsSummary(sourceData);

    card.append(header, mode, settings);

    const activate = () => {
      if (profile.id === window.activeProfileId) {
        return;
      }

      rememberDraft();
      window.activeProfileId = profile.id;
      window.myData = buildProfileData(presetDrafts.get(profile.id) || profile.data);
      persistSettings();
      applyDataToUI();
      saveProfiles();
      renderProfileCards();

      if (isConnected()) {
        window.bleWrite();
      }
    };

    name.addEventListener('click', activate);

    container.appendChild(card);
  });

  const createCard = document.createElement('div');
  createCard.className = 'profile-card create-new';
  createCard.setAttribute('role', 'button');
  createCard.setAttribute('tabindex', '0');
  createCard.textContent = '+ Create New';

  const createNew = () => {
    rememberDraft();
    const newProfile = buildNewProfile(nextPresetName(window.settingsProfiles), window.myData);
    window.settingsProfiles.push(newProfile);
    window.activeProfileId = newProfile.id;
    window.myData = buildProfileData(newProfile.data);
    saveProfiles();
    persistSettings({live:true});
    // Rebind the inspector to this profile. A pending layer stays with its owner.
    applyDataToUI();
    renderProfileCards();
  };

  createCard.addEventListener('click', createNew);
  createCard.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      createNew();
    }
  });

  container.appendChild(createCard);
  if (focusedProfile) {
    const card = [...container.children].find(c=>c.dataset.profileId===focusedProfile) || [...container.children].find(c=>c.dataset.profileId===window.activeProfileId);
    (card?.querySelector('[data-action="'+focusedAction+'"]') || card?.querySelector('.profile-name'))?.focus();
  }
}

function initializeProfiles() {
  const stored = parseStoredProfiles();
  const profiles = stored.profiles
    .map((profile) => {
      if (!profile || !profile.id || !profile.name) {
        return null;
      }

      return {
        id: profile.id,
        name: String(profile.name),
        data: buildProfileData(profile.data || {}),
        updatedAt: Number(profile.updatedAt) || Date.now()
      };
    })
    .filter(Boolean);

  if (!profiles.length) {
    const fallback = buildNewProfile('Preset 1', window.myData);
    profiles.push(fallback);
  }

  window.settingsProfiles = profiles;
  window.activeProfileId = profiles.some((profile) => profile.id === stored.activeProfileId)
    ? stored.activeProfileId
    : profiles[0].id;

  const selected = activeProfile();
  if (selected) {
    window.myData = buildProfileData(selected.data);
    persistSettings();
  }

  saveProfiles();
}

function bindProfileControls() {
  const saveButton = document.getElementById('saveProfileBtn');
  if (saveButton && saveButton.dataset.lightsBound !== 'true') {
    saveButton.addEventListener('click', () => {
      const profile = activeProfile();
      if (!profile) {
        return;
      }

      profile.data = buildProfileData(window.myData);
      profile.updatedAt = Date.now();
      presetDrafts.delete(profile.id);
      saveProfiles();
      renderProfileCards();
    });
    saveButton.dataset.lightsBound = 'true';
  }
}

function connectedGatt() {
  return window.charac?.service?.device?.gatt;
}

function isConnected() {
  return Boolean(connectedGatt()?.connected);
}

function renderConnectionDetails(connected = isConnected()) {
  const caps = connected && window.bleCapabilities;
  const device = connected && window.bleDevice;
  const details = document.getElementById('deviceDetails');
  const capability = document.getElementById('sceneCapability');
  const disconnect = document.getElementById('bleDisconnect');
  const retry = document.getElementById('bleRetry');
  const pin = document.getElementById('pixelPin');
  if (disconnect) disconnect.hidden = !connected;
  if (retry) retry.hidden = !connected || !window.bleApplyStatus?.failed;
  if (pin) pin.value = String(caps ? caps.pixelPin : window.myData?.pixelPin ?? DEFAULT_VALUES.pixelPin);
  if (details) {
    details.textContent = device
      ? (device.name || ESP_NAME) + ' · Device ID ' + device.id + (caps
        ? ' · Fixed GPIO ' + caps.pixelPin + ' · Current ceiling ' + caps.currentCeiling + ' mA · Up to ' + (caps.maxPixels || 1000) + ' LEDs.'
        : ' · Legacy firmware. Device limits are unconfirmed.')
      : 'Device details appear after connection. Firmware sets the data pin.';
  }
  if (capability) {
    capability.textContent = connected
      ? (sceneFirmwareSupported() ? 'Connected · scene schema 2 · maximum six nodes' : 'Connected firmware cannot run these scenes. Single effects remain available.')
      : 'Offline editing · connect to apply. Layered scenes require schema 2 firmware.';
  }
}

function applyUIState(connected) {
  const dashboard = document.getElementById('btDash');
  const connectCard = document.getElementById('connectCard');
  const statusIndicator = document.getElementById('statusIndicator');
  const connectButton = document.getElementById('btConnect');

  if (dashboard) {
    dashboard.classList.remove('hidden');
    dashboard.style.display = 'grid';
  }

  if (connectCard) {
    connectCard.classList.remove('hidden');
  }

  if (statusIndicator) {
    statusIndicator.classList.toggle('connected', connected);
  }

  if (connectButton) {
    connectButton.disabled = connected;
    if (connectButton.firstChild?.nodeType === 3) connectButton.firstChild.textContent = connected ? 'Connected ' : 'Connect Bluetooth ';
  }
  renderConnectionDetails(connected);
}

function applyDataToUI() {
  COLOR_FIELDS.forEach((field) => {
    const element = document.getElementById(field);
    if (element && window.myData[field] !== undefined) {
      element.value = hexIntToColor(window.myData[field]);
    }
  });

  NUMBER_FIELDS.forEach((field) => {
    const element = document.getElementById(field);
    if (element && window.myData[field] !== undefined) {
      element.value = String(window.myData[field]);
    }
  });

  const direction = document.getElementById('direction');
  if (direction && window.myData.direction !== undefined) {
    direction.value = String(window.myData.direction);
  }

  const animationMode = document.getElementById('animationMode');
  if (animationMode && window.myData.lightMode !== undefined) {
    animationMode.value = window.myData.lightMode;
  }

  const colorOrder = document.getElementById('colorOrder');
  if (colorOrder && window.myData.colorOrder !== undefined) {
    colorOrder.value = window.myData.colorOrder;
  }

  applyModeSettings(window.myData.lightMode, false);
  renderSceneEditor();
}

function modeConfigFor(mode) {
  return MODE_SETTINGS_CONFIG[mode] || MODE_SETTINGS_CONFIG[DEFAULT_VALUES.lightMode];
}

function setModeFieldVisibility(fieldId, visible) {
  const element = document.getElementById(fieldId);
  if (!element) {
    return;
  }

  const group = element.closest('.control-group');
  if (group) {
    group.style.display = visible ? '' : 'none';
  } else {
    element.style.display = visible ? '' : 'none';
  }
}

function applyModeSettings(mode, applyDefaults) {
  const config = modeConfigFor(mode);
  const visibleSettings = new Set(config.settings || []);
  const speed = document.getElementById('speed');
  if (speed) speed.max = mode === 'sunrise' ? '120' : '100';
  const labels = { intensity: (mode === 'percent' || mode === 'percenttri') ? 'Percentage filled' : 'Intensity',
    speed: mode === 'sunrise' ? 'Sun phase / duration' : 'Speed (0 slowest, 100 fastest)' };
  Object.entries(labels).forEach(([field, text]) => {
    const label = document.querySelector?.(`label[for="${field}"]`);
    if (label) label.textContent = text;
  });
  const randomButton = document.getElementById('randomColors');
  if (randomButton) randomButton.hidden = !COLOR_FIELDS.some(f=>visibleSettings.has(f));
  const count = document.getElementById('count');
  if (count) {
    count.max = ['juggle','bouncingballs'].includes(mode) ? '8' : mode === 'candle' ? '16' : String(Math.min(100, window.myData.ledCount));
    count.min = mode === 'washingmachine' ? '2' : '0';
  }
  const direction = document.getElementById('direction');
  if (direction) {
    [...direction.options].forEach(option => { option.disabled = ['washingmachine', 'pacifica', 'aurora', 'sunrise'].includes(mode) && option.value === '2'; });
  }

  MODE_TUNABLE_FIELDS.forEach((fieldId) => {
    setModeFieldVisibility(fieldId, visibleSettings.has(fieldId));
  });

  if (!applyDefaults) {
    renderProfileCards();
    return;
  }

  const nextData = { ...window.myData, lightMode: mode, scene: null };
  Object.entries(config.defaults || {}).forEach(([fieldId, value]) => {
    const dataKey = FIELD_MAP[fieldId];
    if (!dataKey) {
      return;
    }
    nextData[dataKey] = value;
  });

  window.myData = normalizeSettings(nextData);
  persistSettings();
  applyDataToUI();
  renderProfileCards();

  if (isConnected()) {
    window.bleWrite();
  }
}

function updateData(fieldId, rawValue) {
  const node = selectedNode();
  if (NUMBER_FIELDS.includes(fieldId) || fieldId === 'direction') {
    const input = document.getElementById(fieldId);
    const max = { ledCount:1000, maxCurrent:50000, pixelPin:48, direction:2 }[fieldId] || 100;
    rawValue = validNumber(rawValue, Number(input?.min || (fieldId === 'ledCount' ? 1 : 0)), Number(input?.max || max));
    if (rawValue === null) return;
  }
  if (node && (fieldId === 'animationMode' || MODE_TUNABLE_FIELDS.includes(fieldId)) && fieldId !== 'brightness') {
    if (fieldId === 'animationMode' && !effectDefinition(rawValue)?.roles.includes(node.role)) return;
    const key = fieldId === 'animationMode' ? 'mode' : fieldId;
    node[key] = COLOR_FIELDS.includes(fieldId) ? colorToHexInt(rawValue) : rawValue;
    if (key === 'mode') {
      node.speed = Math.min(node.mode === 'sunrise' ? 120 : 100, node.speed);
      node.direction = Math.min(['washingmachine','pacifica','aurora','sunrise'].includes(node.mode) ? 1 : 2, node.direction);
      node.count = clampNumber(node.count, 2, node.mode === 'washingmachine' ? 2 : 0, ['juggle','bouncingballs'].includes(node.mode) ? 8 : node.mode === 'candle' ? 16 : 100);
    }
    if(pendingNode()) { if(key==='mode')renderSceneEditor(); } else sceneEdited(key === 'mode'); return;
  }
  const dataKey = FIELD_MAP[fieldId];
  if (!dataKey) {
    return;
  }

  if (fieldId === 'animationMode') {
    applyModeSettings(rawValue, true);
    return;
  }

  if (COLOR_FIELDS.includes(fieldId)) {
    window.myData[dataKey] = colorToHexInt(rawValue);
  } else {
    window.myData[dataKey] = rawValue;
  }

  if (dataKey === 'ledCount') {
    window.myData.pixelCount = window.myData.ledCount;
  }

  window.myData.updated = true;
  persistSettings({live:true});
  updateUnsavedState();
  updateNodeSummaries();

  if (isConnected()) {
    window.bleWrite({live:true});
  }
}

function bindElement(id, eventName) {
  const element = document.getElementById(id);
  if (!element || element.dataset.lightsBound === 'true') {
    return;
  }

  if (NUMBER_FIELDS.includes(id)) {
    bindNumberInput(element, () => selectedNode()?.[id] ?? window.myData[id], value => updateData(id, value));
  } else {
    element.addEventListener(eventName, () => updateData(id, element.value));
  }
  element.dataset.lightsBound = 'true';
}

function bindControls() {
  COLOR_FIELDS.forEach((field) => bindElement(field, 'input'));
  NUMBER_FIELDS.forEach((field) => bindElement(field, 'input'));
  SELECT_FIELDS.forEach((field) => bindElement(field, 'change'));
}

let reconnectTimer = null;
let reconnectAttempts = 0;
let commandSequence = 0;
let connectionEpoch = 0;
let queuedLive = false;
let statusCharacteristic = null;
let confirmedPayload = null;
const BLE_TIMEOUT_MS = 3000;

function setApplyStatus(message, failed = false) {
  window.bleApplyStatus = { message, failed };
  const element = document.getElementById('bleApplyStatus');
  if (element) { element.textContent = message; element.dataset.failed = String(failed); }
  const retry = document.getElementById('bleRetry');
  if (retry) retry.hidden = !failed || !isConnected();
  window.dispatchEvent(new CustomEvent('bleApplyStatus', { detail: window.bleApplyStatus }));
}

function withTimeout(promise, message, duration = BLE_TIMEOUT_MS) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), duration);
  })]).finally(() => clearTimeout(timer));
}

function scheduleReconnect() {
  if (reconnectAttempts >= 3) { setApplyStatus('Reconnect stopped after three attempts. Use Connect to retry.', true); return; }
  if (reconnectTimer || !window.bleDevice) return;
  const delay = 1000 * (2 ** reconnectAttempts++);
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (!await window.bleAutoReconnect()) scheduleReconnect();
  }, delay);
}

function clearConnection() {
  connectionEpoch++;
  confirmedPayload = null;
  statusCharacteristic?.removeEventListener?.('characteristicvaluechanged', window.bleRead);
  statusCharacteristic = null;
  window.notificationsActive = false;
  window.charac = null;
  window.bleProtocol = null;
  window.bleCapabilities = null;
  window.pendingCommand?.finish({ status: 'error', error: 'disconnected' });
  window.processing = false;
  window.queued = false;
  applyUIState(false);
}

function releaseDevice(device) {
  if (!device) return;
  device.removeEventListener?.('gattserverdisconnected', handleDisconnect);
  delete device.datasetLightsDisconnectBound;
  if (device.gatt.connected) device.gatt.disconnect?.();
}

window.bleDisconnect = () => {
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
  const device = window.bleDevice;
  window.bleDevice = null;
  clearConnection();
  releaseDevice(device);
  localStorage.removeItem(LAST_DEVICE_ID_KEY);
  setApplyStatus('Disconnected. Connect Bluetooth to resume.');
  window.dispatchEvent(new CustomEvent('bleDisconnected'));
};

function handleDisconnect(event) {
  if (event?.target && event.target !== window.bleDevice) return;
  clearConnection();
  const retry = window.bleDevice?.id === loadRememberedDeviceId();
  setApplyStatus(retry ? 'Disconnected. Retrying up to three times.' : 'Disconnected. Connect Bluetooth to retry.', true);
  window.dispatchEvent(new CustomEvent('bleDisconnected'));
  if (retry) scheduleReconnect();
}

function attachDisconnectHandler(device) {
  if (!device || device.datasetLightsDisconnectBound) {
    return;
  }

  device.addEventListener('gattserverdisconnected', handleDisconnect);
  device.datasetLightsDisconnectBound = true;
}

function rememberDevice(device) {
  if (!device?.id) {
    return;
  }

  localStorage.setItem(LAST_DEVICE_ID_KEY, device.id);
}

function loadRememberedDeviceId() {
  return localStorage.getItem(LAST_DEVICE_ID_KEY);
}

async function connectToDevice(device) {
  attachDisconnectHandler(device);
  window.bleDevice = device;
  const epoch = ++connectionEpoch;
  confirmedPayload = null;
  try {
    setApplyStatus('Connecting…');
    const server = device.gatt.connected ? device.gatt : await withTimeout(device.gatt.connect(), 'Connection timed out');
    const service = await withTimeout(server.getPrimaryService(SERVICE_UUID), 'Service discovery timed out');
    const characteristic = await withTimeout(service.getCharacteristic(CHARACTERISTIC_UUID), 'Characteristic discovery timed out');
    if (epoch !== connectionEpoch) throw new Error('Connection changed');
    window.bleProtocol = null;
    window.bleCapabilities = null;
    let capabilityCharacteristic;
    try {
      capabilityCharacteristic = await withTimeout(service.getCharacteristic(CAPABILITIES_UUID), 'Capabilities discovery timed out');
    } catch (error) {
      // Only an absent characteristic evidences the older GATT layout.
      if (error.name !== 'NotFoundError') throw error;
      capabilityCharacteristic = characteristic;
    }
    const value = await withTimeout(capabilityCharacteristic.readValue(), 'Capabilities timed out');
    const response = new TextDecoder().decode(value).trim();
    let notifications = characteristic;
    let capabilities = null;
    const legacy = capabilityCharacteristic === characteristic && (response === 'Ready' || response === 'OK');
    if (!legacy) {
      try { capabilities = JSON.parse(response); }
      catch (_) { throw new Error(`Invalid capability response: ${response.slice(0, 80)}`); }
      if (capabilities?.protocol !== 2 || !Number.isInteger(capabilities.pixelPin) || capabilities.pixelPin < 0 ||
          !Number.isInteger(capabilities.currentCeiling) || capabilities.currentCeiling < 0) {
        throw new Error('Unsupported or invalid firmware capabilities');
      }
      if (capabilities.statusUuid !== undefined) {
        if (capabilities.statusUuid !== STATUS_UUID) throw new Error('Unsupported status characteristic');
        notifications = await withTimeout(service.getCharacteristic(STATUS_UUID), 'Status discovery timed out');
      } else if (capabilityCharacteristic !== characteristic) {
        throw new Error('Missing status characteristic in capabilities');
      }
    }
    await withTimeout(notifications.startNotifications(), 'Notifications timed out');
    if (epoch !== connectionEpoch) throw new Error('Connection changed');
    window.bleProtocol = capabilities ? 2 : 1;
    window.bleCapabilities = capabilities;
    if (capabilities) window.myData.pixelPin = capabilities.pixelPin;
    statusCharacteristic = notifications;
    statusCharacteristic.addEventListener('characteristicvaluechanged', window.bleRead);
    window.notificationsActive = true;
    window.charac = characteristic;
    if (epoch !== connectionEpoch) throw new Error('Connection changed');
    if (!await window.bleWrite()) throw new Error(window.bleApplyStatus?.message || 'Initial settings were not applied.');
    if (epoch !== connectionEpoch) throw new Error('Connection changed');
    rememberDevice(device);
    applyDataToUI();
    applyUIState(true);
    reconnectAttempts = 0;
    clearTimeout(reconnectTimer); reconnectTimer = null;
    window.dispatchEvent(new CustomEvent('bleConnected'));
    return true;
  } catch (error) {
    if (epoch === connectionEpoch) {
      clearConnection();
      releaseDevice(device);
      setApplyStatus(error.message, true);
    }
    throw error;
  }
}

async function withConnectionLock(connectAction) {
  if (window.bleConnecting) {
    return window.bleConnecting;
  }

  window.bleConnecting = (async () => {
    try {
      return await connectAction();
    } finally {
      window.bleConnecting = null;
    }
  })();

  return window.bleConnecting;
}

window.getRandomColor = () => Math.floor(Math.random() * 0xffffff);

// Music is part of a local draft. Only the explicit fields selected by
// buildEsp32Payload travel to the board. A file always creates a new preset.
window.setMusicMix = music => {
  window.myData.music = music;
  persistSettings({live: true});
  updateUnsavedState();
};
window.addMusicPreset = ({name, pattern, mix}, replacing = false) => {
  if (isConnected() && pattern.scene && !sceneFirmwareSupported()) {
    throw Error('This strip does not support layered scenes. Disconnect to edit this mix offline.');
  }
  const data = {...window.myData, scene: null, ...pattern, music: {enabled: true, mix}};
  if (replacing) {
    // Loading the hidden half is an edit of the current draft. Pairing has
    // already translated the new layer IDs and all their individual routes.
    window.myData = buildProfileData(data);
    persistSettings({live: true, mapped: true});
    applyDataToUI();
    updateUnsavedState();
    if (isConnected()) window.bleWrite({live: true});
    return;
  }
  const profile = buildNewProfile(name, data);
  rememberDraft();
  window.settingsProfiles.push(profile);
  window.activeProfileId = profile.id;
  window.myData = buildProfileData(profile.data);
  persistSettings();
  saveProfiles();
  applyDataToUI();
  renderProfileCards();
  if (isConnected()) window.bleWrite();
};
window.saveSettings = persistSettings;
window.buildEsp32Payload = buildEsp32Payload;
window.lightsPreviewPayload = () => {
  const payload = buildEsp32Payload(window.myData);
  delete payload.pixelPin; // The simulated board has its own fixed pin.
  return payload;
};

window.loadSettings = () => {
  window.myData = mergeStoredSettings();
  return window.myData;
};

window.updateUIFromData = applyDataToUI;

window.updateConnectionStatus = (connected) => {
  applyUIState(Boolean(connected));
};

window.checkConnectionStatus = () => {
  applyUIState(isConnected());
};

// A music tick can only change these controls. Send absolute changed values
// against the last acknowledged frame. A hardware edit, mode change or new
// scene tuple always goes through the ordinary full-settings transaction.
function musicDelta(previous, payload) {
  if (!previous) return payload;
  const patch = {};
  for (const key of Object.keys(payload)) {
    if (['id','transition','live'].includes(key) || payload[key] === previous[key]) continue;
    if (key === 'scene' && JSON.stringify(payload.scene) === JSON.stringify(previous.scene)) continue;
    if (!['brightness','speed','intensity','colorOne','colorTwo','colorThree'].includes(key)) return payload;
    patch[key] = payload[key];
  }
  if (!Object.keys(patch).length) return null;
  patch.id = payload.id;
  if (payload.live) patch.live = 1;
  else patch.transition = [0,0];
  return patch;
}

async function sendSettings(characteristic, live, music) {
  const epoch = connectionEpoch;
  if (window.myData.scene && !sceneFirmwareSupported()) {
    throw Error('This firmware cannot run layered scenes. Install scene schema 2 firmware, or select Single Effect. Nothing was sent.');
  }
  const settings = buildEsp32Payload(window.myData);
  // Work on a detached payload. Audio modulation never changes a preset or local storage.
  const payload = window.lightsModulate?.(settings, music) || settings;
  const transitions = transitionFirmwareSupported();
  // Older boards know Instant but restart a crossfade on every live edit.
  if (transitions) payload.transition = live && window.bleCapabilities?.live !== 1
    ? [0,0] : transitionTuple(window.myData.transition);
  else delete payload.transition;

  const modern = window.bleProtocol === 2;
  window.legacyWriteError = null;
  if (modern) {
    commandSequence = (commandSequence % 2147483647) + 1;
    payload.id = commandSequence;
    delete payload.pixelPin; // Modern pins are fixed by the build.
    if (live && window.bleCapabilities?.live === 1) payload.live = 1;
  }
  const command = modern && live && music ? musicDelta(confirmedPayload, payload) : payload;
  if (!command) return window.bleApplyStatus?.message || 'Settings applied.';
  const bytes = new TextEncoder().encode(JSON.stringify(command));
  if (bytes.byteLength > 512) throw Error('Command exceeds the 512-byte BLE value limit. Nothing was sent.');
  let applied;
  if (modern) {
    applied = new Promise(resolve => {
      const finish = status => {
        clearTimeout(timer);
        window.pendingCommand = null;
        resolve(status);
      };
      const timer = setTimeout(() => finish({status:'error', error:'application timeout'}), BLE_TIMEOUT_MS);
      window.pendingCommand = { id: payload.id, finish };
    });
  }
  const write = characteristic.writeValueWithResponse ? characteristic.writeValueWithResponse(bytes) : characteristic.writeValue(bytes);
  await withTimeout(write, 'BLE write timed out');
  if (window.legacyWriteError) throw new Error(`Firmware rejected settings: ${window.legacyWriteError}`);
  if (!applied) return 'Settings sent to legacy firmware; application and current limiting are unconfirmed.';

  const status = await applied;
  if (status.error === 'application timeout') throw Error('Application timeout. The strip did not confirm the latest settings.');
  if (status.status !== 'applied') throw Error(`Firmware rejected settings: ${status.error || 'unknown error'}`);
  if (epoch !== connectionEpoch) return 'Disconnected.';
  confirmedPayload = payload;
  const ceiling = window.bleCapabilities.currentCeiling;
  if (ceiling === 0) return 'Settings applied. Output disabled by this firmware’s 0 mA ceiling.';
  if (payload.maxCurrent === 0) return 'Settings applied. The current budget is 0 mA, so output is black. For the configured 300-LED setup, set Current Budget to 3000 mA only if your supply supports it.';
  if (Math.min(payload.maxCurrent, ceiling) <= 500 + payload.ledCount) return 'Settings applied. The effective current budget does not exceed the firmware reserve, so output is black.';
  if (payload.brightness === 0) return 'Settings applied. Brightness is 0%, so output is black.';
  return 'Settings applied.' + (window.myData.transition && !transitions ? ' This firmware uses its default transition.' : '');
}

window.bleWrite = ({ live = false, music = false } = {}) => {
  if (!isConnected()) return Promise.resolve(false);
  if (window.processing) {
    // Keep the newest state, but don't let a music tick cancel a queued preset fade.
    queuedLive = window.queued ? queuedLive && live : live;
    window.queued = true;
    return window.bleWriteTask;
  }
  window.processing = true;
  const characteristic = window.charac;
  const epoch = connectionEpoch;
  window.bleWriteTask = (async () => {
    try {
      do {
        window.queued = false;
        if (!live || window.bleApplyStatus?.failed) setApplyStatus('Applying settings…');
        try {
          const message = await sendSettings(characteristic, live, music);
          if (epoch !== connectionEpoch) return false;
          if (!window.queued && message !== window.bleApplyStatus?.message) setApplyStatus(message);
        } catch (error) {
          if (epoch !== connectionEpoch) return false;
          confirmedPayload = null;
          window.pendingCommand?.finish({status:'error',error:error.message});
          setApplyStatus(error.message, true);
          window.dispatchEvent(new CustomEvent('bleWriteFailed', { detail: error }));
          // A rejection applies to the earlier payload. Drain any newer edit on this link.
          if (!window.queued || !isConnected()) return false;
        }
        live = queuedLive;
        music = false; // Only idle ticks can request a delta. Never trim a queued editor change.
      } while (epoch === connectionEpoch && window.queued && isConnected());
      return epoch === connectionEpoch && isConnected();
    } finally {
      if (epoch === connectionEpoch) {
        window.processing = false;
        window.queued = false;
      }
    }
  })();
  return window.bleWriteTask;
};

window.bleRead = ({ target: { value } }) => {
  const message = new TextDecoder().decode(value);
  try {
    const compact = message.match(/^([AE]):(\d+)(?::([a-z_]+))?$/);
    const status = compact ? { status: compact[1] === 'A' ? 'applied' : 'error', id: Number(compact[2]), error: compact[3] } : JSON.parse(message);
    if ((status.status === 'applied' || status.status === 'error') && window.pendingCommand &&
        (status.id === window.pendingCommand.id || (status.status === 'error' && status.id === 0))) {
      window.pendingCommand.finish(status);
    }
    if (status.status === 'error' && window.bleProtocol === 1) {
      window.legacyWriteError = status.error || 'protocol error';
      setApplyStatus(`Firmware rejected settings: ${window.legacyWriteError}`, true);
    }
    // Notifications acknowledge commands; they never overwrite local saved settings.
  } catch (_) { /* Legacy OK/Ready are transport-era responses, not applied proof. */ }
};

window.ble = async () => {
  if (window.bleConnecting) return window.bleConnecting;
  reconnectAttempts = 0;
  clearTimeout(reconnectTimer); reconnectTimer = null;
  if (!('bluetooth' in navigator)) {
    const error = new Error('Web Bluetooth is not supported in this browser.');
    setApplyStatus(error.message, true);
    console.error(error.message);
    window.dispatchEvent(new CustomEvent('bleConnectionFailed', { detail: error }));
    return false;
  }

  if (isConnected()) {
    applyUIState(true);
    return true;
  }

  return withConnectionLock(async () => {
    let device;
    try {
      device = await navigator.bluetooth.requestDevice({
        filters: [{ name: ESP_NAME }],
        optionalServices: [SERVICE_UUID]
      });
      return await connectToDevice(device);
    } catch (error) {
      applyUIState(false);
      setApplyStatus(!device && error.name === 'NotFoundError' ? 'No device selected. Connect Bluetooth to retry.' : error.message, true);
      console.error('Bluetooth connection failed:', error);
      window.dispatchEvent(new CustomEvent('bleConnectionFailed', { detail: error }));
      return false;
    }
  });
};

window.bleAutoReconnect = async () => {
  if (window.bleConnecting) return window.bleConnecting;
  if (!window.bleDevice && (!('bluetooth' in navigator) || typeof navigator.bluetooth.getDevices !== 'function')) {
    return false;
  }

  if (isConnected()) {
    applyUIState(true);
    return true;
  }

  // Connecting writes the active preset. A matching display name is insufficient.
  const rememberedId = loadRememberedDeviceId();
  if (!rememberedId) return false;
  return withConnectionLock(async () => {
    try {
      const authorizedDevices = window.bleDevice ? [window.bleDevice] : await withTimeout(navigator.bluetooth.getDevices(), 'Device lookup timed out');
      if (loadRememberedDeviceId() !== rememberedId) return false;
      const device = authorizedDevices.find(candidate => candidate.id === rememberedId);
      if (!device) {
        setApplyStatus('The last strip is unavailable. Use Connect Bluetooth to choose a device.', true);
        return false;
      }
      return await connectToDevice(device);
    } catch (error) {
      if (loadRememberedDeviceId() === rememberedId) setApplyStatus(error.message, true);
      return false;
    }
  });
};

window.randomizeColors = () => {
  COLOR_FIELDS.forEach((field) => {
    const element = document.getElementById(field);
    const nextColor = window.getRandomColor();

    (selectedNode() || window.myData)[field] = nextColor;
    if (element) {
      element.value = hexIntToColor(nextColor);
    }
  });

  if (pendingNode()) return;
  window.myData.updated = true;
  persistSettings({live:true});
  updateUnsavedState();
  updateNodeSummaries();

  if (isConnected()) {
    window.bleWrite({live:true});
  }
};

// UI selection is deliberately separate from the serialized scene.
function selectedNode() {
  return pendingNode() || window.myData?.scene?.layers.find(l => l.id === selectedNodeId) || null;
}
function sceneEdited(structural = true) {
  const live = !structural;
  persistSettings({live});
  if (structural) renderSceneEditor();
  else { updateNodeSummaries(); updateUnsavedState(); }
  if (isConnected()) window.bleWrite({live});
}
function updateNodeSummaries() {
  for (const layer of window.myData.scene?.layers || []) {
    const button = document.querySelector?.('[data-layer-id="' + layer.id + '"] .node-select');
    if (!button) continue;
    button.replaceChildren();
    const swatches = document.createElement('span'); swatches.className = 'swatches'; swatches.setAttribute('aria-hidden','true');
    for (const field of effectDefinition(layer.mode).settings.filter(f => COLOR_FIELDS.includes(f))) {
      const dot = document.createElement('span'); dot.className='swatch'; dot.style.backgroundColor=hexIntToColor(layer[field]); swatches.append(dot);
    }
    const text = document.createElement('span'); text.textContent=profileModeLabel(layer.mode);
    const detail = document.createElement('small');
    detail.textContent = '#' + layer.id + ' · ' + layer.role + (layer.role==='modifier' ? ' → #' + layer.parent + ' ' + profileModeLabel(window.myData.scene.layers.find(l=>l.id===layer.parent)?.mode) : '');
    button.append(swatches,text,detail);
  }
}
function renderInspector() {
  const node = selectedNode(), data = node || window.myData, mode = node?.mode || data.lightMode;
  const select = document.getElementById('animationMode');
  const options = node ? EFFECT_REGISTRY.filter(e=>e.roles.includes(node.role)) : EFFECT_REGISTRY;
  profileModeLabel(mode);
  select.replaceChildren();
  for (const e of options) { const o=document.createElement('option'); o.value=e.name; o.textContent=profileModeLabel(e.name); select.append(o); }
  select.value=mode;
  select.parentElement.hidden=Boolean(window.myData.scene);
  for (const field of MODE_TUNABLE_FIELDS) {
    const input=document.getElementById(field);
    if(input) input.value=COLOR_FIELDS.includes(field)?hexIntToColor(data[field]):data[field];
  }
  applyModeSettings(mode,false);
  document.getElementById('inspectorTitle').textContent=node ? profileModeLabel(mode) : 'Effect inspector';
  document.getElementById('inspectorContext').textContent=node ? (pendingNode() ? 'New layer · not added' : 'Editing #' + node.id) + ' · ' + node.role + (node.role==='modifier' ? ' attached to #' + node.parent : ' layer') : '';
  const help=document.getElementById('inspectorHelp');
  if(help) {
    document.getElementById('inspectorHelpButton').hidden=!node && mode!=='sunrise';
    help.textContent=(mode==='sunrise'?'Duration: 0 is full sun; 1–60 is sunrise minutes; 61–120 is sunset minutes plus 60. ':'')+(node ? node.role==='modifier' ?
      (mode==='shift'?'Rotates the live parent.':'Filters the live parent: white passes, black suppresses. Washing Machine also rotates the parent.') :
      (effectDefinition(mode).coverage==='sparse'?'Unoccupied pixels are transparent. Trails reveal lower layers.':'Full-field effect: black is opaque. Use layer opacity or additive blend to reveal lower layers.') : '');
    help.hidden=true;document.getElementById('inspectorHelpButton').setAttribute('aria-expanded','false');
  }
  const controls=document.getElementById('nodeControls'); controls.replaceChildren(); controls.hidden=!node;
  if(!node) return;
  const control=(field,label,options)=>{
    const wrap=document.createElement('label'); wrap.textContent=label;
    const input=document.createElement(options?'select':'input'); input.dataset.field=field; input.setAttribute('aria-label',label);
    if(options) for(const [value,text] of options){const o=document.createElement('option');o.value=value;o.textContent=text;input.append(o);}
    else {input.type='number';input.min=0;input.max=100;input.step=1;}
    input.value=node[field];
    const update = value => {
      node[field]=value;
      if(!pendingNode())sceneEdited(false);
    };
    if (options) input.addEventListener('change', () => update(input.value));
    else bindNumberInput(input, () => node[field], update);
    wrap.append(input);controls.append(wrap);
  };

  control('gain','Node gain (%)'); control('opacity',node.role==='modifier'?'Modifier amount (%)':'Layer opacity (%)');
  if(node.role!=='modifier') control('blend','Layer blend',[['over','Alpha over'],['add','Add (saturating)']]);
}
function renderSceneEditor() {
  const container=document.getElementById('sceneLayers'); if(!container)return;
  const scene=window.myData.scene;
  document.getElementById('controlKind').value=scene?'scene':'single';
  document.getElementById('singleEffectCard').hidden=false;
  document.getElementById('sceneEditor').hidden=!scene;
  document.getElementById('activeKind').textContent=scene?'Layered scene':'Single effect';
  renderConnectionDetails();
  const transition=window.myData.transition || {type:'crossfade',durationMs:2500};
  document.getElementById('transitionType').value=transition.type;
  document.getElementById('transitionSeconds').value=transition.durationMs/1000;
  document.getElementById('transitionSeconds').disabled=transition.type==='instant';
  document.getElementById('sceneBrightness').value=window.myData.brightness;
  document.getElementById('nodeLimit').textContent=(scene?.layers.length || 0)+' / '+SCENE_NODE_LIMIT;
  const ui=layerUI();
  if(layerUIProfile!==window.activeProfileId) { selectedNodeId=ui.id; layerUIProfile=window.activeProfileId; }
  if(scene && !scene.layers.some(l=>l.id===selectedNodeId)) selectedNodeId=scene.layers[0].id;
  ui.id=selectedNodeId;
  const node=selectedNode();
  const roleSelect=document.getElementById('newLayerRole');
  roleSelect.value=node?.role || 'overlay';
  // Existing roles are graph identities. Choose New layer to choose a different role.
  roleSelect.disabled=Boolean(scene && !ui.creating);
  document.getElementById('newLayer').textContent=ui.draft && !ui.creating ? 'Resume new layer' : 'New layer';
  document.getElementById('newLayer').disabled=Boolean(scene && scene.layers.length>=SCENE_NODE_LIMIT);
  document.getElementById('layerEditState').textContent=ui.creating ? 'New layer · edit below, then Add layer' : 'Editing #'+selectedNodeId+' · changes apply live';
  const add=document.getElementById('addLayer');add.hidden=!ui.creating;
  add.disabled=!scene || scene.layers.length>=SCENE_NODE_LIMIT;
  const role=node?.role || 'overlay';
  const modes=document.getElementById('newLayerMode');modes.replaceChildren();
  for(const e of EFFECT_REGISTRY.filter(e=>e.roles.includes(role))) {const o=document.createElement('option');o.value=e.name;o.textContent=profileModeLabel(e.name);modes.append(o);}
  if(node) modes.value=node.mode;
  const targets=document.getElementById('newLayerTarget');targets.replaceChildren();targets.parentElement.hidden=role!=='modifier';
  for(const l of scene?.layers || [])if(l.role!=='modifier'){const o=document.createElement('option');o.value=l.id;o.textContent='#'+l.id+' '+profileModeLabel(l.mode);targets.append(o);}
  targets.value=node?.role==='modifier'?node.parent:selectedNodeId;
  container.replaceChildren();
  // Parents retain graph order. Attached modifiers retain their relative graph order.
  const ordered=(scene?.layers || []).filter(l=>l.role!=='modifier').flatMap(parent=>[parent,...scene.layers.filter(l=>l.role==='modifier'&&l.parent===parent.id)]);
  for(const layer of ordered) {
    const row=document.createElement('div'); row.className='scene-layer'+(layer.role==='modifier'?' modifier':'')+(!ui.creating&&layer.id===selectedNodeId?' selected':''); row.dataset.layerId=layer.id;
    const select=document.createElement('button');select.className='node-select';select.setAttribute('aria-pressed',String(!ui.creating&&layer.id===selectedNodeId));
    select.addEventListener('click',()=>{
      selectedNodeId=layer.id;ui.id=layer.id;ui.creating=false;
      renderSceneEditor(); // Selection never persists or writes.
      document.querySelector('[data-layer-id="'+layer.id+'"] .node-select')?.focus();
    });
    const actions=document.createElement('div');actions.className='node-actions';
    const peers=scene.layers.filter(l=>layer.role==='modifier'?l.role==='modifier'&&l.parent===layer.parent:l.role!=='modifier');
    const pos=peers.indexOf(layer);
    const action=(text,label,fn,disabled)=>{
      const button=document.createElement('button');button.textContent=text;button.setAttribute('aria-label',label+' #'+layer.id);button.disabled=disabled;
      button.addEventListener('click',()=>{fn();sceneEdited();document.querySelector('[data-layer-id="'+selectedNodeId+'"] .node-select')?.focus();});actions.append(button);
    };
    const move=offset=>{const a=scene.layers.indexOf(layer),b=scene.layers.indexOf(peers[pos+offset]);[scene.layers[a],scene.layers[b]]=[scene.layers[b],scene.layers[a]];};
    action('↑','Move up',()=>move(-1),pos===0 || (layer.role!=='modifier' && pos===1 && layer.role!=='base'));
    action('↓','Move down',()=>move(1),pos===peers.length-1 || (layer.role!=='modifier'&&pos===0&&peers[1]?.role!=='base'));
    action('×','Remove',()=>{
      const index=ordered.indexOf(layer),removed=new Set(scene.layers.filter(l=>l.id===layer.id||l.parent===layer.id).map(l=>l.id));
      scene.layers=scene.layers.filter(l=>!removed.has(l.id));
      if(removed.has(selectedNodeId))selectedNodeId=ordered.slice(0,index).reverse().find(l=>!removed.has(l.id))?.id || scene.layers[0].id;
    },scene.layers[0].id===layer.id);
    row.append(select,actions);container.append(row);
  }
  updateNodeSummaries();renderInspector();
}
function copyPresetToScene(profile) {
  const feedback=document.getElementById('sceneImportStatus');
  try {
    const role=document.getElementById('newLayerRole').value;
    window.myData.scene=importPresetLayer(profile,role,role==='modifier'?Number(document.getElementById('newLayerTarget').value):0);
    layerUI().creating=false;
    selectedNodeId=window.myData.scene.layers.at(-1).id;
    feedback.textContent='Copied '+profile.name+' as '+role+'. Original preset unchanged; scene hardware and budget retained.';
    sceneEdited();
  }catch(error){feedback.textContent=error.message;}
}
function bindSceneControls() {
  const kind=document.getElementById('controlKind');if(!kind || kind.dataset.lightsBound)return;kind.dataset.lightsBound='true';
  kind.addEventListener('change',()=>{
    if(kind.value==='single') { if(window.myData.scene)sceneDrafts.set(window.activeProfileId,migrateScene(window.myData.scene));window.myData.scene=null; }
    else window.myData.scene=migrateScene(sceneDrafts.get(window.activeProfileId)||newScene());
    sceneEdited();
  });
  document.getElementById('newLayer').addEventListener('click',()=>{
    const scene=window.myData.scene;if(!scene || scene.layers.length>=SCENE_NODE_LIMIT)return;
    const ui=layerUI();ui.draft ||= layerDefaults('meteor','overlay',0);ui.creating=true;
    renderSceneEditor();
  });
  document.getElementById('newLayerRole').addEventListener('change',event=>{
    const draft=pendingNode(),role=event.target.value;
    if(!draft || !['base','overlay','modifier'].includes(role))return;
    const mode=effectDefinition(draft.mode)?.roles.includes(role)?draft.mode:EFFECT_REGISTRY.find(e=>e.roles.includes(role)).name;
    const selected=window.myData.scene.layers.find(l=>l.id===selectedNodeId);
    Object.assign(draft,{role,blend:role==='modifier'?'over':draft.blend,parent:role==='modifier'?(selected?.parent || selected?.id || window.myData.scene.layers[0].id):0});
    updateData('animationMode',mode);renderProfileCards();
  });
  document.getElementById('newLayerMode').addEventListener('change',event=>updateData('animationMode',event.target.value));
  document.getElementById('newLayerTarget').addEventListener('change',event=>{
    const node=selectedNode(),parent=Number(event.target.value);
    if(node?.role!=='modifier' || !window.myData.scene.layers.some(l=>l.id===parent&&l.role!=='modifier'))return;
    node.parent=parent;if(pendingNode())renderSceneEditor();else sceneEdited();renderProfileCards();
  });
  document.getElementById('addLayer').addEventListener('click',()=>{
    const scene=window.myData.scene,draft=pendingNode();if(!scene||!draft)return;
    try {
      const {id,seed}=nextLayerIdentity(scene);
      const candidate={...scene,layers:[...scene.layers,{...draft,id,seed}]};sceneTuple(candidate);
      scene.layers=candidate.layers;layerUI().creating=false;layerUI().draft=null;
      selectedNodeId=id;document.getElementById('sceneImportStatus').textContent='Layer added.';sceneEdited();
    } catch(error) {document.getElementById('sceneImportStatus').textContent=error.message;}
  });
  const type=document.getElementById('transitionType');
  const seconds=document.getElementById('transitionSeconds');
  const duration=()=> (window.myData.transition?.durationMs ?? 2500)/1000;
  const transition=value=>{
    window.myData.transition={type:type.value,durationMs:Math.round(value*1000)};
    seconds.disabled=type.value==='instant';
    sceneEdited(false);
  };
  type.addEventListener('change',()=>transition(duration()));
  bindNumberInput(seconds,duration,transition,'change',true);
  bindNumberInput(document.getElementById('sceneBrightness'),()=>window.myData.brightness,value=>{
    window.myData.brightness=value;
    sceneEdited(false);
  });
}
function bindControllerShell() {
  const dialog=document.getElementById('settingsDialog');if(!dialog||dialog.dataset.bound)return;dialog.dataset.bound='true';
  document.getElementById('bleRetry')?.addEventListener('click', () => window.bleWrite());
  const disconnect = document.getElementById('bleDisconnect');
  disconnect?.addEventListener('click', async () => {
    if (disconnect.disabled) return;
    disconnect.disabled = true;
    const epoch = connectionEpoch;
    try {
      const restore = window.lightsStopOutput?.();
      if (restore) await restore;
      if (epoch === connectionEpoch) window.bleDisconnect();
    } finally {
      disconnect.disabled = false;
    }
  });
  document.getElementById('settingsOpen').addEventListener('click',()=>{
    renderConnectionDetails();
    dialog.showModal();
  });
  document.getElementById('stripCount')?.addEventListener('click', () => {
    document.getElementById('settingsOpen').click();
    const count = document.getElementById('ledCount');
    count.focus();
    count.select();
  });
  document.getElementById('settingsClose').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const items=[...dialog.querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled)')].filter(el=>el.getClientRects().length);
    if(event.shiftKey&&document.activeElement===items[0]){event.preventDefault();items.at(-1).focus();}
    else if(!event.shiftKey&&document.activeElement===items.at(-1)){event.preventDefault();items[0].focus();}
  });
  dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))dialog.close();});
  const sidebar=document.getElementById('presetSidebar'),toggle=document.getElementById('sidebarToggle');
  const closeSidebar=()=>{sidebar.classList.remove('open');toggle.setAttribute('aria-expanded','false');document.querySelector('main').inert=false;toggle.focus();};
  toggle.addEventListener('click',()=>{sidebar.classList.add('open');toggle.setAttribute('aria-expanded','true');document.querySelector('main').inert=true;document.getElementById('sidebarClose').focus();});
  document.getElementById('sidebarClose').addEventListener('click',closeSidebar);
  const dismissHelp=()=>{document.querySelectorAll('.help').forEach(b=>{b.setAttribute('aria-expanded','false');b.removeAttribute('aria-describedby');document.getElementById(b.getAttribute('aria-controls')).hidden=true;});};
  for(const button of document.querySelectorAll('.help')) {
    const tip=document.getElementById(button.getAttribute('aria-controls'));
    const show=()=>{dismissHelp();tip.hidden=false;button.setAttribute('aria-expanded','true');button.setAttribute('aria-describedby',tip.id);};
    button.addEventListener('mouseenter',show);button.addEventListener('focus',show);
    button.addEventListener('mouseleave',()=>{if(document.activeElement!==button){tip.hidden=true;button.setAttribute('aria-expanded','false');}});
    button.addEventListener('blur',()=>{tip.hidden=true;button.setAttribute('aria-expanded','false');});
    button.addEventListener('click',show);
  }
  document.addEventListener('click',e=>{if(!e.target.closest('.help')&&!e.target.closest('.help-text'))dismissHelp();if(sidebar.classList.contains('open')&&!sidebar.contains(e.target)&&e.target!==toggle)closeSidebar();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){dismissHelp();if(sidebar.classList.contains('open'))closeSidebar();}
    if(e.key==='Tab'&&sidebar.classList.contains('open')){
      const items=[...sidebar.querySelectorAll('button:not(:disabled),select,input,[tabindex="0"]')].filter(el=>el.getClientRects().length);
      if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}
      else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}
    }
  });
  window.matchMedia('(max-width:700px)').addEventListener('change',()=>{if(sidebar.classList.contains('open'))closeSidebar();});
}

window.initLightsController = () => {
  window.myData = mergeStoredSettings();
  initializeProfiles();
  bindControls();
  bindProfileControls();
  bindSceneControls();
  bindControllerShell();
  applyDataToUI();
  renderProfileCards();
  applyUIState(isConnected());

  // Try reconnecting silently if the browser already has permission for the ESP32.
  window.bleAutoReconnect();
};

if (!window.__lightsDisableAutoBind) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.initLightsController();
    }, { once: true });
  } else {
    window.initLightsController();
  }
}
