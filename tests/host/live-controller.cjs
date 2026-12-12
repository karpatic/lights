// Exercise the browser module's actual input handlers, storage and BLE queue without a radio.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function element() {
  const listeners = {};
  return {
    dataset:{}, children:[], style:{}, parentElement:{}, classList:{ remove(){}, toggle(){} },
    setAttribute(key, value) { this[key] = value; },
    removeAttribute(key) { delete this[key]; },
    addEventListener(event, fn) { listeners[event] = fn; },
    fire(event, value) {
      if (value !== undefined) this.value = String(value);
      return listeners[event]?.({target:this});
    },
    click() { return this.fire('click'); },
    append(...items) { this.children.push(...items); },
    appendChild(child) { this.append(child); },
    replaceChildren(...items) { this.children = items; },
    set innerHTML(_) { this.children = []; },
    get options() { return this.children; },
    closest() { return null; }
  };
}
const controls = {};
for (const [tag, id] of fs.readFileSync('bt.html','utf8').matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)) {
  controls[id] = element();
  for (const [,key,value] of tag.matchAll(/\b(min|max|value)="([^"]*)"/g)) controls[id][key] = value;
}
const storage = new Map(), events = [], writes = [];
const win = {__lightsDisableAutoBind:true,dispatchEvent:event=>events.push(event),matchMedia:element};
const context = vm.createContext({
  TextEncoder, TextDecoder, console, setTimeout, clearTimeout, window:win, navigator:{},
  document:{...element(),getElementById:id=>controls[id],createElement:element,querySelector:()=>null,querySelectorAll:()=>[]},
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
  CustomEvent:class { constructor(type,{detail}={}) { this.type=type;this.detail=detail; } }
});
const run = source => vm.runInContext(source,context);
run(require('./controller-source.cjs'));
const bytes = text => new TextEncoder().encode(text);
const notify = message => win.bleRead({target:{value:bytes(message)}});
const caps = {protocol:2,statusUuid:run('STATUS_UUID'),pixelPin:18,currentCeiling:3000,
  live:1, transitions:['instant','crossfade'],scene:[2,6,512],registry:1};
let reply = 'ack';
function strip(id) {
  const device = {id,name:'Music Strip',addEventListener(){},gatt:{
    connected:false,
    async connect() { this.connected=true;return this; },
    disconnect() { this.connected=false; },
    async getPrimaryService() { return {getCharacteristic:async uuid=>{
      if (uuid===run('CAPABILITIES_UUID')) return {readValue:async()=>bytes(JSON.stringify(caps))};
      if (uuid===run('STATUS_UUID')) return {startNotifications:async()=>{},addEventListener(){}};
      return {service:{device},writeValueWithResponse:async data=>{
        const payload=JSON.parse(new TextDecoder().decode(data));
        writes.push({device:id,...payload});
        if (reply==='ack') notify('A:'+payload.id);
        if (reply==='busy') notify('E:'+payload.id+':busy');
      }};
    }}; }
  }};
  return device;
}

