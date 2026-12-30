// All sound is synthesised in the browser (nothing to download): the bike, wind and tyres, the city around (traffic, birds,
// voices), impacts, horns, alarms, a police siren, and a small sequencer that plays a different loop for each kind of mission.
// Three buses can be switched off separately in the options: sfx (bike and effects), amb (the city), mus (music).
//   audio.play('crash')            one-shot effect            audio.at('carhorn', x, z)   an effect somewhere in the street
//   audio.frame({...})             once per frame: what the bike does, where the listener is, how busy the street is
//   audio.mood('chase')            music loop (null = silence)        audio.listen(bus)   lets the game drive all this by events
import { MOODS, makeMusic } from './music.js';

export function makeAudio(opt = {}) {
  let ac = null, out = null, B = null, N = null, eng = null, layer = null, music = null, lis = { x: 0, z: 0 }, birdT = 3, sirenOn = false, sirenT = 0, wind = 0, inside = false, moodBase = null, moodOver = null, moodRadio = null;
  const flags = { sfx: 1, amb: 1, mus: 1 }, vol = { sfx: 0.9, amb: 0.8, mus: 0.55 }, MASTER = 0.6;
  const noiseBuf = (len, brown) => { const b = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } return b; };
  const loop = (buf, dest) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dest); s.start(); return s; };
  const gainTo = (dest, v = 0) => { const g = ac.createGain(); g.gain.value = v; g.connect(dest); return g; };
  const filt = (type, f, q, dest) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; n.connect(dest); return n; };
  const apply = now => { if (!B) return; const t = ac.currentTime; for (const k in B) { const v = flags[k] ? vol[k] * (k === 'amb' && inside ? 0.25 : 1) : 0; if (now) B[k].gain.setValueAtTime(v, t); else B[k].gain.setTargetAtTime(v, t, 0.08); } };

  function start(ctx) {
    if (ac) { if (ac.state === 'suspended' && !opt.ctx) { const r = ac.resume(); if (r && r.catch) r.catch(() => { }); } return true; }
    try { ac = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
    // a soft clipper on the way out: untouched at ordinary levels, rounded off near full scale (the browser's own compressor swallows short sounds)
    const comp = ac.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 1.6) / Math.tanh(1.6) * 0.95; } comp.curve = cv; comp.connect(ac.destination); out = gainTo(comp, MASTER);
    B = { sfx: gainTo(out), amb: gainTo(out), mus: gainTo(out) }; N = { white: noiseBuf(2), brown: noiseBuf(3, true) };
    // the bike: two detuned saws and a sub an octave below, driven hard into a low-pass that opens with the throttle
    { const g = gainTo(B.sfx), lp = filt('lowpass', 400, 1.2, g), sh = ac.createWaveShaper(), c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.6); } sh.curve = c; sh.connect(lp);
      const mk = (type, v) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; a.gain.value = v; o.connect(a).connect(sh); o.start(); return o; };
      eng = { g, lp, o1: mk('sawtooth', 0.5), o2: mk('sawtooth', 0.35), sub: mk('square', 0.4), rough: gainTo(sh, 0) }; loop(N.brown, eng.rough); }
    layer = {
      wind: gainTo(B.sfx), squeal: gainTo(B.sfx), scrape: gainTo(B.sfx),            // helmet wind, tyres at the limit, metal on tarmac
      rumble: gainTo(B.amb), traffic: gainTo(B.amb), crowd: gainTo(B.amb), siren: gainTo(B.amb),
    };
    layer.windF = filt('bandpass', 500, 0.7, layer.wind); loop(N.white, layer.windF); layer.rain = gainTo(B.amb, 0); loop(N.white, filt('highpass', 3200, 0, layer.rain)); loop(N.brown, filt('bandpass', 900, 0.4, gainTo(layer.rain, 0.5)));
    loop(N.white, filt('bandpass', 1900, 9, layer.squeal)); loop(N.white, filt('highpass', 2600, 0, layer.scrape)); loop(N.brown, filt('lowpass', 180, 0, layer.rumble));
    layer.trafficF = filt('bandpass', 420, 0.5, layer.traffic); loop(N.brown, layer.trafficF); loop(N.white, filt('lowpass', 900, 0, gainTo(layer.traffic, 0.12)));
    { const f1 = filt('bandpass', 520, 2.2, layer.crowd), f2 = filt('bandpass', 1500, 3, gainTo(layer.crowd, 0.5)); loop(N.brown, f1); loop(N.white, gainTo(f2, 0.25)); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 3.1; lg.gain.value = 180; l.connect(lg).connect(f1.frequency); l.start(); }
    /* a helicopter: a low rumble chopped eleven times a second, and the whine of the turbine */
    { layer.rotor = gainTo(B.sfx); const chop = gainTo(layer.rotor, 0.5), l = ac.createOscillator(), lg = ac.createGain(); l.type = 'sawtooth'; l.frequency.value = 11.5; lg.gain.value = 0.5; l.connect(lg).connect(chop.gain); l.start(); loop(N.brown, filt('lowpass', 420, 0.8, chop)); loop(N.white, filt('bandpass', 1500, 6, gainTo(layer.rotor, 0.05))); }
    { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = 435; o.connect(filt('lowpass', 1600, 0, layer.siren)); o.start(); layer.sirenO = o; }
    music = makeMusic(ac, B.mus, N); apply(true); music.set(flags.mus ? moodOver || moodBase || moodRadio : null); return true;
  }
  // ---------- one-shot effects ----------
  const tone = (dest, f, t0, len, type = 'sine', g = 0.08, f2) => { const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime + t0; o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(a).connect(dest); o.start(t); o.stop(t + len + 0.03); };
  const burst = (dest, t0, len, g, type, f, q, f2) => { const s = ac.createBufferSource(), a = ac.createGain(), t = ac.currentTime + t0; s.buffer = N.white; s.loopStart = Math.random(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0006, t + len); let n = a; if (type) { const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + len); if (q) fl.Q.value = q; s.connect(fl).connect(a); } else s.connect(a); n.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + len + 0.03); };
  const FX = {
    talkOn: d => tone(d, 1320, 0, 0.07, 'square', 0.045), talkOff: d => { tone(d, 990, 0, 0.06, 'square', 0.045); burst(d, 0.05, 0.14, 0.07, 'bandpass', 2600, 1); },      // the walkie-talkie's key
    shift: d => burst(d, 0, 0.05, 0.05, 'bandpass', 700, 2), ui: d => tone(d, 880, 0, 0.06, 'triangle', 0.07), pick: d => { tone(d, 660, 0, 0.09, 'triangle', 0.1); tone(d, 990, 0.07, 0.12, 'triangle', 0.1); },
    ok: d => [523, 659, 784, 1047].forEach((f, i) => tone(d, f, i * 0.11, 0.32, 'triangle', 0.08)), fail: d => { tone(d, 220, 0, 0.3, 'sawtooth', 0.05, 150); tone(d, 160, 0.22, 0.5, 'sawtooth', 0.05, 90); },
    horn: d => { const lp = filt('lowpass', 2400, 0, d); tone(lp, 392, 0, 0.4, 'sawtooth', 0.13); tone(lp, 494, 0, 0.4, 'sawtooth', 0.13); },
    carhorn: (d, big) => { const lp = filt('lowpass', 2000, 0, d), a = big ? 300 : 420, b = big ? 370 : 525, n = big ? 1 : Math.random() < 0.5 ? 2 : 1; for (let i = 0; i < n; i++) { tone(lp, a, i * 0.42, 0.34, 'square', 0.09); tone(lp, b, i * 0.42, 0.34, 'square', 0.09); } },
    alarm: d => { for (let i = 0; i < 10; i++) tone(d, i % 2 ? 1900 : 2600, i * 0.34, 0.26, 'square', 0.06); },
    crash: d => { burst(d, 0, 0.7, 0.5, 'lowpass', 2600, 0, 300); for (const f of [760, 1320, 2250]) burst(d, 0.01, 0.35, 0.5, 'bandpass', f, 14); tone(d, 80, 0, 0.35, 'sine', 0.3, 34); burst(d, 0.25, 0.9, 0.12, 'highpass', 3000); },
    // a shock of strength a (0..1): the thump of the masses, the sheet metal, what falls off afterwards
    impact: (d, a = 0.5) => { const g = 0.25 + a * 0.75; tone(d, 74 - a * 22, 0, 0.16 + a * 0.3, 'sine', 0.34 * g, 30); burst(d, 0, 0.12 + a * 0.34, 0.5 * g, 'lowpass', 1500 + a * 1800, 0, 260); for (const f of [620, 1130, 1880, 2740]) burst(d, 0.004, 0.1 + a * 0.3, 0.26 * g, 'bandpass', f * (0.88 + Math.random() * 0.24), 13); if (a > 0.45) { burst(d, 0.14, 0.5 + a * 0.5, 0.1 * a, 'highpass', 3200); for (let i = 0; i < 4; i++) tone(d, 900 + Math.random() * 1900, 0.18 + Math.random() * 0.5, 0.07, 'triangle', 0.035 * a); } },
    // somebody talks: a run of syllables without words, at the pitch of the character
    voice: (d, v) => { const P = { anto: 118, yoni: 134, ste: 104, bri: 126, mart: 140, lele: 96, notaire: 88, valmont: 92, vera: 208, comt: 232, perv: 214, bleu: 122 }, p = P[v.who] || 110 + (String(v.who).length * 17) % 60, f = filt('bandpass', 760, 0.8, d); for (let i = 0; i < v.n; i++) { if (Math.random() < 0.13) continue; const q = p * (0.88 + Math.random() * 0.3) * (i > v.n - 3 ? 0.9 : 1); tone(f, q, i * 0.092, 0.075, 'sawtooth', 0.075, q * (0.92 + Math.random() * 0.16)); } },
    glass: (d, a = 0.6) => { burst(d, 0, 0.2, 0.3 * a, 'highpass', 4200); for (let i = 0; i < 11; i++) tone(d, 2300 + Math.random() * 4300, Math.random() * 0.42, 0.05 + Math.random() * 0.08, 'triangle', 0.05 * a); burst(d, 0.12, 0.6, 0.12 * a, 'highpass', 5600); },
    clang: (d, a = 0.6) => { for (const f of [212, 397, 661, 1040]) tone(d, f * (0.94 + Math.random() * 0.12), 0, 0.7, 'triangle', 0.09 * a); burst(d, 0, 0.16, 0.34 * a, 'lowpass', 1500, 0, 300); burst(d, 0.12, 0.2, 0.1 * a, 'bandpass', 1500, 5); },
    blast: (d, a = 1) => { tone(d, 62, 0, 1.3, 'sine', 0.62 * a, 20); burst(d, 0, 0.9, 0.85 * a, 'lowpass', 1300, 0, 70); burst(d, 0.02, 0.25, 0.4 * a, 'bandpass', 900, 1); burst(d, 0.35, 1.8, 0.22 * a, 'lowpass', 420, 0, 60); burst(d, 0.5, 1.1, 0.08 * a, 'highpass', 3000); },
    whoosh: d => { burst(d, 0, 0.5, 0.2, 'bandpass', 520, 1.2, 180); }, slowIn: d => { tone(d, 300, 0, 0.5, 'sine', 0.12, 70); burst(d, 0, 0.5, 0.07, 'lowpass', 900, 0, 120); }, slowOut: d => { tone(d, 80, 0, 0.35, 'sine', 0.1, 280); }, level: d => { [523, 659, 784, 1047].forEach((f, i) => tone(d, f, i * 0.09, 0.3, 'triangle', 0.1)); },
    crunch: d => { burst(d, 0, 0.28, 0.4, 'lowpass', 2000, 0, 400); for (const f of [900, 1700]) burst(d, 0, 0.2, 0.35, 'bandpass', f, 12); tone(d, 90, 0, 0.2, 'sine', 0.22, 45); },
    thud: d => { tone(d, 95, 0, 0.14, 'sine', 0.22, 48); burst(d, 0, 0.08, 0.18, 'lowpass', 500); }, kerb: d => { tone(d, 70, 0, 0.1, 'sine', 0.14, 45); burst(d, 0, 0.05, 0.08, 'lowpass', 1200); },
    hit: d => { burst(d, 0, 0.09, 0.4, 'lowpass', 520); tone(d, 150, 0, 0.12, 'sine', 0.2, 70); }, swing: d => burst(d, 0, 0.14, 0.2, 'bandpass', 500, 1.5, 1700),
    step: d => burst(d, 0, 0.05, 0.16, 'lowpass', 950), stepSoft: d => burst(d, 0, 0.05, 0.08, 'lowpass', 700),
    cash: d => { burst(d, 0, 0.03, 0.12, 'highpass', 4000); tone(d, 1320, 0.03, 0.25, 'sine', 0.06); tone(d, 1760, 0.1, 0.4, 'sine', 0.06); }, bell: d => { tone(d, 2100, 0, 0.9, 'sine', 0.05); tone(d, 2637, 0.02, 0.7, 'sine', 0.04); tone(d, 2100, 0.28, 0.8, 'sine', 0.04); },
    siren2: d => { for (let i = 0; i < 4; i++) tone(d, i % 2 ? 580 : 435, i * 0.4, 0.38, 'square', 0.035); },
    warn: d => { for (let i = 0; i < 3; i++) tone(d, 1568, i * 0.16, i === 2 ? 0.16 : 0.09, 'square', 0.055); },          // a radar ahead and too much speed
    shot: d => { burst(d, 0, 0.05, 0.55, 'highpass', 1200); burst(d, 0.005, 0.35, 0.4, 'lowpass', 1500, 0, 300); tone(d, 140, 0, 0.16, 'sine', 0.25, 50); },
    pop: d => { burst(d, 0, 0.06, 0.4, 'bandpass', 1800, 1); tone(d, 600, 0, 0.05, 'square', 0.08, 200); },
    ring: d => { for (let i = 0; i < 2; i++) for (let k = 0; k < 7; k++) tone(d, k % 2 ? 1250 : 1000, i * 0.85 + k * 0.055, 0.05, 'square', 0.04); },
    piano: (d, seq) => { const N = [262, 294, 330, 349, 392, 440, 494, 523, 587, 659, 698, 784]; (seq || [0, 2, 4, 7, 4, 2, 0]).forEach((k, i) => { tone(d, N[k % N.length], i * 0.2, 0.5, 'triangle', 0.09); tone(d, N[k % N.length] * 2, i * 0.2, 0.25, 'sine', 0.03); }); },
    boom: d => { tone(d, 110, 0, 0.5, 'sine', 0.2, 40); burst(d, 0, 0.6, 0.25, 'lowpass', 900, 0, 200); burst(d, 0.12, 0.9, 0.08, 'highpass', 3500); },
    ufo: d => { tone(d, 300, 0, 1.6, 'sine', 0.06, 1200); tone(d, 304, 0, 1.6, 'sine', 0.06, 1216); },
    clap: d => { for (let i = 0; i < 14; i++) burst(d, i * 0.07 + Math.random() * 0.03, 0.04, 0.1, 'bandpass', 1500 + Math.random() * 900, 1); },
    flash: d => { burst(d, 0, 0.03, 0.16, 'highpass', 2500); burst(d, 0.09, 0.05, 0.12, 'highpass', 1800); },
    bird: d => { const f = 2600 + Math.random() * 2200, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(d, f * (1 + Math.random() * 0.15), i * 0.11, 0.07, 'sine', 0.03, f * (0.75 + Math.random() * 0.5)); },
  };
  const AMB = { carhorn: 1, alarm: 1, bird: 1, bell: 1, boom: 1, clap: 1, ring: 1 };
  // A friend's voice from the walkie-talkie (samples at `rate`): heard like a small radio speaker, a key click before, static after.
  // Clips queue up rather than overlap. It does not depend on the effects switch: this is talk. Returns the seconds until it ends.
  let voiceEnd = 0;
  const voice = (x, rate) => {
    if (!x || !x.length || !start()) return 0; const sr = ac.sampleRate, n = Math.round(x.length * sr / rate), buf = ac.createBuffer(1, n + 1, sr), d = buf.getChannelData(0), k = rate / sr;
    for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), f = p - j; d[i] = (x[j] || 0) * (1 - f) + (x[j + 1] || 0) * f; }
    const t0 = Math.max(ac.currentTime + 0.03, voiceEnd), g = gainTo(out, 1.6), lp = filt('lowpass', 3400, 0.6, g), hp = filt('highpass', 300, 0.6, lp), s = ac.createBufferSource(); s.buffer = buf; s.connect(hp); s.start(t0 + 0.1);
    const rel = t0 - ac.currentTime; tone(g, 1320, rel, 0.07, 'square', 0.04); burst(g, rel + 0.1 + n / sr, 0.16, 0.06, 'bandpass', 2600, 1);
    voiceEnd = t0 + 0.1 + n / sr + 0.2; const left = voiceEnd - ac.currentTime; setTimeout(() => { try { g.disconnect(); } catch (e) { /* gone */ } }, (left + 0.6) * 1000); return left;
  };
  const play = (k, a) => { if (!FX[k] || !start()) return; const bus = AMB[k] ? 'amb' : 'sfx'; if (!flags[bus]) return; try { FX[k](B[bus], a); } catch (e) { /* no sound */ } };
  // an effect heard from where it happens: quieter with distance, silent beyond 160 m
  const at = (k, x, z, a) => { if (!FX[k] || !ac) return; const d = Math.hypot(x - lis.x, z - lis.z); if (d > 160) return; const bus = AMB[k] ? 'amb' : 'sfx'; if (!flags[bus]) return; const g = gainTo(B[bus], 1 / (1 + (d / 14) ** 2)); try { FX[k](g, a); } catch (e) { /* no sound */ } };

  const setMood = () => { if (music) music.set(flags.mus ? moodOver || moodBase || moodRadio : null); };
  const A = {
    start, play, at, voice, get on() { return !!flags.sfx; }, get ctx() { return ac; }, flags, MOODS,
    set(f) { Object.assign(flags, { sfx: f.sfx ? 1 : 0, amb: f.amb ? 1 : 0, mus: f.mus ? 1 : 0 }); apply(!!opt.ctx); setMood(); },
    mood(m, over) { if (over) moodOver = m; else moodBase = m; setMood(); },
    radio(m) { moodRadio = m && MOODS[m] ? m : null; setMood(); },
    // k: 0..1, how loud the blades of a helicopter are
    rotor(k) { if (layer) layer.rotor.gain.setTargetAtTime(k * 0.34, ac.currentTime, 0.15); },
    schedule(sec) { if (music) music.schedule(sec); },
    // s: { dt, v, thr, riding, far, squeal, scrape, x, z, traffic (0..1 how much moves nearby), crowd (0..1), inside, siren (distance or -1) }
    wind(k) { wind = k ? 1 : 0; },
    frame(s) {
      if (!ac) return; const t = ac.currentTime, set = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k); lis.x = s.x; lis.z = s.z;
      const big = s.kind === 'bus' || s.kind === 'truck', car = big || s.kind === 'car' || s.kind === 'sport' || s.kind === 'van' || s.kind === 'patrol', span = car ? 11 : 9, real = s.rpm !== undefined, gear = real ? s.gear || 0 : Math.min(5, Math.floor(s.v / span)), rpm = real ? Math.min(1.05, s.rpm) : (s.v - gear * span) / span, f = (real ? 40 + rpm * 104 + gear * 2 + s.thr * 5 : 44 + rpm * 60 + gear * 7 + s.thr * 5) * (big ? 0.5 : car ? 0.72 : s.kind === 'moto' ? 1.25 : 1), quiet = s.kind === 'velo' ? 0 : car ? 0.8 : 1;
      set(eng.o1.frequency, f, 0.05); set(eng.o2.frequency, f * 1.012 + 0.6, 0.05); set(eng.sub.frequency, f / 2, 0.05); set(eng.lp.frequency, 260 + rpm * 600 + s.thr * 900, 0.07); set(eng.rough.gain, 0.2 + s.thr * 0.6);
      set(eng.g.gain, s.inside ? 0 : s.riding ? (0.05 + s.thr * 0.075 + rpm * 0.018 + (s.flare || 0) * 0.09) * quiet : 0.03 / (1 + (s.far || 0) * 0.3), 0.04);          // (flare: the bark of a blip)
      const w = s.riding ? Math.min(1, s.v / 34) : 0; set(layer.wind.gain, w * w * 0.16 * wind);          /* the wind in the helmet: off unless the player asks for it in the options */ set(layer.windF.frequency, 380 + w * 900, 0.2);
      set(layer.squeal.gain, s.riding ? (s.squeal || 0) * 0.05 : 0, 0.04); set(layer.scrape.gain, Math.min(1, (s.scrape || 0) / 12) * 0.16, 0.03);
      if (layer.rain) set(layer.rain.gain, (s.rain || 0) * (s.inside ? 0.02 : 0.085), 0.6);
      const bed = s.bed === undefined ? 1 : s.bed; set(layer.rumble.gain, 0.1 * bed, 0.5); set(layer.traffic.gain, (0.02 + Math.min(1, s.traffic || 0) * 0.24) * bed, 0.25); set(layer.trafficF.frequency, 320 + Math.min(1, s.traffic || 0) * 260, 0.3); set(layer.crowd.gain, Math.min(1, s.crowd || 0) * 0.05, 0.4);
      if (inside !== !!s.inside) { inside = !!s.inside; apply(); }
      if (sirenOn) { sirenT += s.dt; layer.sirenO.frequency.setValueAtTime(Math.floor(sirenT / 0.55) % 2 ? 580 : 435, t); set(layer.siren.gain, s.siren >= 0 ? 0.09 / (1 + (s.siren / 30) ** 2) : 0.012, 0.1); } else set(layer.siren.gain, 0, 0.1);
      if (!inside && (birdT -= s.dt) <= 0) { birdT = 2.5 + Math.random() * 6; if (s.v < 9) play('bird'); }
      if (music) music.tick();
    },
    // the game speaks through events; this turns them into sound
    listen(bus) {
      const stepMood = st => (st.chase || st.catch ? 'chase' : st.stunt ? 'race' : st.race ? 'race' : st.fight ? 'fight' : st.quiet || st.shadow || st.tail || st.sit || st.hidden ? 'tense' : st.timed || st.limit ? 'drive' : 'cruise');
      bus.on('mission:step', d => A.mood(d.def.trial ? 'race' : stepMood(d.st))); bus.on('mission:end', () => A.mood(null));
      bus.on('chase', d => { sirenOn = d.on && !d.gang; sirenT = 0; A.mood(d.on ? 'chase' : null, true); }); bus.on('shop', d => A.mood(d.on ? 'shop' : null, true));
      bus.on('carhorn', d => at('carhorn', d.x, d.z, d.big)); bus.on('alarm', d => at('alarm', d.x, d.z));
    },
  };
  if (opt.ctx) start(opt.ctx);
  return A;
}
