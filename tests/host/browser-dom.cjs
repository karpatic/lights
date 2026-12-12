// Author: Codex app agent — 2026-09-22. Real Chromium DOM, mocked Web Bluetooth.
// Usage: node tests/host/browser-dom.cjs /path/to/chromium-or-headless-shell
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert');
const binary=process.argv[2];if(!binary)throw Error('Pass a Chromium executable; no browser installation is performed.');
const output=path.resolve('.test-output');fs.mkdirSync(output,{recursive:true});
const test=String.raw`
(async()=>{
 const assert=(value,message)=>{if(!value)throw Error(message)};
 const writes=[];let notify;
 const device={id:'dom-test',name:'Music Strip',addEventListener(){},gatt:{connected:true}};
 const status={startNotifications:async()=>{},addEventListener:(event,fn)=>notify=fn};
 let currentCeiling=3000, sceneSupport=true;
 const capabilities={readValue:async()=>new TextEncoder().encode(JSON.stringify({protocol:2,live:1,pixelPin:15,currentCeiling,state:{maxCurrent:3000},statusUuid:STATUS_UUID,...(sceneSupport?{scene:[2,6,512],registry:1}:{})}))};
 const characteristic={service:{device},startNotifications:async()=>{},addEventListener:(event,fn)=>notify=fn,
  readValue:async()=>new TextEncoder().encode('{"protocol":2}'),
  writeValueWithResponse:async bytes=>{const payload=JSON.parse(new TextDecoder().decode(bytes));writes.push(payload);notify({target:{value:new TextEncoder().encode('A:'+payload.id)}})}};
 device.gatt.getPrimaryService=async()=>({getCharacteristic:async uuid=>uuid===CAPABILITIES_UUID?capabilities:uuid===STATUS_UUID?status:characteristic});
 Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>device,getDevices:async()=>[]},configurable:true});
 localStorage.clear();
 assert(document.getElementById('maxCurrent').value==='3000','HTML default');
 localStorage.setItem('ledControllerSettings',JSON.stringify({maxCurrent:3000}));
 localStorage.setItem('ledControllerProfiles',JSON.stringify({profiles:[{id:'off',name:'Off',data:{maxCurrent:0}}],activeProfileId:'off'}));
 window.initLightsController();await window.bleConnecting;
 assert(await window.ble(),'connect');
 assert(document.getElementById('btDash').style.display==='grid','connected dashboard');
 assert(writes.at(-1).maxCurrent===0,'saved zero survives initial capability connection');
 assert(document.getElementById('bleApplyStatus').textContent.includes('Current Budget is 0 mA'),'zero recovery instruction');
 assert(document.getElementById('bleApplyStatus').textContent.includes(window.myData.ledCount+'-LED'),'zero recovery shows the actual count');
 const budget=document.getElementById('maxCurrent');
 budget.value='3000';budget.dispatchEvent(new Event('input'));await window.bleWriteTask;
 assert(writes.at(-1).maxCurrent===3000 && writes.at(-1).ledCount===300,'usable UI payload');
 assert(JSON.parse(localStorage.getItem('ledControllerSettings')).maxCurrent===3000,'budget persists');
 budget.value='0';budget.dispatchEvent(new Event('input'));await window.bleWriteTask;
 assert(writes.at(-1).maxCurrent===0,'explicit off payload');
 assert(JSON.parse(localStorage.getItem('ledControllerSettings')).maxCurrent===0,'off persists');
 budget.value='3000';budget.dispatchEvent(new Event('input'));await window.bleWriteTask;
 document.getElementById('saveProfileBtn').click();
 window.initLightsController();await window.bleConnecting;
 assert(window.myData.maxCurrent===3000,'Save Current survives startup profile restore');
 assert(await window.bleWrite(),'restored preset write');

 const selector=document.getElementById('animationMode');
 const modes=[...selector.options].map(option=>option.value);
 const master=document.getElementById('sceneBrightness');
 const setMaster=async value=>{master.value=value;master.dispatchEvent(new Event('input'));await window.bleWriteTask;};
 await setMaster(17);
 for(const mode of modes) {
  selector.value=mode;selector.dispatchEvent(new Event('change'));
  await window.bleWriteTask;
  const fields=MODE_SETTINGS_CONFIG[mode].settings;
  for(const field of MODE_TUNABLE_FIELDS) {
   const group=document.getElementById(field).closest('.control-group');
   assert((group.style.display!=='none')===fields.includes(field),mode+' field '+field);
  }
  assert(writes.at(-1).lightMode===mode,'mode payload '+mode);
  assert(writes.at(-1).brightness===17 && master.value==='17','master brightness changed for '+mode);
 }
 await setMaster(0);
 selector.value='plasma';selector.dispatchEvent(new Event('change'));await window.bleWriteTask;
 assert(writes.at(-1).brightness===0 && window.myData.brightness===0,'effect changes preserve blackout');
 await setMaster(20);
 selector.value='percent';selector.dispatchEvent(new Event('change'));await window.bleWriteTask;
 assert(document.querySelector('label[for="intensity"]').textContent==='Percentage filled','percentage label');
 const intensity=document.getElementById('intensity');intensity.value='37';intensity.dispatchEvent(new Event('input'));await window.bleWriteTask;
 assert(writes.at(-1).intensity===37,'live percentage write');
 selector.value='sunrise';selector.dispatchEvent(new Event('change'));await window.bleWriteTask;
 assert(document.getElementById('speed').max==='120','sunset range');
 assert(document.getElementById('pixelPin').disabled,'fixed pin');
 // Actual visible scene controls and handlers, including preset copies.
 const change=async(id,value)=>{const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change'));await window.bleWriteTask;};
 await change('controlKind','scene');
 assert(!document.getElementById('singleEffectCard').hidden,'shared inspector visible in scene');
 assert(!document.getElementById('sceneEditor').hidden,'scene controls visible');
 assert(writes.at(-1).scene[1].length===1,'base command');
 const setLayer=async(index,field,value)=>{const id=window.myData.scene.layers[index].id;document.querySelector('[data-layer-id="'+id+'"] .node-select').click();const e=document.querySelector('#nodeControls [data-field="'+field+'"]')||document.getElementById(field==='mode'?'newLayerMode':field==='parent'?'newLayerTarget':field);assert(e,'visible layer control '+field);e.value=value;e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input'));await window.bleWriteTask;};
 const add=async(role,mode,parent)=>{document.getElementById('newLayer').click();await change('newLayerRole',role);await change('newLayerMode',mode);if(parent)await change('newLayerTarget',parent);document.getElementById('addLayer').click();await window.bleWriteTask;};
 // Every role/family is actually selectable and emits a legal browser payload.
 for(const effect of EFFECT_REGISTRY)for(const role of effect.roles) {
   if(role==='base') {
     await setLayer(0,'mode',effect.name);
     for(const field of MODE_TUNABLE_FIELDS.filter(f=>f!=='brightness'))
       assert((document.getElementById(field).closest('.control-group').style.display!=='none')===effect.settings.includes(field),'layer field '+effect.name+' '+field);
   }
   else {await add(role,effect.name,role==='modifier'?'1':null);assert(window.myData.scene.layers.at(-1).mode===effect.name,'added '+effect.name);
     for(const field of MODE_TUNABLE_FIELDS.filter(f=>f!=='brightness'))
       assert((document.getElementById(field).closest('.control-group').style.display!=='none')===effect.settings.includes(field),'layer field '+effect.name+' '+field);
     document.querySelector('[aria-label="Remove #'+window.myData.scene.layers.at(-1).id+'"]').click();await window.bleWriteTask;}
 }
 await setLayer(0,'mode','pacifica');await add('overlay','meteor');await add('modifier','blink','1');
 assert(window.myData.scene.layers[2].parent===1,'explicit blink target');
 await setLayer(2,'parent','2');assert(window.myData.scene.layers[2].parent===2,'edit target');
 await setLayer(2,'parent','1');await setLayer(1,'speed','13');await setLayer(1,'colorOne','#ff00ff');
 assert(window.myData.scene.layers[1].speed===13,'bound speed');
 await add('overlay','fireworks');await add('base','plasma');await add('modifier','percenttri','2');
 assert(document.getElementById('addLayer').disabled,'six-node bound');assert(writes.at(-1).scene[1].length===6,'maximum scene write');
 await setLayer(5,'colorThree','#123456');assert(window.myData.scene.layers[5].colorThree===0x123456,'third color');
 assert(document.querySelector('[aria-label="Move up #6"]').disabled,'only modifier of this parent cannot reorder');
 document.querySelector('[aria-label="Remove #6"]').click();await window.bleWriteTask;
 document.querySelector('[aria-label="Remove #4"]').click();await window.bleWriteTask;
 await change('transitionSeconds','1.3');assert(writes.at(-1).transition[1]===1300,'seconds to milliseconds');
 await change('transitionType','instant');assert(writes.at(-1).transition[0]===0,'instant');
 assert(document.getElementById('transitionSeconds').disabled,'instant duration disabled');
 document.getElementById('saveProfileBtn').click();window.initLightsController();await window.bleConnecting;
 assert(window.myData.scene.layers[1].speed===13,'saved scene reload');
 document.getElementById('newLayer').click();await change('newLayerRole','overlay');
 window.settingsProfiles.push({id:'plasma',name:'Unsupported overlay',data:{lightMode:'plasma'}});renderSceneEditor();
 const unsupported=[...document.querySelectorAll('.profile-card')].find(c=>c.textContent.includes('Unsupported overlay'));
 assert([...unsupported.querySelectorAll('button')].find(b=>b.textContent==='Use in scene').disabled,'unsupported role disabled');
 const original={id:'meteor-copy',name:'Meteor preset',data:{lightMode:'meteor',colorOne:123,colorTwo:456,colorThree:789,count:7,speed:7,intensity:8,direction:2,brightness:37,maxCurrent:0}};
 window.settingsProfiles.push(original);renderSceneEditor();
 const copyCard=[...document.querySelectorAll('.profile-card')].find(c=>c.textContent.includes('Meteor preset'));
 [...copyCard.querySelectorAll('button')].find(b=>b.textContent==='Use in scene').click();await window.bleWriteTask;
 assert(window.myData.scene.layers.at(-1).speed===7 && window.myData.scene.layers.at(-1).gain===37,'copied preset speed/gain');
 for(const field of ['colorOne','colorTwo','colorThree','count','speed','intensity','direction'])assert(window.myData.scene.layers.at(-1)[field]===original.data[field],'lossless copy '+field);
 assert(window.myData.maxCurrent===3000 && window.myData.ledCount===300 && window.myData.colorOrder==='GRB','scene hardware unchanged by copy');await setLayer(4,'speed','99');assert(original.data.speed===7,'original remains independent');

 // Selection is pure and all inspector edits preserve the scene-wide budget.
 const snapshot=JSON.stringify(window.myData),countBefore=writes.length;
 document.querySelector('[data-layer-id="1"] .node-select').click();
 assert(JSON.stringify(window.myData)===snapshot && writes.length===countBefore,'selection has no mutation/write');
 document.querySelector('[data-layer-id="2"] .node-select').click();
 const speedNode=document.getElementById('speed');speedNode.focus();
 speedNode.value='42';speedNode.dispatchEvent(new Event('input'));await window.bleWriteTask;
 assert(document.activeElement===speedNode && document.getElementById('speed')===speedNode,'live edit retains input focus and identity');
 assert(writes.at(-1).maxCurrent===3000,'copy/edit preserves budget');
 const fullScene=JSON.stringify(window.myData.scene);
 await change('controlKind','single');await change('controlKind','scene');
 assert(JSON.stringify(window.myData.scene)===fullScene,'mode toggle preserves scene');
 assert(document.getElementById('unsavedState').textContent==='Unsaved changes','unsaved visible');
 document.getElementById('saveProfileBtn').click();
 assert(document.getElementById('unsavedState').textContent==='Saved','save clears dirty');
 window.confirm=()=>true;window.prompt=()=> 'Renamed preset';
 const activeCard=()=>document.querySelector('.profile-card.active');
 const action=(card,text)=>[...card.querySelectorAll('button')].find(b=>b.textContent===text).click();
 const presetCount=window.settingsProfiles.length;
 action(activeCard(),'Duplicate');assert(window.settingsProfiles.length===presetCount+1,'duplicate');
 const duplicated=window.activeProfileId;
 action(activeCard(),'Rename');assert(activeProfile().name==='Renamed preset','rename');
 action(activeCard(),'Delete');assert(window.settingsProfiles.length===presetCount && window.activeProfileId!==duplicated,'delete selects neighbor');
 document.querySelector('.create-new').click();assert(window.settingsProfiles.length===presetCount+1,'create');
 // Attached modifiers reorder in their actual graph slots, preserving IDs and parents.
 window.myData.scene=newScene();selectedNodeId=1;sceneEdited();await window.bleWriteTask;
 await add('overlay','meteor');await add('modifier','blink','2');await add('modifier','percenttri','2');
 const firstModifier=window.myData.scene.layers[2].id,lastModifier=window.myData.scene.layers[3].id;
 document.querySelector('[aria-label="Move up #'+lastModifier+'"]').click();await window.bleWriteTask;
 assert(window.myData.scene.layers[2].id===lastModifier && window.myData.scene.layers[3].id===firstModifier,'real modifier order');
 assert(window.myData.scene.layers[2].parent===2,'reorder retains parent');
 document.querySelector('[aria-label="Remove #2"]').click();await window.bleWriteTask;
 assert(window.myData.scene.layers.length===1 && selectedNodeId===1,'parent removal cascades and selects neighbor');

 // Unified chooser: draft navigation is local until explicit Add, with one inspector.
 assert(!window.toggleAnimationMode && ![...document.querySelectorAll('button')].some(b=>/Previous|Next/.test(b.textContent)),'no previous/next controls or binding');
 assert(document.getElementById('animationMode').parentElement.hidden,'no duplicate scene selector');
 const stable=JSON.stringify(window.myData),stored=localStorage.getItem('ledControllerSettings'),sent=writes.length;
 document.getElementById('newLayer').click();
 await change('newLayerRole','modifier');await change('newLayerMode','percenttri');
 const draftColor=document.getElementById('colorThree');draftColor.value='#654321';draftColor.dispatchEvent(new Event('input'));
 document.querySelector('#nodeControls [data-field="gain"]').value='46';
 document.querySelector('#nodeControls [data-field="gain"]').dispatchEvent(new Event('input'));
 assert(document.getElementById('inspectorContext').textContent.includes('not added'),'explicit new state');
 assert(JSON.stringify(window.myData)===stable && writes.length===sent && localStorage.getItem('ledControllerSettings')===stored,'draft chooser and settings do not mutate/send/persist scene');
 const draftSettings=JSON.stringify(pendingNode());
 budget.value='2700';budget.dispatchEvent(new Event('input'));await window.bleWriteTask;
 assert(writes.at(-1).maxCurrent===2700 && JSON.stringify(pendingNode())===draftSettings,'Settings apply while new draft stays local');
 await change('transitionSeconds','2.2');assert(writes.at(-1).transition[1]===2200,'transition applies during new draft');
 budget.value='3000';budget.dispatchEvent(new Event('input'));await window.bleWriteTask;
 const afterGlobalWrites=writes.length;
 document.querySelector('[data-layer-id="1"] .node-select').click();
 assert(document.getElementById('newLayerRole').disabled && document.getElementById('addLayer').hidden,'existing edit state');
 document.getElementById('newLayer').click();
 assert(document.getElementById('newLayerMode').value==='percenttri' && document.getElementById('colorThree').value==='#654321','resume draft after selection');
 // Invalid target is rejected before scene mutation; repair retains configured draft.
 pendingNode().parent=255;document.getElementById('addLayer').click();
 assert(window.myData.scene.layers.length===1 && writes.length===afterGlobalWrites && document.getElementById('sceneImportStatus').textContent.includes('target'),'invalid target rejected');
 await change('newLayerTarget','1');document.getElementById('addLayer').click();await window.bleWriteTask;
 assert(window.myData.scene.layers.length===2 && window.myData.scene.layers[1].gain===46 && window.myData.scene.layers[1].colorThree===0x654321,'explicit add commits draft settings');
 const modifierId=selectedNodeId;
 await change('newLayerMode','blink');assert(window.myData.scene.layers.length===2 && window.myData.scene.layers[1].parent===1 && selectedNodeId===modifierId,'effect edit retains identity and target');
 const draftProfile=window.activeProfileId;
 const other=window.settingsProfiles.find(p=>p.id!==draftProfile);
 document.querySelector('[data-profile-id="'+other.id+'"] .profile-name').click();await window.bleWriteTask;
 document.querySelector('[data-profile-id="'+draftProfile+'"] .profile-name').click();await window.bleWriteTask;
 assert(selectedNodeId===modifierId && window.myData.scene.layers.length===2,'profile return retains dirty scene and selected node');
 await add('base','plasma');await add('overlay','meteor');await add('overlay','fireworks');
 document.getElementById('newLayer').click();await change('newLayerMode','meteor');
 const pendingBefore=JSON.stringify(pendingNode());
 await change('controlKind','single');await change('controlKind','scene');
 assert(JSON.stringify(pendingNode())===pendingBefore,'mode toggle retains new draft');
 document.getElementById('addLayer').click();await window.bleWriteTask;
 assert(window.myData.scene.layers.length===6 && document.getElementById('newLayer').disabled,'new disabled at limit');
 const limitWrites=writes.length;document.getElementById('newLayer').click();document.getElementById('addLayer').click();await window.bleWriteTask;
 assert(window.myData.scene.layers.length===6 && writes.length===limitWrites,'limit cannot insert extra nodes');
 // Native modal and help semantics; actual keyboard events tested by the UI runner.
 document.getElementById('settingsOpen').click();
 assert(document.getElementById('settingsDialog').open,'modal opens');
 assert(document.activeElement.id==='settingsClose','modal initial focus');
 document.getElementById('settingsClose').click();assert(!document.getElementById('settingsDialog').open,'modal closes');
 const help=document.querySelector('[aria-controls="transitionHelp"]');help.focus();
 assert(!document.getElementById('transitionHelp').hidden,'help on focus');
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));assert(document.getElementById('transitionHelp').hidden,'help dismiss');
 help.click();assert(!document.getElementById('transitionHelp').hidden,'help on click');
 document.body.click();assert(document.getElementById('transitionHelp').hidden,'outside dismiss');
 sceneSupport=false;window.bleCapabilities.scene=undefined;renderSceneEditor();const before=writes.length;
 assert(!await window.bleWrite(),'unsupported scene send fails');assert(writes.length===before,'no false scene write');
 assert(document.getElementById('bleApplyStatus').textContent.includes('cannot run layered'),'mismatch message');
 await change('controlKind','single');assert(writes.at(-1).lightMode===window.myData.lightMode,'single mode still works');
 currentCeiling=0;assert(await connectToDevice(device),'zero ceiling connection');
 assert(document.getElementById('bleApplyStatus').textContent.includes('disabled'),'zero ceiling visible');
 document.body.innerHTML='<pre id="wire-result">'+JSON.stringify(writes)+'</pre><pre id="test-result">PASS: 31 actual DOM mode/control bindings, payloads, percentage, Sunrise, fixed pin, saved zero recovery, explicit off, layered scene controls/copies/save/reload/reorder/remove, capability mismatch/applied status, preset CRUD/dirty, selection purity, focus stability, modal/help</pre>';
})().catch(error=>{document.body.innerHTML='<pre id="test-result">FAIL: '+error.message+'</pre>'});
`;
let html=fs.readFileSync('bt.html','utf8').replace(/<script type="module" src="\.\/(?:preview\/strip\.mjs|lights\.js)(?:\?[^"]*)?"><\/script>/g,'');
html=html.replace('<head>','<head><base href="'+new URL('file://'+process.cwd()+'/').href+'">');
html=html.replace('</body>','<script>window.__lightsDisableAutoBind=true;\n'+require('./controller-source.cjs')+'\n'+test+'</script></body>');
const file=path.join(output,'browser-dom.html');fs.writeFileSync(file,html);
const run=cp.spawnSync(binary,['--headless','--no-sandbox','--disable-gpu','--no-proxy-server','--user-data-dir='+path.join(output,'browser-profile'),'--virtual-time-budget=10000','--dump-dom','file://'+file],{encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
fs.writeFileSync(path.join(output,'browser-dom.log'),run.stdout||'');
assert.equal(run.status,0,run.error?.message||run.stderr.slice(-1000));
const match=run.stdout.match(/<pre id="test-result">([^<]+)<\/pre>/);assert(match,run.stderr.slice(-1000));
assert(match[1].startsWith('PASS:'),match[1]);console.log(match[1]);

const wires=run.stdout.match(/<pre id="wire-result">([^<]+)<\/pre>/);assert(wires);fs.writeFileSync(path.join(output,'dom-wire.jsonl'),JSON.parse(wires[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&')).map(x=>JSON.stringify(x)).join('\n')+'\n');
