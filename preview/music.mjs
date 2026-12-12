import { createAnalyzer } from '../music/analyzer.mjs?v=2';
import { createRoomInput } from './room.mjs';
export { bandLevel, envelope } from '../music/analyzer.mjs';

// Keep the user's stored brightness/gain as the upper bound. A silent source
// reduces it by Depth. The selected preset and hardware budget never change.
export function modulate(payload, data, target, factor, encode) {
  const scale = value => Math.round(Math.max(0, Math.min(1, factor)) * value);
  if (!target) return {...payload, brightness:scale(payload.brightness)};
  const layer = data.scene?.layers.find(node => node.id === Number(target));
  if (!layer || !payload.scene) return payload;
  const layers = data.scene.layers.map(node => node === layer ? {...node, gain:scale(node.gain)} : node);
  const updated = encode({...data, scene:{...data.scene, layers}});
  return {...payload, scene:updated.scene};
}

// Room noise can make layer gains jitter between adjacent values. Compare to
// the last accepted level so slow fades still move. Never hold a hit or step.
export function steadyMic(read, peak = 1) {
  const held = {};
  return now => {
    const frame = read(now);
    for (const key of ['bass', 'mids', 'highs', 'all']) {
      const band = frame[key], level = band.level / peak;
      if (level < .005) held[key] = 0;
      else if (level > .995) held[key] = 1;
      else if (held[key] === undefined || Math.abs(level - held[key]) >= .02) held[key] = level;
      band.level = held[key];
    }
    return frame;
  };
}