(async()=>{
  const first=strip('remembered'), other=strip('other');
  let devices=[other];
  context.navigator.bluetooth={getDevices:async()=>devices,requestDevice:async()=>first};
  const rememberedKey=run('LAST_DEVICE_ID_KEY');
  storage.set('ledControllerSettings',JSON.stringify({maxCurrent:0}));
  win.initLightsController();
  await win.bleConnecting;
  assert.equal(writes.length,0,'a name match alone never receives a startup command');
  storage.set(rememberedKey,first.id);
  assert.equal(await win.bleAutoReconnect(),false);
  assert.equal(writes.length,0,'no fallback strip when the remembered one is missing');
  assert.equal(storage.get(rememberedKey),first.id);
  devices=[other,first];
  assert(await win.bleAutoReconnect());
  assert.equal(writes[0].device,first.id);
  assert.equal(writes[0].live,undefined);
  assert.equal(writes[0].maxCurrent,0);
  assert.equal(win.lightsPreviewPayload().pixelPin,undefined);
  assert.equal(controls.unsavedState.textContent,'Saved','the device pin cannot dirty an unchanged preset');
  assert.match(controls.deviceDetails.textContent,/remembered/);

  for (const invalid of ['', '-1', '50001','3.5','1e3']) {
    controls.maxCurrent.fire('input',invalid);
    assert.equal(win.myData.maxCurrent,0);
    assert.equal(writes.length,1);
    controls.maxCurrent.fire('blur');
    assert.equal(Number(controls.maxCurrent.value),0);
  }
  controls.saveProfileBtn.click();
  assert.equal(JSON.parse(storage.get('ledControllerProfiles')).profiles[0].data.maxCurrent,0);
  controls.sceneBrightness.fire('input','');
  controls.ledCount.fire('input','0');
  controls.transitionSeconds.fire('change','');
  assert.equal(writes.length,1,'incomplete fields never trigger default commands');
  assert.equal(win.myData.brightness,20);
  assert.equal(win.myData.ledCount,300);
  controls.transitionSeconds.fire('change','1.4');
  await win.bleWriteTask;
  assert.deepEqual(writes.at(-1).transition,[1,1400]);

  reply='hold';
  controls.maxCurrent.fire('input','2400');
  assert.equal(writes.at(-1).live,1);
  const pending=writes.at(-1).id;
  controls.maxCurrent.fire('input','0');
  reply='ack';
  notify('E:'+pending+':busy');
  assert(await win.bleWriteTask);
  assert.equal(writes.at(-1).maxCurrent,0,'latest black command survives a rejected previous command');
  assert.equal(writes.at(-1).live,1);
  assert.equal(win.bleApplyStatus.failed,false);
  reply='busy';
  assert.equal(await win.bleWrite(),false);
  assert.equal(controls.bleRetry.hidden,false);
  reply='ack';
  assert(await controls.bleRetry.click());
  assert.equal(controls.bleRetry.hidden,true);
  assert.equal(writes.at(-1).device,first.id);

  reply='hold';
  const task=win.bleWrite({live:true});
  win.bleWrite();
  win.bleWrite({live:true});
  reply='ack';
  notify('A:'+writes.at(-1).id);
  assert(await task);
  assert.equal(writes.at(-1).live,undefined,'an audio tick cannot cancel a queued preset transition');

  delete win.bleCapabilities.scene;
  delete win.bleCapabilities.live;
  const beforeMusic=JSON.stringify([...storage]);
  win.lightsModulate=payload=>({...payload,brightness:7});
  assert(await win.bleWrite({live:true}));
  assert.equal(writes.at(-1).live,undefined,'old firmware never sees unknown fields');
  assert.deepEqual(writes.at(-1).transition,[0,0],'older firmware applies live edits immediately');
  assert(await win.bleWrite());
  assert.deepEqual(writes.at(-1).transition,[1,1400],'the next preset still uses its configured transition');
  assert.equal(writes.at(-1).brightness,7);
  assert.equal(win.lightsPreviewPayload().brightness,20,'modulation never mutates the editor');
  assert.equal(JSON.stringify([...storage]),beforeMusic);
  delete win.lightsModulate;
  win.bleCapabilities={...caps};

  controls.controlKind.fire('change','scene');
  await win.bleWriteTask;
  assert.equal(writes.at(-1).live,undefined);
  const originalProfile=win.activeProfileId;
  controls.newLayer.click();
  const beforeDraft=writes.length;
  controls.profileCards.children.at(-1).click();
  assert.notEqual(win.activeProfileId,originalProfile);
  assert.equal(run('pendingNode()'),null);
  assert.match(controls.inspectorContext.textContent,/Editing #1/);
  assert.equal(controls.addLayer.hidden,true);
  assert.equal(writes.length,beforeDraft);
  assert.equal(events.at(-1).type,'lightsSettingsChanged','music routing sees the new profile');
  controls.profileCards.children[0].children[0].children[0].click();
  await win.bleWriteTask;
  assert.equal(run('pendingNode().mode'),'meteor','the original preset still owns its draft');
  controls.addLayer.click();
  await win.bleWriteTask;
  controls.newLayer.click();
  controls.addLayer.click();
  await win.bleWriteTask;
  assert.deepEqual(Array.from(win.myData.scene.layers,layer=>layer.seed),[1,2,3]);
  const oldScene = structuredClone(win.myData.scene);
  oldScene.layers[1].seed=oldScene.layers[2].seed=0;
  context.oldScene=oldScene;
  assert.deepEqual(Array.from(run('migrateScene(oldScene)').layers, layer=>layer.seed),[1,2,3]);
  assert.equal(oldScene.layers[2].seed,0,'migration works on a copy');
  controls.speed.fire('input','23');
  await win.bleWriteTask;
  assert.equal(writes.at(-1).live,1);
  assert.equal(events.filter(e=>e.type==='lightsSettingsChanged').at(-1).detail.live,true);

  reply='hold';
  const interrupted=win.bleWrite();
  controls.bleDisconnect.click();
  assert.equal(await interrupted,false);
  assert.equal(first.gatt.connected,false);
  assert.equal(win.bleCapabilities,null);
  assert.equal(storage.has(rememberedKey),false);
  assert.equal(await win.bleAutoReconnect(),false);
  assert.match(controls.sceneCapability.textContent,/Offline/);
  assert.match(controls.bleApplyStatus.textContent,/Disconnected/);
  assert.equal(controls.bleRetry.hidden,true);
  assert.equal(controls.bleDisconnect.hidden,true);

  // A handoff to the DJ must stay disconnected even if the final restore
  // is rejected or the radio drops while the controller awaits its receipt.
  win.lightsStopOutput=()=>win.bleWrite({live:true});
  for (const failure of ['busy','drop','storage blocked']) {
    reply='ack';
    assert(await win.ble());
    if (failure==='storage blocked') {
      Object.defineProperty(context,'localStorage',{get(){throw Error('storage blocked');}});
    }
    reply=failure==='busy' ? 'busy' : 'hold';
    const closing=controls.bleDisconnect.click();
    assert(controls.bleDisconnect.disabled);
    if (reply==='hold') {
      first.gatt.connected=false;
      run('handleDisconnect({target:window.bleDevice})');
    }
    await closing;
    assert.equal(win.bleDevice,null);
    assert.equal(run('reconnectTimer'),null);
    assert.equal(await win.bleAutoReconnect(),false);
    assert.match(controls.bleApplyStatus.textContent,/unconfirmed/);
    assert(win.bleApplyStatus.failed);
  }
  assert(writes.every(p=>p.device===first.id));
  console.log('PASS live edits, valid limits, capabilities, retry, queue recovery, exact-device reconnect, preset drafts, seeds and disconnect');
})().catch(error=>{console.error(error);process.exitCode=1;});
