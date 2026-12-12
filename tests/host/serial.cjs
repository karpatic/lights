const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const elements={};
function getElementById(id) {
  return elements[id] ||= {textContent:'',addEventListener(event,fn){this[event]=fn;}};
}
const serialSource=fs.readFileSync('web.js','utf8');
const upload=fs.readFileSync('upload.html','utf8');
assert.match(upload,/id="uploadBtn" disabled/);
assert.doesNotMatch(serialSource,/CMD:|getWriter|setSignals|innerHTML|uploaded successfully/);
const home=fs.readFileSync('ipynb/index.ipynb','utf8');
assert.match(home,/\.\/bt\.html/);
assert.doesNotMatch(home,/toggleAnimationMode|btDash|import\('.\/lights.js'/);
assert.doesNotMatch(fs.readFileSync('ipynb/upload.ipynb','utf8'),/uploadBtn/);
let closed=false, released=false;
const chunks=[new TextEncoder().encode('Log <b>literal</b>\nUPLOAD_SUCCESS\n')];
const port={
  open:async options=>assert.equal(options.baudRate,115200),
  close:async()=>{closed=true;},
  readable:{getReader:()=>({
    read:async()=>chunks.length ? {value:chunks.shift()} : {done:true},
    releaseLock:()=>{released=true;}
  })}
};
const ctx=vm.createContext({document:{getElementById},window:{addEventListener(){}},
  navigator:{serial:{requestPort:async()=>port}},TextDecoder});
vm.runInContext(serialSource,ctx);
(async()=>{
  await elements.connectBtn.click();
  await vm.runInContext('reading',ctx);
  assert.ok(closed && released && !elements.connectBtn.disabled);
  assert.equal(elements.output.textContent, 'Log <b>literal</b>\nUPLOAD_SUCCESS\n');
  elements.fileInput.change({target:{files:[{text:async()=>'void setup(){}'}]}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(elements.codeArea.value,'void setup(){}');
  console.log('PASS read-only serial monitor, source files, single controller entry point');
})().catch(error=>{console.error(error);process.exitCode=1;});
