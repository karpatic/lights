// Author: Codex app agent — 2026-09-22. Actual browser client, mocked DOM/GATT/timers.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const dir='.test-output';fs.mkdirSync(dir,{recursive:true});
const storage=new Map(),events=[],writes=[],timers=new Map();let timerId=0;
const labels=new Map(),elements=new Map();
const ctx={TextEncoder,TextDecoder,performance,console:{log(){},warn(){},error(){}},
 setTimeout:(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId},clearTimeout:id=>timers.delete(id),
 window:{__lightsDisableAutoBind:true,dispatchEvent:e=>events.push(e)},
 document:{getElementById:id=>elements.get(id)||null,querySelector:q=>labels.get(q)||null},
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},navigator:{},
 CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail}}};
vm.createContext(ctx);vm.runInContext(require('./controller-source.cjs'),ctx);
const run=s=>vm.runInContext(s,ctx),win=ctx.window;
const drain=async()=>{for(let i=0;i<50;i++)await Promise.resolve()};
async function nextTimer(){await drain();assert(timers.size,'expected bounded timer');const [id,t]=[...timers].sort((a,b)=>a[1].ms-b[1].ms)[0];timers.delete(id);t.fn();await drain();}
const modes=[...fs.readFileSync('bt.html','utf8').match(/<select[^>]+id="animationMode"[^>]*>([\s\S]*?)<\/select>/)[1].matchAll(/<option value="([a-z]+)"/g)].map(x=>x[1]);
const fw=[...fs.readFileSync('src/lighting_modes.cpp','utf8').matchAll(/!strcmp\(effect,"([a-z]+)"\)/g)].map(x=>x[1]);
assert.deepEqual([...modes].sort(),[...fw].sort());assert.equal(modes.length,31);
const defaults=run('DEFAULT_VALUES');
assert.equal(defaults.ledCount,300);assert.equal(defaults.maxCurrent,3000);
assert.equal(run('mergeStoredSettings().maxCurrent'),3000);
for(const key of run('STORAGE_KEYS')) {
 storage.clear();storage.set(key,JSON.stringify({maxCurrent:0}));
 assert.equal(run('mergeStoredSettings().maxCurrent'),0);
 assert.equal(run('buildEsp32Payload(mergeStoredSettings()).maxCurrent'),0);
}
storage.clear();
assert.equal(run('buildProfileData({maxCurrent:0}).maxCurrent'),0);
assert.equal(run('buildEsp32Payload({}).maxCurrent'),3000);

fs.writeFileSync(dir+'/controls.json',JSON.stringify(run('MODE_SETTINGS_CONFIG')));
const payloads=modes.map(m=>run(`buildEsp32Payload({...DEFAULT_VALUES,...MODE_SETTINGS_CONFIG['${m}'].defaults,lightMode:'${m}'})`));
fs.writeFileSync(dir+'/payloads.jsonl',payloads.map(JSON.stringify).join('\n')+'\n');
// Execute the recorded published baseline builder, not a reconstructed legacy payload.
const publishedRef='4d1cee07921f678f6fd2708140c534c639a6d800';
const publishedSource=process.env.LIGHTS_PUBLISHED_CLIENT ? fs.readFileSync(process.env.LIGHTS_PUBLISHED_CLIENT,'utf8') : require('child_process').execFileSync('git',['show',publishedRef+':lights.js'],{encoding:'utf8'});
assert.equal(require('crypto').createHash('sha256').update(publishedSource).digest('hex'),'616de89cf761960c99fc9e07e8da93e1cad7e4e6a70f50334e60888da89484e9','published baseline source must match recorded revision');
const published={...ctx,window:{__lightsDisableAutoBind:true,dispatchEvent(){}}};
vm.createContext(published);vm.runInContext(publishedSource,published);
const legacyPayloads=modes.map(m=>vm.runInContext(`buildEsp32Payload({...DEFAULT_VALUES,...MODE_SETTINGS_CONFIG['${m}'].defaults,lightMode:'${m}'})`,published));
fs.writeFileSync(dir+'/payloads-published.jsonl',legacyPayloads.map(JSON.stringify).join('\n')+'\n');
assert.equal(run('normalizeSettings({ledCount:12,pixelCount:300}).pixelCount'),12);
assert.equal(run('normalizeSettings({lightMode:"unknown"}).lightMode'),'static');
assert.equal(run('normalizeSettings({lightMode:"sunrise",speed:120}).speed'),120);
assert.equal(run('normalizeSettings({lightMode:"static",speed:120}).speed'),100);
for(const field of ['speed','intensity','count']) {
 const group={style:{}};
 elements.set(field,{max:100,closest:()=>group,style:{}});
 labels.set(`label[for="${field}"]`,{textContent:''});
}
win.myData={...defaults};run('applyModeSettings("percent",false)');
assert.equal(elements.get('count').closest().style.display,'none');
assert.equal(elements.get('intensity').closest().style.display,'');
assert.equal(labels.get('label[for="intensity"]').textContent,'Percentage filled');
run('applyModeSettings("sunrise",false)');assert.equal(elements.get('speed').max,'120');
let disconnected,notify;
const characteristic={readValue:async()=>new TextEncoder().encode('Ready'),startNotifications:async()=>{},addEventListener:(e,fn)=>notify=fn,
 writeValueWithResponse:async b=>writes.push(JSON.parse(new TextDecoder().decode(b)))};
