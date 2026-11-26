// Voice for the walkie-talkie: the microphone, and a small speech codec.
// A clip is captured as raw samples through the Web Audio API rather than with MediaRecorder, whose file formats differ between
// Safari and the other browsers. It is brought down to 12 kHz mono and packed with IMA ADPCM (4 bits a sample, 6 kB a second),
// so any browser plays what any other recorded.
export const RATE = 12000, MAX_SECS = 8;
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963,
  1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const IDX = [-1, -1, -1, -1, 2, 4, 6, 8], clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Int16 samples -> one nibble each (low nibble first)
export function encode(pcm) {
  const out = new Uint8Array((pcm.length + 1) >> 1); let pred = 0, idx = 0;
  for (let i = 0; i < pcm.length; i++) {
    let step = STEP[idx], diff = pcm[i] - pred, code = 0, d = step >> 3; if (diff < 0) { code = 8; diff = -diff; }
    if (diff >= step) { code |= 4; diff -= step; d += step; } step >>= 1; if (diff >= step) { code |= 2; diff -= step; d += step; } step >>= 1; if (diff >= step) { code |= 1; d += step; }
    pred = clamp(pred + (code & 8 ? -d : d), -32768, 32767); idx = clamp(idx + IDX[code & 7], 0, 88); out[i >> 1] |= code << ((i & 1) * 4);
  }
  return out;
}
export function decode(bytes) {
  const n = bytes.length * 2, pcm = new Int16Array(n); let pred = 0, idx = 0;
  for (let i = 0; i < n; i++) {
    const code = (bytes[i >> 1] >> ((i & 1) * 4)) & 15, step = STEP[idx]; let d = step >> 3; if (code & 4) d += step; if (code & 2) d += step >> 1; if (code & 1) d += step >> 2;
    pred = clamp(pred + (code & 8 ? -d : d), -32768, 32767); idx = clamp(idx + IDX[code & 7], 0, 88); pcm[i] = pred;
  }
  return pcm;
}

// What the microphone gave (blocks of samples at the device's rate) -> a clip ready to send: { bytes, secs, level }
export function pack(chunks, fromRate) {
  let n = 0; for (const c of chunks) n += c.length; const x = new Float32Array(n); let o = 0; for (const c of chunks) { x.set(c, o); o += c.length; }
  // rumble and wind out (a high-pass near 150 Hz)
  const a = 1 / (1 + 2 * Math.PI * 150 / fromRate); let px = 0, py = 0; for (let i = 0; i < n; i++) { const y = a * (py + x[i] - px); px = x[i]; py = y; x[i] = y; }
  // down to 12 kHz: every output sample is the mean of the input it covers
  const r = fromRate / RATE, m = Math.min(Math.floor(n / r), RATE * MAX_SECS), y = new Float32Array(m);
  for (let j = 0; j < m; j++) { const a0 = j * r, a1 = a0 + r, i1 = Math.min(n, Math.ceil(a1)); let s = 0; for (let i = Math.floor(a0); i < i1; i++) s += x[i] * (Math.min(i + 1, a1) - Math.max(i, a0)); y[j] = s / r; }
  // level: phones and laptops give very different volumes, so the loud moments are brought near full scale
  // (measured on the 99.7th percentile, so the thump of a finger on the screen does not set the level)
  const mag = new Float32Array(m); let sum = 0; for (let j = 0; j < m; j++) { mag[j] = Math.abs(y[j]); sum += y[j] * y[j]; } mag.sort(); const ref = m ? mag[Math.min(m - 1, Math.floor(m * 0.997))] : 0, level = Math.sqrt(sum / Math.max(1, m));
  const gain = ref > 1e-4 ? Math.min(16, 1.2 / ref) : 1, pcm = new Int16Array(m); for (let j = 0; j < m; j++) pcm[j] = Math.round(Math.tanh(y[j] * gain) * 32000);
  return { bytes: encode(pcm), secs: m / RATE, level };
}
// A received clip -> samples in -1..1 at RATE
export function unpack(bytes) { const pcm = decode(bytes), x = new Float32Array(pcm.length); for (let i = 0; i < x.length; i++) x[i] = pcm[i] / 32768; return x; }

export function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096)); return btoa(s); }
export function unb64(text) { const s = atob(text), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }

// The capture runs on the audio thread (AudioWorklet), so a busy frame of the game does not leave holes in the voice;
// browsers without it fall back on the older ScriptProcessorNode.
const TAP = 'class CpTap extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}process(i){const c=i[0]&&i[0][0];if(c)for(let k=0;k<c.length;k++){this.b[this.n++]=c[k];if(this.n===2048){this.port.postMessage(this.b.slice(0));this.n=0}}return true}}registerProcessor("cp-tap",CpTap)';
const WHY = { NotAllowedError: 'denied', SecurityError: 'denied', PermissionDeniedError: 'denied', NotFoundError: 'nomic', DevicesNotFoundError: 'nomic', OverconstrainedError: 'nomic', NotReadableError: 'inuse', TrackStartError: 'inuse', AbortError: 'inuse', NotSupportedError: 'unsupported' };

// getCtx() returns the game's AudioContext. mic.start() resolves to 'ok' once samples are coming in, or to the reason they are not:
// 'unsupported' (no microphone API, or a page that is not https), 'denied', 'nomic', 'inuse', 'cancelled' (let go before it opened), 'error'.
export function makeMic(getCtx, opt = {}) {
  const md = typeof navigator !== 'undefined' && navigator.mediaDevices, M = { state: 'idle', level: 0, path: '', supported: !!(md && md.getUserMedia) && (typeof isSecureContext === 'undefined' || isSecureContext) };
  let stream = null, node = null, src = null, sink = null, chunks = [], rate = 0, token = 0; const mods = new WeakMap();
  const take = c => { chunks.push(c); let s = 0; for (let i = 0; i < c.length; i += 8) s += c[i] * c[i]; M.level = Math.sqrt(s / (c.length / 8)); };
  const close = () => {
    try { if (node) { if (node.port) node.port.onmessage = null; else node.onaudioprocess = null; node.disconnect(); } if (src) src.disconnect(); if (sink) sink.disconnect(); } catch (e) { /* already gone */ }
    if (stream) for (const t of stream.getTracks()) t.stop(); stream = node = src = sink = null; M.level = 0;
    // iPhone: once the microphone is released the sound must go back to the loudspeaker (Safari can stay on the earpiece otherwise)
    try { const as = navigator.audioSession; if (as && as.type !== undefined) { as.type = 'playback'; setTimeout(() => { try { as.type = 'auto'; } catch (e) { /* not settable */ } }, 400); } } catch (e) { /* not there */ }
  };
  M.start = async () => {
    if (!M.supported) return 'unsupported'; if (M.state !== 'idle') return 'busy'; const my = ++token; M.state = 'opening'; let s;
    try { s = await md.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true }, video: false }); }
    catch (e) { if (my === token) M.state = 'idle'; M.why = (e && e.name) + ': ' + (e && e.message); return WHY[e && e.name] || 'error'; }
    if (my !== token) { for (const t of s.getTracks()) t.stop(); return 'cancelled'; }
    const ac = getCtx(); if (!ac) { for (const t of s.getTracks()) t.stop(); M.state = 'idle'; return 'error'; }
    try {
      if (ac.state === 'suspended') await ac.resume(); stream = s; rate = ac.sampleRate; chunks = []; src = ac.createMediaStreamSource(s); sink = ac.createGain(); sink.gain.value = 0; sink.connect(ac.destination);
      let worklet = false;
      if (ac.audioWorklet && typeof AudioWorkletNode !== 'undefined' && !opt.old) {
        try { if (!mods.has(ac)) { const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); mods.set(ac, ac.audioWorklet.addModule(url)); } await mods.get(ac); node = new AudioWorkletNode(ac, 'cp-tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' }); node.port.onmessage = e => take(e.data); worklet = true; }
        catch (e) { mods.delete(ac); node = null; }
      }
      if (!worklet) { node = ac.createScriptProcessor(2048, 1, 1); node.onaudioprocess = e => take(new Float32Array(e.inputBuffer.getChannelData(0))); }
      if (my !== token) { close(); return 'cancelled'; }
      M.path = worklet ? 'worklet' : 'script'; src.connect(node); node.connect(sink); M.state = 'rec'; return 'ok';
    } catch (e) { close(); M.state = 'idle'; return 'error'; }
  };
  // let go: a short tail is kept (the last syllable is often still in the air), then the microphone is released
  M.stop = (discard, tail = 160) => new Promise(done => {
    if (M.state === 'opening') { token++; M.state = 'idle'; return done(null); } if (M.state !== 'rec') return done(null); M.state = 'closing';
    setTimeout(() => { const out = discard ? null : { chunks, rate }; chunks = []; close(); M.state = 'idle'; done(out); }, discard ? 0 : tail);
  });
  // 'granted', 'prompt', 'denied', or '' where the browser does not say
  M.permission = async () => { try { const p = await navigator.permissions.query({ name: 'microphone' }); return p.state; } catch (e) { return ''; } };
  return M;
}
