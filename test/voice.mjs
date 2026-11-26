// the speech codec on its own: a voice-like signal survives recording rate conversion, ADPCM and the base64 trip
import { encode, decode, pack, unpack, b64, unb64, RATE, MAX_SECS } from '../src/net/voice.js';
const out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : ''));
// a vowel-like test signal: a 140 Hz buzz through three formants, with a syllable rhythm
const synth = (rate, secs, amp) => { const n = Math.round(rate * secs), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / rate, env = 0.5 + 0.5 * Math.sin(2 * Math.PI * 3 * t); let s = 0; for (const [f, g] of [[700, 1], [1220, 0.5], [2600, 0.25]]) s += g * Math.sin(2 * Math.PI * f * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 140 * t)); x[i] = s * env * amp; } return x; };
const split = (x, k) => { const c = []; for (let i = 0; i < x.length; i += k) c.push(x.subarray(i, i + k)); return c; };
const snr = (a, b) => { let s = 0, e = 0; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) { s += a[i] * a[i]; e += (a[i] - b[i]) ** 2; } return 10 * Math.log10(s / e); };
// 1. ADPCM alone
{ const x = synth(RATE, 2, 0.6), pcm = Int16Array.from(x, v => Math.round(v * 20000)), back = decode(encode(pcm)); ok('ADPCM keeps the signal (4 bits a sample)', snr(pcm, back) > 14 && back.length === pcm.length, snr(pcm, back).toFixed(1) + ' dB, ' + encode(pcm).length + ' bytes for 2 s'); }
// 2. from each device rate
for (const rate of [48000, 44100, 16000, 8000]) { const p = pack(split(synth(rate, 3, 0.05), 2048), rate), y = unpack(p.bytes); let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); ok('a quiet 3 s clip recorded at ' + rate + ' Hz comes out at 12 kHz and at a good level', Math.abs(p.secs - 3) < 0.05 && pk > 0.6 && pk <= 1 && p.bytes.length === Math.ceil(p.secs * RATE / 2), p.secs.toFixed(2) + ' s, ' + p.bytes.length + ' bytes, peak ' + pk.toFixed(2)); }
// 3. limits and odd inputs
{ const p = pack(split(synth(48000, 11, 0.3), 2048), 48000); ok('a clip is cut at ' + MAX_SECS + ' s', p.secs === MAX_SECS && p.bytes.length === RATE * MAX_SECS / 2, p.secs + ' s, ' + p.bytes.length + ' bytes'); }
{ const p = pack([new Float32Array(48000)], 48000); ok('silence is seen as silence', p.level < 0.001 && p.secs === 1, 'level ' + p.level); }
{ const rms = y => { let e = 0; for (const v of y) e += v * v; return Math.sqrt(e / y.length); }, x = synth(48000, 2, 0.02), clean = rms(unpack(pack([x.slice()], 48000).bytes)); for (let i = 100; i < 160; i++) x[i] = 0.9; const hit = rms(unpack(pack([x], 48000).bytes)); ok('the thump of a finger on the screen does not set the level', hit > clean * 0.9 && clean > 0.08, 'rms ' + clean.toFixed(2) + ' without, ' + hit.toFixed(2) + ' with'); }
{ const p = pack([], 48000); ok('nothing recorded gives an empty clip', p.secs === 0 && p.bytes.length === 0); }
// 4. the text form used on the relays
{ const p = pack(split(synth(48000, 8, 0.3), 2048), 48000), t = b64(p.bytes), back = unb64(t); ok('base64 round trip of a full clip', back.length === p.bytes.length && back.every((v, i) => v === p.bytes[i]), t.length + ' characters for 8 s'); }
console.log(out.join('\n'));