const device={id:'test',name:'Music Strip',addEventListener:(e,fn)=>disconnected=fn,
 gatt:{connected:true,connect:async()=>{device.gatt.connected=true;return device.gatt},
 getPrimaryService:async()=>({getCharacteristic:async uuid=>{if(uuid!==run('CHARACTERISTIC_UUID'))throw Object.assign(Error('absent'),{name:'NotFoundError'});return characteristic;}})}};
characteristic.service={device};ctx.device=device;
const send=message=>notify({target:{value:new TextEncoder().encode(message)}});
(async()=>{
 assert(await run('connectToDevice(device)'));
 assert(win.bleApplyStatus.message.includes('legacy'));assert(!writes[0].id);assert.equal(writes[0].pixelPin,15);
 let release;
 characteristic.writeValueWithResponse=b=>{writes.push(JSON.parse(new TextDecoder().decode(b)));return new Promise(r=>release=r)};
 const first=win.bleWrite();win.myData.brightness=42;const second=win.bleWrite();win.bleWrite();
 characteristic.writeValueWithResponse=async b=>writes.push(JSON.parse(new TextDecoder().decode(b)));
 release();assert(await first);assert(await second);assert.equal(writes.at(-1).brightness,42);assert.equal(writes.length,3);
 characteristic.writeValueWithResponse=async()=>{throw Error('simulated initial failure')};
 events.length=0;await assert.rejects(run('connectToDevice(device)'));
 assert(!run('isConnected()'));assert(!events.some(e=>e.type==='bleConnected'));assert(win.bleApplyStatus.failed);
 characteristic.readValue=async()=>new TextEncoder().encode(JSON.stringify({protocol:2,pixelPin:18,currentCeiling:0,state:{brightness:9}}));
 const appliedWrite=async b=>{const p=JSON.parse(new TextDecoder().decode(b));writes.push(p);send('A:'+p.id)};
 characteristic.writeValueWithResponse=appliedWrite;
 assert(await run('connectToDevice(device)'));assert.equal(win.myData.pixelPin,18);
 assert(win.bleApplyStatus.message.includes('disabled'));assert.equal(win.myData.brightness,42);
 assert(writes.at(-1).id);assert(!('pixelPin' in writes.at(-1)));
 const saved=win.myData,wire=[];
 for(const mode of modes) {
   win.myData=run(`({...DEFAULT_VALUES,...MODE_SETTINGS_CONFIG['${mode}'].defaults,lightMode:'${mode}'})`);
   assert(await win.bleWrite());wire.push(writes.at(-1));
 }
 win.myData=saved;
 fs.writeFileSync(dir+'/payloads-wire.jsonl',wire.map(JSON.stringify).join('\n')+'\n');
 characteristic.writeValueWithResponse=async b=>{const p=JSON.parse(new TextDecoder().decode(b));send('E:'+p.id+':range')};
 assert.equal(await win.bleWrite(),false);assert(win.bleApplyStatus.failed);assert.equal(win.myData.brightness,42);
 characteristic.writeValueWithResponse=async()=>send('E:0:json');
 assert.equal(await win.bleWrite(),false);assert(win.bleApplyStatus.message.includes('json'));
 let pendingId;
 characteristic.writeValueWithResponse=async b=>{pendingId=JSON.parse(new TextDecoder().decode(b)).id;send('A:'+(pendingId-1));send('OK')};
 const stale=win.bleWrite();await drain();assert(win.processing);send('A:'+pendingId);assert(await stale);
 // A successful GATT write can still lose its receipt. Reassert the newest
 // live settings once, then surface failure instead of spinning forever.
 win.bleCapabilities.live=1;
 let fresh=29;
 win.lightsModulate=(payload,frame)=>({...payload,brightness:frame?.brightness ?? fresh});
 for (const failure of ['busy','lost','superseded']) {
   const start=writes.length;
   characteristic.writeValueWithResponse=async b=>{
     const p=JSON.parse(new TextDecoder().decode(b));writes.push(p);
     if(writes.length>start+1) send('A:'+p.id);
     else if(failure!=='lost') send('E:'+p.id+':busy');
   };
   let restored=0;
   const task=win.bleWrite({live:true,music:{brightness:3},restoreHits:()=>restored++});
   fresh--;
   if(failure==='superseded') {
     await drain();
     win.bleWrite({live:true}); // Stop or an edit arrived during backoff.
   }
   await nextTimer();
   assert(await task);
   assert.equal(writes.length,start+2);
   assert.notEqual(writes.at(-1).id,writes.at(-2).id);
   assert.equal(writes.at(-1).brightness,fresh);
   assert.equal(writes.at(-1).ledCount,win.myData.ledCount);
   assert.equal(writes.at(-1).live,1);
   assert.equal(restored,failure==='busy'?1:0,'only replay a rejected attack if no edit superseded it');
 }
 let missedWrites=0;
 characteristic.writeValueWithResponse=async()=>{missedWrites++};
 const missing=win.bleWrite({live:true,music:{brightness:1}});
 await nextTimer();await nextTimer();
 assert.equal(await missing,false);assert.equal(missedWrites,2);
 // A wedged transport is different. Stop cannot start a second write on it.
 let stuck=0;
 characteristic.writeValueWithResponse=()=>{stuck++;return new Promise(()=>{})};
 const hang=win.bleWrite({live:true,music:{brightness:4}});
 win.bleWrite({live:true});
 await nextTimer();await nextTimer();
 assert.equal(stuck,1);assert.equal(await hang,false);assert(!run('isConnected()'));
 assert.match(win.bleApplyStatus.message,/timed out/);
 delete win.lightsModulate;
 characteristic.writeValueWithResponse=appliedWrite;
 assert(await run('connectToDevice(device)'));
 characteristic.writeValueWithResponse=async()=>{};
 const timeout=win.bleWrite();await nextTimer();assert.equal(await timeout,false);assert(win.bleApplyStatus.message.includes('timeout'));
 characteristic.writeValueWithResponse=async()=>{throw Error('transport failure')};
 assert.equal(await win.bleWrite(),false);assert(!win.pendingCommand);assert.equal(timers.size,0);
 characteristic.writeValueWithResponse=async()=>{};
 const interrupted=win.bleWrite();await drain();device.gatt.connected=false;disconnected({target:device});
 assert.equal(await interrupted,false);assert(!run('isConnected()'));
 let attempts=0;device.gatt.connect=async()=>{attempts++;throw Error('radio unavailable')};
 for(let i=0;i<3;i++)await nextTimer();
 assert.equal(attempts,3);assert.equal(timers.size,0);assert(!win.pendingCommand);
 console.log('PASS 31 payloads, canonical settings, control visibility, legacy/new firmware, coalescing, applied/errors, stale IDs, timeout, disconnect and 3-attempt reconnect');
})().catch(error=>{console.error(error);process.exitCode=1});
