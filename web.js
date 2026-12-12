// The installed firmware has a serial log, but no browser flashing protocol.
const element = id => document.getElementById(id);
const samples = {
  blinkCounter: './lightstrip/samples/blink_serial.cpp',
  blinkMonitor: './lightstrip/samples/blink_monitor.cpp',
  mainProject: './src/main.cpp'
};
const output = element('output');
const connect = element('connectBtn');
const disconnect = element('disconnectBtn');
const status = element('connectionStatus');
let port = null;
let reader = null;
let reading;
let loading = 0;

function log(text) {
  output.textContent = (output.textContent + text).slice(-65536);
  output.scrollTop = output.scrollHeight;
}

async function loadSource(read) {
  const version = ++loading;
  try {
    const source = await read();
    if (version === loading) element('codeArea').value = source;
  } catch (error) {
    log('Unable to load the file. ' + error.message + '\n');
  }
}

function loadExample() {
  const path = samples[element('presetSelect').value];
  if (!path) return;
  return loadSource(async () => {
    const response = await fetch(path);
    if (!response.ok) throw Error('HTTP ' + response.status);
    return response.text();
  });
}
element('presetSelect').addEventListener('change', loadExample);
element('loadPresetBtn').addEventListener('click', loadExample);
element('loadFileBtn').addEventListener('click', () => element('fileInput').click());
element('fileInput').addEventListener('change', event => {
  const file = event.target.files[0];
  if (file) loadSource(() => file.text());
});

async function monitor() {
  const decoder = new TextDecoder();
  try {
    reader = port.readable.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      log(decoder.decode(value, {stream:true}));
    }
    log(decoder.decode());
  } catch (error) {
    log('Serial monitoring ended. ' + error.message + '\n');
  } finally {
    reader?.releaseLock();
    reader = null;
    disconnect.disabled = true;
    try { await port.close(); }
    catch (error) { log('Port closed or unavailable. ' + error.message + '\n'); }
    port = null;
    status.textContent = 'Disconnected';
    connect.disabled = false;
  }
}
if (!navigator.serial) {
  connect.disabled = true;
  status.textContent = 'Web Serial unavailable. File preview still works.';
}
connect.addEventListener('click', async () => {
  connect.disabled = true;
  try {
    port = await navigator.serial.requestPort();
    await port.open({baudRate:115200});
    status.textContent = 'Monitoring at 115200 baud';
    disconnect.disabled = false;
    reading = monitor();
  } catch (error) {
    port = null;
    status.textContent = 'Disconnected';
    connect.disabled = false;
    log('Unable to open the port. ' + error.message + '\n');
  }
});
disconnect.addEventListener('click', async () => {
  disconnect.disabled = true;
  try { await reader?.cancel(); }
  catch (error) { log(error.message + '\n'); }
  await reading;
});
window.addEventListener('pagehide', () => reader?.cancel().catch(() => {}));
