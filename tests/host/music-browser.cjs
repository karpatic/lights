// Integration check against a running local server. Isolated audio and GATT only.
// PUPPETEER_PATH=/path/to/puppeteer node tests/host/music-browser.cjs /path/to/chromium
const assert = require('node:assert/strict');
const puppeteer = require(process.env.PUPPETEER_PATH || 'puppeteer');
const url = process.env.LIGHTS_TEST_URL || 'http://127.0.0.1:8000/bt.html';
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
  const browser = await puppeteer.launch({executablePath:process.argv[2],headless:true,
    args:['--no-sandbox','--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
    await page.evaluateOnNewDocument(legacy => {
      const writes = window.testWrites = [];
      const statusUuid='beb5483e-36e1-4688-b7f5-ea07361b2625';
      const bytes = text=>new TextEncoder().encode(text);
      let notify;
      const device={name:'Music Strip',id:'mock-test',addEventListener(){},gatt:{connected:true}};
      const status={startNotifications:async()=>{},addEventListener:(_,listener)=>notify=listener};
      const caps={readValue:async()=>bytes(JSON.stringify({protocol:2,...(legacy ? {transitions:['instant','crossfade']} : {live:1}),pixelPin:18,currentCeiling:3000,
        statusUuid,scene:[2,6,512],registry:1}))};
      const characteristic={service:{device},writeValueWithResponse:async data=>{
        const item=JSON.parse(new TextDecoder().decode(data)); writes.push(item);
        notify({target:{value:bytes('A:'+item.id)}});
      }};
      device.gatt.getPrimaryService=async()=>({getCharacteristic:async uuid=>
        uuid===statusUuid ? status : uuid.endsWith('24') ? caps : characteristic});
      Object.defineProperty(navigator,'bluetooth',{value:{getDevices:async()=>[],requestDevice:async()=>device}});
      Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{
        const context = window.testAudio = new AudioContext();
        const sink=context.createMediaStreamDestination();
        const tone=context.createOscillator(); tone.frequency.value=94;
        tone.connect(sink); tone.start();
        window.testTrack=sink.stream.getAudioTracks()[0];
        return sink.stream;
      }});
    }, process.env.LIGHTS_LEGACY === '1');
    await page.goto(url);
    await page.waitForFunction(()=>document.querySelector('#stripCount').textContent==='300 LEDs');
    await page.select('#transitionType','instant');
    await page.click('#btConnect');
    await page.waitForFunction(()=>window.testWrites.length===1 && !window.bleConnecting);
    await page.click('#soundPanel summary');
    assert.equal(await page.$eval('#trackPlayer', a => a.getAttribute('src')), null, 'no preview autoplay or test track fetch');
    await page.click('#testBeat');
    await page.waitForFunction(()=>document.querySelector('#levelMeter').value>0.2 && !document.querySelector('#saveBeat').hidden);
    assert.equal(await page.evaluate(()=>window.testWrites.length),1,'test beat is local until explicitly sent');
    await page.click('#stopAudio');
    await page.click('#shareTab');
    await page.waitForFunction(()=>document.querySelector('#levelMeter').value>0.2);
    assert.equal(await page.evaluate(()=>window.testWrites.length),1,'listening is preview only');
    await page.select('#soundBand','highs');
    await page.waitForFunction(()=>document.querySelector('#levelMeter').value<0.05);
    await page.click('#sendMusic');
    await page.waitForFunction(()=>window.testWrites.at(-1).brightness<10);
    const pulse = await page.evaluate(()=>window.testWrites.at(-1));
    assert.deepEqual(Object.keys(pulse).sort(),['brightness','id', process.env.LIGHTS_LEGACY === '1' ? 'transition' : 'live']);
    if (process.env.LIGHTS_LEGACY === '1') assert.deepEqual(pulse.transition, [0,0]);
    else assert.equal(pulse.live,1);
    await page.select('#controlKind','scene');
    await page.waitForFunction(()=>document.querySelector('#soundTarget').options.length===2);
    await page.select('#soundTarget','1');
    await page.waitForFunction(()=>window.testWrites.at(-1).scene && parseInt(window.testWrites.at(-1).scene[1][0].slice(35,37),16)<50);
    assert.equal(await page.evaluate(()=>window.myData.scene.layers[0].gain),100);
    await page.click('#stopAudio');
    await page.waitForFunction(()=>window.testTrack.readyState==='ended' && window.testWrites.at(-1).scene[1][0].slice(35,37)==='64');
    await page.evaluate(()=>window.testAudio.close());
    await page.select('#soundBand','bass');
    // Three-second 110 Hz mono WAVE, created entirely inside the test tab.
    await page.evaluate(()=>{
      const samples=48000*3, data=new ArrayBuffer(44+samples*2);
      const view=new DataView(data), text=(i,s)=>[...s].forEach((c,j)=>view.setUint8(i+j,c.charCodeAt(0)));
      const u16=(i,v)=>view.setUint16(i,v,true),u32=(i,v)=>view.setUint32(i,v,true);
      text(0,'RIFF');u32(4,36+samples*2);text(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);
      u32(24,48000);u32(28,96000);u16(32,2);u16(34,16);text(36,'data');u32(40,samples*2);
      for(let i=0;i<samples;i++)view.setInt16(44+i*2,Math.round(28000*Math.sin(2*Math.PI*110*i/48000)),true);
      const files=new DataTransfer();files.items.add(new File([data],'test.wav',{type:'audio/wav'}));
      const input=document.querySelector('#trackFile');input.files=files.files;input.dispatchEvent(new Event('change'));
    });
    await page.waitForFunction(()=>!document.querySelector('audio').paused && document.querySelector('#levelMeter').value>0.2);
    assert.equal(await page.$eval('#sendMusic',el=>el.checked),false,'new sources require opting in');
    await page.click('#stopAudio');
    await page.select('.music-example', 'Tidal sparks');
    await page.waitForFunction(()=>window.myData.music.enabled && !window.processing);
    const dry = await page.evaluate(()=>window.buildEsp32Payload(window.myData).scene);
    await page.click('#shareTab');
    await page.waitForFunction(()=>document.querySelector('#levelMeter').value>0.2);
    await page.click('#sendMusic');
    await page.waitForFunction(()=>window.testWrites.at(-1).scene?.[1][1].slice(25,27)==='06');
    const reactive = await page.evaluate(()=>window.testWrites.at(-1));
    assert.equal(reactive.scene[1].length,3);
    assert.equal(reactive.scene[1][2].slice(0,7),dry[1][2].slice(0,7),'the modifier keeps its parent');
    assert.ok(JSON.stringify(reactive).length <= 512);
    assert.equal(reactive.ledCount,300);
    assert.ok(!('music' in reactive),'the mix stays on the host');
    assert.deepEqual(await page.evaluate(()=>window.buildEsp32Payload(window.myData).scene),dry);
    await page.click('#stopAudio');
    await page.waitForFunction(expected=>JSON.stringify(window.testWrites.at(-1).scene)===expected,{},JSON.stringify(dry));
    await page.evaluate(()=>window.testAudio.close());
    const checkWidths = async (control, emulateMobile = false) => {
      for (const width of [320,390,1365]) {
        // Changing mobile emulation reloads the page, closing Music response
        // and disconnecting the mock. Only enable it after all wire checks.
        await page.setViewport({width,height:890,isMobile:emulateMobile && width<700});
        await page.waitForSelector('#stripCount:not(:empty)');
        if (!await page.$eval('#soundPanel',el=>el.open)) await page.click('#soundPanel summary');
        await page.waitForSelector(control,{visible:true});
        await wait(120);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      }
    };
    await checkWidths('.music-amount');

    // The fader is also a manual pattern edit. With no music source, B's
    // rendered opacity follows the slider and its authored opacity stays 100.
    await page.select('.music-pair', 'static');
    await page.waitForFunction(()=>window.testWrites.at(-1).scene?.[1][3]?.slice(25,27)==='00');
    assert.equal(await page.$eval('#sendMusic',el=>el.disabled && !el.checked),true);
    await page.$eval('.music-position', slider=>{
      slider.value='37';
      slider.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await page.waitForFunction(()=>parseInt(window.testWrites.at(-1).scene[1][3].slice(25,27),16)===37);
    const manual = await page.evaluate(()=>window.testWrites.at(-1));
    assert.deepEqual(manual.scene[1].slice(0,3),dry[1],'moving the fader keeps the lower stack intact');
    assert.equal(await page.evaluate(()=>window.myData.scene.layers[3].opacity),100);
    assert.ok(!('blend' in manual || 'music' in manual));
    if (process.env.LIGHTS_LEGACY === '1') assert.deepEqual(manual.transition,[0,0]);
    else assert.equal(manual.live,1);

    // The steady test tone has one attack. After it decays, Kick flip fades
    // fully to A while the manual ceiling remains at B. Stop restores B.
    await page.select('.music-example','Kick flip');
    await page.waitForFunction(()=>{
      const layers=window.testWrites.at(-1).scene?.[1];
      return layers?.length===2 && layers[1].slice(25,27)==='64';
    });
    const resting = await page.evaluate(()=>window.testWrites.at(-1).scene);
    assert.equal(await page.$eval('.music-pair',el=>el.disabled),true,'music can still make A audible');
    await page.click('#shareTab');
    await page.waitForSelector('#sendMusic:enabled');
    await page.click('#sendMusic');
    await page.waitForFunction(()=>window.testWrites.at(-1).scene?.[1][1].slice(25,27)==='00');
    assert.equal(await page.$eval('.music-position',el=>el.value),'100');
    await page.click('#stopAudio');
    await page.waitForFunction(expected=>JSON.stringify(window.testWrites.at(-1).scene)===expected,{},JSON.stringify(resting));
    await page.evaluate(()=>window.testAudio.close());
    await checkWidths('.music-position',true);
    assert.deepEqual(errors,[]);
    console.log('PASS real controller, C++ WebAssembly, local WAVE, shared audio stream, opt-in BLE, manual and reactive blends, layer gain and restoration, desktop/mobile');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