export function audioInput(onChange) {
  const player = document.getElementById('trackPlayer');
  const info = document.getElementById('soundInfo');
  const saveBeat = document.getElementById('saveBeat');
  const file = document.getElementById('trackFile');
  const share = document.getElementById('shareTab');
  const stop = document.getElementById('stopAudio');
  const choose = document.getElementById('chooseTrack');
  const mic = document.getElementById('phoneMic');
  const micStatus = document.getElementById('micStatus');
  const micTitle = document.getElementById('micTitle');
  const gain = document.getElementById('micGain');
  const auto = document.getElementById('micAuto');
  let context, analyser, analyze, fileSource, stream, streamSource, url, highSince;
  let microphone = false, requesting = false, micGain, wakeLock, waveform;
  let nextCheck, clipped, warningUntil;
  let version = 0;
  const unavailable = !window.isSecureContext ? 'Open Lights over HTTPS to use the mic.'
    : !navigator.mediaDevices?.getUserMedia ? 'Microphone unavailable. Try Chrome on Android.' : '';
  mic.disabled = Boolean(unavailable);
  function showMic(message) {
    mic.querySelector('span').textContent = requesting ? 'Cancel' : microphone ? 'Stop mic' : 'Start mic';
    mic.setAttribute('aria-pressed', String(microphone));
    document.getElementById('micControls').hidden = !microphone;
    highSince = undefined;
    micTitle.textContent = microphone ? 'Listening' : 'Phone mic';
    micStatus.textContent = message || unavailable || 'Audio stays on this device.';
  }
  showMic();
  function adjustGain() {
    const db = auto.checked ? 0 : Number(gain.value);
    document.getElementById('micManual').hidden = auto.checked;
    document.getElementById('micGainValue').value = (db > 0 ? '+' : '') + db + ' dB';
    if (micGain) micGain.gain.setTargetAtTime(10 ** (db / 20), context.currentTime, 0.015);
  }
  gain.addEventListener('input', adjustGain);
  auto.addEventListener('change', () => {
    adjustGain();
    // Switching input range must not reopen capture or rearm a muted strip.
    if (microphone) startAnalysis();
  });
  adjustGain();

  // The mic is a foreground instrument. Keep the phone awake where allowed,
  // but release it immediately if the user stops during the request.
  async function keepAwake(request) {
    if (!navigator.wakeLock) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (request === version) wakeLock = lock;
      else await lock.release();
    } catch { /* Battery saver can refuse a screen lock. */ }
  }
  function graph() {
    if (!context) {
      context = new AudioContext();
      analyser = context.createAnalyser();
    }
    return context.resume();
  }
  function startAnalysis() {
    highSince = undefined;
    const adapt = microphone && auto.checked;
    analyze = createAnalyzer(analyser, adapt ? createRoomInput() : undefined);
    // The shared meter has a soft knee. Let real peaks reach the last LED.
    if (microphone) analyze = steadyMic(analyze, adapt ? .92 : 1);
    waveform = adapt ? new Float32Array(analyser.fftSize) : null;
    nextCheck = clipped = warningUntil = 0;
  }
  function notify() {
    const active = Boolean(stream || (url && !player.paused && !player.ended));
    document.getElementById('soundBadge').textContent = microphone ? 'Mic' :
      active ? (stream ? 'Tab audio' : 'Playing') : url ? 'Paused' : 'Off';
    stop.disabled = !(requesting || stream || url);
    if (active) startAnalysis();
    onChange(active, microphone);
  }
  function reset(message = 'Music stopped. The preset controls are restored.', micMessage) {
    ++version;
    wakeLock?.release().catch(() => {});
    wakeLock = null;
    streamSource?.disconnect();
    micGain?.disconnect();
    streamSource = micGain = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    microphone = requesting = false;
    showMic(micMessage);
    if (url) {
      const old = url;
      url = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
      if (old.startsWith('blob:')) URL.revokeObjectURL(old);
      saveBeat.hidden = true;
      player.hidden = true;
    }
    info.textContent = message;
    notify();
    document.getElementById('sendMusic').checked = false;
  }
  player.addEventListener('play', () => { if (url) { context.resume().catch(()=>{}); notify(); } });
  for (const event of ['pause','ended']) player.addEventListener(event, () => { if (url) notify(); });
  player.addEventListener('error', () => {
    if (url && player.error) reset('Could not decode this track. Try another audio file.');
  });
  choose.addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = '';
    playTrack(selected);
  });
  document.getElementById('testBeat').onclick = () => playTrack(null);
  async function playTrack(selected) {
    reset('Opening track…');
    const request = version;
    try {
      await graph();
      if (request !== version) return;
      if (!fileSource) {
        fileSource = context.createMediaElementSource(player);
        fileSource.connect(analyser);
        fileSource.connect(context.destination);
      }
      url = selected ? URL.createObjectURL(selected) : saveBeat.href;
      player.src = url;
      player.hidden = false;
      saveBeat.hidden = Boolean(selected);
      info.textContent = selected ? selected.name : 'Window Seat · 120 BPM · Bass starts alone. Keys enter at 4 seconds and hats at 8.';
      notify();
      await player.play();
    } catch (error) {
      if (request !== version) return;
      if (error.name === 'NotAllowedError' && url) info.textContent = 'Press Play to start this track.';
      else reset('Unable to play the track. ' + error.message);
    }
  }
  share.disabled = !navigator.mediaDevices?.getDisplayMedia;
  if (share.disabled) share.hidden = true;
  share.addEventListener('click', () => listen(false));
  mic.addEventListener('click', () => {
    if (microphone || requesting) reset();
    else listen(true);
  });
  function micError(error) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return 'Mic blocked. Allow microphone access in site permissions and Android settings, then retry.';
    }
    if (error.name === 'NotFoundError') return 'No microphone found on this device.';
    if (error.name === 'NotReadableError') return 'Mic busy. Close other recording apps and retry.';
    return 'Mic unavailable. ' + error.message;
  }
  async function listen(useMic) {
    reset(useMic ? 'Waiting for microphone permission…' : 'Choose a playing tab and enable audio sharing.');
    const request = version;
    let capture;
    try {
      if (useMic) {
        requesting = true;
        stop.disabled = false;
        showMic('Allow microphone access to start.');
        // Resume on the initiating gesture, before the permission prompt.
        await graph();
        if (request !== version) return;
        capture = await navigator.mediaDevices.getUserMedia({
          audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false},
          video: false
        });
      } else {
        capture = await navigator.mediaDevices.getDisplayMedia({
          video:{displaySurface:'browser'}, audio:true, selfBrowserSurface:'exclude'
        });
        if (request !== version) return;
        await graph();
      }
      if (request !== version) return;
      const track = capture.getAudioTracks()[0];
      if (!track || track.readyState === 'ended') throw Error(useMic
        ? 'No active microphone.' : 'Choose a browser tab and turn on audio sharing.');
      if (useMic && document.hidden) return reset('Return to Lights and start the mic again.');
      stream = capture;
      microphone = useMic;
      requesting = false;
      for (const video of stream.getVideoTracks()) video.enabled = false;
      streamSource = context.createMediaStreamSource(stream);
      if (useMic) {
        // The mic graph ends at the analyser. Never monitor through the speaker.
        micGain = context.createGain();
        adjustGain();
        streamSource.connect(micGain);
        micGain.connect(analyser);
        showMic();
        keepAwake(request);
        track.addEventListener('mute', () => {
          if (request === version) reset('Mic interrupted.', 'Mic interrupted. Tap Start mic to resume.');
        });
      } else streamSource.connect(analyser);
      for (const t of stream.getTracks()) t.addEventListener('ended', () => {
        if (request === version) reset(useMic ? 'Microphone stopped.' : 'Tab sharing ended.',
          useMic ? 'Mic disconnected. Tap Start mic to retry.' : undefined);
      });
      info.textContent = useMic ? 'Keep Lights open. Switch sources or stop to release the microphone.'
        : 'Listening to shared audio. Keep Lights visible for smooth playback.';
      notify();
    } catch (error) {
      if (request === version) {
        if (useMic) reset('Microphone unavailable. Try a file or the test beat.', micError(error));
        else reset('Tab audio unavailable. ' + error.message);
      }
    } finally {
      if (capture && capture !== stream) capture.getTracks().forEach(track => track.stop());
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (microphone && document.hidden) reset('Mic stopped.', 'Mic stopped when you left Lights.');
  });
  stop.addEventListener('click', () => reset());
  window.addEventListener('pagehide', () => reset());
  return now => {
    const sample = analyze(now);
    if (microphone) {
      // Only check the unboosted mic. Turning down software gain cannot
      // recover a waveform already flattened by the device.
      if (waveform && now >= nextCheck) {
        nextCheck = now + 250;
        analyser.getFloatTimeDomainData(waveform);
        let peaks = 0;
        for (const x of waveform) if (Math.abs(x) >= .995) peaks++;
        clipped = Math.max(0, Math.min(6, clipped + (peaks > waveform.length * .01 ? 2 : -1)));
        if (clipped >= 4) warningUntil = now + 3000;
      }
      // A pinned response can make a working strip look unresponsive.
      if (sample.all.level < .98) highSince = undefined;
      else highSince ??= now;
      const title = now < warningUntil ? 'Mic clipping. Move back.'
        : !auto.checked && highSince != null && now - highSince >= 1000 && +gain.value > +gain.min
        ? 'Try less gain' : 'Listening';
      if (micTitle.textContent !== title) micTitle.textContent = title;
    }
    return sample;
  };
}
