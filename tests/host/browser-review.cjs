// Author: Codex app agent — 2026-09-22. Actual client; independent-review negotiation triggers.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
async function check(kind) {
 const writes=[],events=[],subscriptions=[];let notify,readCount=0;
 const separate=['separate','new-read-failure','status-failure','new-read-timeout','new-error'].includes(kind);
 const legacy=['Ready','OK','legacy-error','legacy-late-error'].includes(kind);
 const oldProtocol=kind==='old-protocol';
 const succeeds=['Ready','OK','legacy-late-error','old-protocol','separate'].includes(kind);
 const ctx={TextEncoder,TextDecoder,console,setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,30)),clearTimeout,
   window:{__lightsDisableAutoBind:true,dispatchEvent:e=>events.push(e)},
   document:{getElementById:()=>null,querySelector:()=>null},navigator:{},
   localStorage:{getItem:()=>null,setItem(){}},CustomEvent:class{constructor(type){this.type=type}}};
 const encode=text=>new TextEncoder().encode(text);
 const send=text=>notify({target:{value:encode(text)}});
 const command={startNotifications:async()=>{subscriptions.push('command')},addEventListener:(e,fn)=>notify=fn,
   readValue:async()=>{
     readCount++;
     if(kind==='transport')throw Error('radio read failed');
     if(kind==='timeout')return new Promise(()=>{});
     return encode(legacy?'Ready':oldProtocol?JSON.stringify({protocol:2,pixelPin:18,currentCeiling:0}):kind);
   },
   writeValueWithResponse:async bytes=>{
     const payload=JSON.parse(new TextDecoder().decode(bytes));writes.push(payload);
     send(['legacy-error','new-error'].includes(kind)?'E:0:range':legacy?'OK':'A:'+payload.id);
   }};
 if(kind==='OK')command.readValue=async()=>encode('OK');
 if(kind==='no-read')delete command.readValue;
 const status={startNotifications:async()=>{subscriptions.push('status')},addEventListener:(e,fn)=>notify=fn};
 const capabilities={readValue:async()=>{
   if(kind==='new-read-failure')throw Error('radio read failed');
   if(kind==='new-read-timeout')return new Promise(()=>{});
   return encode(JSON.stringify({protocol:2,pixelPin:18,currentCeiling:0,statusUuid:'beb5483e-36e1-4688-b7f5-ea07361b2625'}));
 }};
 const device={id:'review',addEventListener(){},gatt:{connected:true,getPrimaryService:async()=>({getCharacteristic:async uuid=>{
   if(uuid==='beb5483e-36e1-4688-b7f5-ea07361b2623')return command;
   if(kind==='discovery-failure')throw Error('radio discovery failed');
   if(kind==='discovery-timeout')return new Promise(()=>{});
   if(separate && uuid==='beb5483e-36e1-4688-b7f5-ea07361b2624')return capabilities;
   if(separate && kind!=='status-failure' && uuid==='beb5483e-36e1-4688-b7f5-ea07361b2625')return status;
   throw Object.assign(Error('absent'),{name:'NotFoundError'});
 }})}};command.service={device};ctx.device=device;
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('lights.js','utf8'),ctx);
 vm.runInContext('window.myData={...DEFAULT_VALUES}',ctx);
 let failed=false;try{await vm.runInContext('connectToDevice(device)',ctx)}catch(_){failed=true}
 if(succeeds) {
   assert(!failed,kind+' connects');assert(!ctx.window.bleApplyStatus.failed);
   assert(events.some(e=>e.type==='bleConnected'));
   assert.equal(writes.length,1);
   if(legacy) {assert.equal(writes[0].pixelPin,15);assert(!writes[0].id);assert(ctx.window.bleApplyStatus.message.includes('unconfirmed'))}
   else {assert(!('pixelPin' in writes[0]));assert(writes[0].id);assert.equal(ctx.window.myData.pixelPin,18)}
   assert.deepEqual(subscriptions,[separate?'status':'command']);
   if(kind==='legacy-late-error') {send('E:0:range');assert(ctx.window.bleApplyStatus.failed)}
 } else {
   assert(failed,kind+' must fail setup');
   assert(ctx.window.bleApplyStatus.failed);assert(!events.some(e=>e.type==='bleConnected'));
   assert.equal(writes.length,['legacy-error','new-error'].includes(kind)?1:0,kind+' must not write with unnegotiated GPIO15');
 }
 if(separate || kind.startsWith('discovery-'))assert.equal(readCount,0,'no silent fallback to command read');
 console.log('PASS review capability '+kind);
}
(async()=>{for(const kind of process.argv.slice(2).length?process.argv.slice(2):[
 'transport','timeout','no-read','', 'garbage','{"protocol":99}','{"protocol":2}', 'E:0:range',
 'discovery-failure','discovery-timeout','new-read-failure','new-read-timeout','status-failure',
 'Ready','OK','old-protocol','separate','legacy-error','legacy-late-error','new-error'
])await check(kind)})().catch(e=>{console.error(e);process.exitCode=1});
