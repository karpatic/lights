// Actual browser serialization and BLE sender; output is consumed by C++ tests.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const storage=new Map(),writes=[];
const ctx={TextEncoder,TextDecoder,console,setTimeout,clearTimeout,window:{__lightsDisableAutoBind:true,dispatchEvent(){}},document:{getElementById:()=>null},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},navigator:{},CustomEvent:class{}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('lights.js','utf8'),ctx);
const run=s=>vm.runInContext(s,ctx),w=ctx.window;
w.bleProtocol=2;w.bleCapabilities={scene:[2,6,512],registry:1,currentCeiling:3000};
w.charac={service:{device:{gatt:{connected:true}}},writeValueWithResponse:async bytes=>{const text=new TextDecoder().decode(bytes);writes.push(text);w.bleRead({target:{value:new TextEncoder().encode('A:'+JSON.parse(text).id)}});}};
(async()=>{
 const registry=run('EFFECT_REGISTRY');assert.equal(registry.length,31);
 assert.equal(registry.filter(e=>e.roles.includes('base')).length,9);
 assert.equal(registry.filter(e=>e.roles.includes('overlay')).length,13);
 assert.equal(registry.filter(e=>e.roles.includes('modifier')).length,10); // Breath semantic exception
 for(const effect of registry) for(const role of effect.roles) {
   ctx.name=effect.name;ctx.role=role;
   w.myData=run(`normalizeSettings({scene:newScene(),transition:{type:'instant',durationMs:0},ledCount:30,brightness:100})`);
   if(role==='base')w.myData.scene.layers[0]=run('layerDefaults(name,role,1)');
   else w.myData.scene.layers.push(run('layerDefaults(name,role,2,role==="modifier"?1:0)'));
   assert(await w.bleWrite(),`${effect.name}/${role}`);
 }
 // Canonical notebook compositions and multiple bases.
 for(const nodes of [[['pacifica','base',0],['meteor','overlay',0],['blink','modifier',1]],[['plasma','base',0],['meteor','overlay',0],['fireworks','overlay',0]],[['plasma','base',0],['stream','base',0],['blinktoggle','modifier',2]]]) {
   w.myData.scene.layers=nodes.map(([name,role,parent],i)=>{ctx.name=name;ctx.role=role;ctx.id=i+1;ctx.parent=parent;return run('layerDefaults(name,role,id,parent)');});assert(await w.bleWrite());
 }
 const original={version:1,layers:[{id:1,mode:'static',colorOne:0x123456,opacity:80,blend:'over',speed:0,intensity:0,direction:0},{id:2,mode:'meteor',colorOne:0xabcdef,opacity:60,blend:'add',speed:13,intensity:71,direction:2}]};
 ctx.oldScene=original;const migrated=run('migrateScene(oldScene)');assert.equal(migrated.version,2);assert.equal(original.version,1);
 for(let i=0;i<2;i++)for(const key of Object.keys(original.layers[i]))assert.equal(migrated.layers[i][key],original.layers[i][key]);
 w.myData.scene=migrated;assert(await w.bleWrite());
 w.myData.scene=run('newScene()');
 for(const effect of registry) {
   const role=effect.roles[0];ctx.profile={data:{lightMode:effect.name,colorOne:0x123456,colorTwo:0xabcdef,colorThree:0x765432,count:7,speed:19,intensity:61,direction:1,brightness:37,maxCurrent:0}};ctx.role=role;
   const imported=run('importPresetLayer(profile,role,role==="modifier"?1:0)');const layer=imported.layers[1];
   for(const field of ['colorOne','colorTwo','colorThree','count','speed','intensity','direction'])assert.equal(layer[field],ctx.profile.data[field]);assert.equal(layer.gain,37);assert.equal(w.myData.maxCurrent,3000);
 }
 w.myData.scene=migrated;
 run('window.settingsProfiles=[{id:"saved",name:"Composition",data:buildProfileData(window.myData)}];window.activeProfileId="saved";saveProfiles()');
 w.myData.scene.layers[1].speed=99;run('initializeProfiles()');assert.equal(w.myData.scene.layers[1].speed,13);
 w.myData.maxCurrent=0;run('persistSettings()');assert.equal(run('mergeStoredSettings().maxCurrent'),0);
 for(const caps of [{scene:[1,3,512]}, {scene:[2,6,512]}, {scene:[2,6,512],registry:99}, {}]) {
   w.bleCapabilities=caps;const before=writes.length;assert.equal(await w.bleWrite(),false);assert.equal(writes.length,before);assert(w.bleApplyStatus.message.includes('cannot run layered'));
 }
 w.bleCapabilities={scene:[2,6,512],registry:1,currentCeiling:3000};
 w.myData=run(`normalizeSettings({scene:newScene(),transition:{type:'crossfade',durationMs:60000},ledCount:1000,brightness:100,maxCurrent:50000,colorOrder:'RGB'})`);
 w.myData.scene.layers=Array.from({length:6},(_,i)=>{ctx.id=255-i;return run('({...layerDefaults("sunrise","base",id),colorOne:0xffffff,colorTwo:0xffffff,colorThree:0xffffff,speed:120,intensity:100,direction:2,count:100,opacity:100,gain:100,seed:0xffffffff})');});
 run('commandSequence=2147483646');assert(await w.bleWrite());
 const worst=JSON.parse(writes.at(-1));worst.id=4294967295;worst.pixelPin=15;
 assert(Buffer.byteLength(JSON.stringify(worst))<=512);
 fs.mkdirSync('.test-output',{recursive:true});fs.writeFileSync('.test-output/scenes-wire.jsonl',writes.join('\n')+'\n');
 fs.writeFileSync('.test-output/scene-maximum.json',JSON.stringify(worst));
 fs.writeFileSync('.test-output/scene-sizes.json',JSON.stringify({cases:writes.length,maximumWithPin:Buffer.byteLength(JSON.stringify(worst)),bytes:writes.map(s=>Buffer.byteLength(s))}));
 console.log('PASS 31-family registry, all roles, notebook compositions, all preset imports, migration/save/reload, capability gating; max canonical bytes including ID/pin:',Buffer.byteLength(JSON.stringify(worst)));
})().catch(e=>{console.error(e);process.exitCode=1});
