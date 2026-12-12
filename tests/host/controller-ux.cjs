// Actual keyboard, responsive layout and screenshots in an isolated Chromium.
// Usage: PUPPETEER_PATH=/installed/puppeteer node tests/host/controller-ux.cjs /chromium
const fs=require('fs'),path=require('path'),assert=require('assert');
const puppeteer=require(process.env.PUPPETEER_PATH || 'puppeteer');
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.argv[2],headless:true,args:['--no-sandbox','--disable-gpu','--no-proxy-server']});
 try {
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const output=path.resolve('.test-output/bt-ux');fs.mkdirSync(output,{recursive:true});
 const suite=fs.readFileSync('tests/host/browser-dom.cjs','utf8');
 const setup=suite.slice(suite.indexOf(' const writes=[];'),suite.indexOf(' localStorage.clear();'));
 let html=fs.readFileSync('bt.html','utf8').replace(/<script type="module" src="\.\/(?:preview\/strip\.mjs|lights\.js)(?:\?[^"]*)?"><\/script>/g,'');
 // The base URL below resolves the controller stylesheets, including versioned URLs.
 html=html.replace('<head>','<head><base href="'+new URL('file://'+process.cwd()+'/').href+'">');
 html=html.replace('</body>','<script>window.__lightsDisableAutoBind=true;\n'+require('./controller-source.cjs')+'\n(async()=>{'+setup+`
 localStorage.clear();window.initLightsController();await window.bleConnecting;await window.ble();
 window.__writes=writes;
 window.settingsProfiles[0].name='Evening glow';
 window.myData.scene=newScene();window.myData.scene.layers[0].colorOne=0x152f67;
 window.myData.scene.layers.push(layerDefaults('meteor','overlay',2),layerDefaults('percenttri','modifier',3,2));
 selectedNodeId=3;sceneEdited();window.settingsProfiles[0].data=buildProfileData(window.myData);
 window.settingsProfiles.push(buildNewProfile('Rose meteor',{lightMode:'meteor',colorOne:0xf72585}));
 window.settingsProfiles.push(buildNewProfile('Ocean palette',{lightMode:'palette'}));
 renderProfileCards();window.__ready=true;
 })();</script></body>`);
 const fixture=path.join(output,'visual.html');fs.writeFileSync(fixture,html);
 await page.setViewport({width:1365,height:1000});
 await page.goto('file://'+fixture);await page.waitForFunction('window.__ready');await page.evaluate(()=>document.fonts.ready);await new Promise(resolve=>setTimeout(resolve,300));
 await page.screenshot({path:path.join(output,'desktop.png'),fullPage:true});
 const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 assert(!await overflow(),'desktop overflow');
 const before=await page.evaluate(()=>window.__writes.length);
 await page.click('[data-layer-id="2"] .node-select');await new Promise(resolve=>setTimeout(resolve,100));
 assert.equal(await page.evaluate(()=>window.__writes.length),before,'select sends nothing');
 await page.click('#speed');await page.keyboard.down('Control');await page.keyboard.press('KeyA');await page.keyboard.up('Control');await page.keyboard.type('42');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'speed');
 await page.click('#settingsOpen');assert(await page.$eval('#settingsDialog',e=>e.open));
 assert.equal(await page.evaluate(()=>document.activeElement.id),'settingsClose');
 await page.keyboard.down('Shift');await page.keyboard.press('Tab');await page.keyboard.up('Shift');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'maxCurrent','native reverse focus trap');
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'settingsClose','native forward focus trap');
 await page.screenshot({path:path.join(output,'settings-desktop.png'),fullPage:true});
 await page.keyboard.press('Escape');assert(!await page.$eval('#settingsDialog',e=>e.open));
 assert.equal(await page.evaluate(()=>document.activeElement.id),'settingsOpen','restore focus');
 await page.click('#settingsOpen');await page.mouse.click(2,2);assert(!await page.$eval('#settingsDialog',e=>e.open),'backdrop close');
 await page.focus('[aria-controls="transitionHelp"]');assert(!await page.$eval('#transitionHelp',e=>e.hidden),'focus help');
 await page.keyboard.press('Escape');assert(await page.$eval('#transitionHelp',e=>e.hidden),'escape help');
 await page.click('[aria-controls="transitionHelp"]');assert(!await page.$eval('#transitionHelp',e=>e.hidden),'tap help');
 await page.click('#activeKind');assert(await page.$eval('#transitionHelp',e=>e.hidden),'outside help');
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.screenshot({path:path.join(output,'mobile.png'),fullPage:true});assert(!await overflow(),'mobile overflow');
 assert.equal(await page.$eval('#presetSidebar',e=>getComputedStyle(e).display),'none');
 await page.click('#sidebarToggle');assert.equal(await page.evaluate(()=>document.activeElement.id),'sidebarClose');
 await page.keyboard.down('Shift');await page.keyboard.press('Tab');await page.keyboard.up('Shift');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'transitionSeconds','drawer reverse focus trap');
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'sidebarClose');
 await page.screenshot({path:path.join(output,'mobile-presets.png'),fullPage:true});
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'sidebarToggle');
 await page.click('#settingsOpen');await page.screenshot({path:path.join(output,'settings-mobile.png'),fullPage:true});
 assert(!await overflow(),'mobile settings overflow');await page.keyboard.press('Escape');
 await page.setViewport({width:320,height:700,isMobile:true,hasTouch:true});assert(!await overflow(),'320px overflow');
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.click('#newLayer');await page.select('#newLayerRole','modifier');await page.select('#newLayerMode','percenttri');
 await page.screenshot({path:path.join(output,'new-layer-mobile.png'),fullPage:true});assert(!await overflow(),'new layer mobile overflow');
 await page.setViewport({width:1365,height:1000,isMobile:true,hasTouch:true});
 assert(await page.$eval('#addLayer',e=>!e.hidden),'new state survives resize');
 await page.screenshot({path:path.join(output,'new-layer-desktop.png'),fullPage:true});
 assert.deepEqual(errors,[],'console and page errors '+JSON.stringify(errors));
 console.log('PASS real keyboard focus/traps/restore, Escape/backdrop, focus/tap help, stable live input, zero selection sends, desktop/390px/320px overflow; seven screenshots in '+output);
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
