// bundled to public/audio-test.js by test/audio.sh: renders the sound engine in an OfflineAudioContext and measures it
import { makeAudio } from '../src/audio/audio.js';
import { MOODS } from '../src/audio/music.js';
const out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : ''));
const measure = async (sec, setup) => { const ctx = new OfflineAudioContext(1, 44100 * sec, 44100), a = makeAudio({ ctx }); a.set({ sfx: 1, amb: 1, mus: 1 }); await setup(a); const buf = await ctx.startRendering(), d = buf.getChannelData(0); let peak = 0, sq = 0, nan = 0; for (let i = 0; i < d.length; i++) { const v = d[i]; if (v !== v) nan++; peak = Math.max(peak, Math.abs(v)); if (i >= 4410) sq += v * v; } return { peak, rms: Math.sqrt(sq / (d.length - 4410)), nan }; };
const fmt = m => 'rms ' + m.rms.toFixed(3) + ', peak ' + m.peak.toFixed(2);
const frame = (a, o) => a.frame(Object.assign({ dt: 0.016, v: 0, thr: 0, riding: true, far: 0, squeal: 0, scrape: 0, x: 0, z: 0, traffic: 0, crowd: 0, inside: false, siren: -1 }, o));
(async () => {
  try {
    let m = await measure(3, a => frame(a, { v: 0, thr: 0, traffic: 0.2 })); ok('idling in a quiet street', m.rms > 0.004 && m.rms < 0.06 && m.peak < 0.9 && !m.nan, fmt(m)); const idle = m.rms;
    m = await measure(3, a => frame(a, { v: 25, thr: 1, traffic: 0.8 })); ok('full throttle at 90 km/h in traffic: louder, no clipping', m.rms > idle * 1.5 && m.peak < 0.98 && !m.nan, fmt(m));
    m = await measure(3, a => frame(a, { riding: false, far: 30, traffic: 0.5, crowd: 1 })); ok('on foot in a busy street: ambience without the bike', m.rms > 0.003 && m.peak < 0.9, fmt(m));
    m = await measure(3, a => { a.set({ sfx: 1, amb: 0, mus: 0 }); frame(a, { riding: false, far: 400 }); }); ok('everything quiet when the buses are off and the bike is far', m.rms < 0.004, fmt(m));
    for (const k of ['horn', 'carhorn', 'alarm', 'crash', 'crunch', 'thud', 'kerb', 'hit', 'swing', 'step', 'cash', 'bell', 'flash', 'ok', 'fail', 'pick', 'ui', 'bird']) { m = await measure(1.5, a => { a.set({ sfx: 1, amb: 1, mus: 0 }); frame(a, { riding: false, far: 400, bed: 0 }); a.play(k); }); ok('effect ' + k, m.peak > 0.02 && m.peak < 0.98 && !m.nan, 'peak ' + m.peak.toFixed(3)); }
    for (const k of Object.keys(MOODS)) { m = await measure(6, a => { a.set({ sfx: 0, amb: 0, mus: 1 }); a.mood(k); a.schedule(6); }); ok('music loop ' + k, m.rms > 0.009 && m.peak < 0.98 && !m.nan, fmt(m)); }
    m = await measure(4, a => { frame(a, { v: 25, thr: 1, traffic: 1, crowd: 1, squeal: 1, scrape: 12 }); a.mood('chase'); a.schedule(4); a.play('crash'); a.play('horn'); a.play('alarm'); }); ok('worst case, everything at once: the limiter holds', m.peak <= 1.0 && !m.nan, fmt(m));
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e)); }
  window.__out = out; window.__done = true;
})();
