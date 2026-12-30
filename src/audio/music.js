// A sixteen-step sequencer with synthesised drums, bass, chords and a plucked line. Each mood is a small pattern;
// to add one, add an entry to MOODS and name it from audio.js (stepMood) or with audio.mood('name').
//   bpm, root: one bass note (semitones from A1) per bar over four bars, minor: scale, kick/snare/hat/bass/arp: 16 characters
//   ('x' plays, '.' rests; for bass and arp a digit picks a note of the chord: 0 root, 1 third, 2 fifth, 3 octave), pad: held chord level
export const MOODS = {
  cruise: { bpm: 96, root: [0, 8, 3, 10], minor: true, kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0..0..0.0..2..0.', arp: '..2.3...2.1.3...', pad: 0.5, gain: 0.8 },
  drive: { bpm: 118, root: [0, 0, 8, 10], minor: true, kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx', bass: '0.0.0.0.0.2.0.3.', arp: '3.2.1.2.3.2.1.0.', pad: 0.3, gain: 0.85 },
  tense: { bpm: 84, root: [5, 5, 3, 5], minor: true, kick: 'x.........x.....', snare: '................', hat: '..x...x...x...x.', bass: '0.......0.....1.', arp: '....3.......2...', pad: 0.8, gain: 0.7 },
  chase: { bpm: 144, root: [7, 3, 5, 7], minor: true, kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', bass: '0000002000003020', arp: '3...3...2...3.1.', pad: 0.25, gain: 0.95 },
  race: { bpm: 132, root: [0, 10, 8, 7], minor: true, kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: 'x.x.x.x.x.x.x.xx', bass: '0.0.2.0.0.0.3.2.', arp: '0.2.3.2.0.2.3.1.', pad: 0.3, gain: 0.9 },
  fight: { bpm: 124, root: [5, 5, 8, 3], minor: true, kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '0..0..0.0..0..2.', arp: '................', pad: 0.5, gain: 0.9 },
  // the stations of the radio
  house: { bpm: 124, root: [0, 0, 5, 3], minor: true, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '..0...0.2.0...0.', arp: '3..2..1.3..2..0.', pad: 0.7, gain: 0.85 },
  jazz: { bpm: 112, root: [2, 7, 0, 5], minor: false, kick: 'x.........x.....', snare: '......x.......x.', hat: 'x..xx..xx..xx..x', bass: '0...1...2...3...', arp: '..3.2..1..2.3..1', pad: 0.55, gain: 0.8, soft: true },
  lofi: { bpm: 78, root: [5, 3, 0, 7], minor: true, kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.x.x.xxx.x.x.x.', bass: '0.....0...2.....', arp: '3...1.....2...1.', pad: 1, gain: 0.8, soft: true },
  rock: { bpm: 142, root: [0, 3, 5, 0], minor: true, kick: 'x.x...x.x.x...x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0000000022222222', arp: '3.3.2.3.1.1.2.0.', pad: 0.3, gain: 0.95 },
  disco: { bpm: 118, root: [0, 5, 3, 7], minor: false, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..xx..xx..xx..xx', bass: '0.3.0.3.0.3.0.3.', arp: '3.2.3...1.2.1...', pad: 0.8, gain: 0.85 },
  shop: { bpm: 104, root: [3, 0, 5, 10], minor: false, kick: 'x.....x...x.....', snare: '..x...x...x..x..', hat: 'x.x.x.x.x.x.x.x.', bass: '0...2...0..3.2..', arp: '2.3.1...3.2.0...', pad: 0.4, gain: 0.8, soft: true },
};
const hz = n => 55 * 2 ** (n / 12);                      // n semitones above A1

export function makeMusic(ac, dest, N) {
  const out = ac.createGain(); out.gain.value = 0; out.connect(dest); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.connect(out);
  let mood = null, next = 0, step = 0;
  const env = (g, t, a, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const osc = (type, f, t, len, peak, cut, f2) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); env(g, t, 0.006, len, peak); if (cut) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut, t); fl.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + len); o.connect(fl).connect(g); } else o.connect(g); g.connect(lp); o.start(t); o.stop(t + len + 0.05); };
  const hit = (t, len, peak, type, f) => { const s = ac.createBufferSource(), g = ac.createGain(), fl = ac.createBiquadFilter(); s.buffer = N.white; fl.type = type; fl.frequency.value = f; env(g, t, 0.002, len, peak); s.connect(fl).connect(g).connect(lp); s.start(t, Math.random() * 1.5); s.stop(t + len + 0.05); };
  function play(m, i, t, sp) {
    const bar = Math.floor(i / 16) % 4, k = i % 16, root = m.root[bar], third = root + (m.minor ? 3 : 4), chord = [root, third, root + 7, root + 12], soft = m.soft ? 0.6 : 1;
    if (m.kick[k] === 'x') osc('sine', 130, t, 0.16, 0.5 * soft, 0, 42); if (m.snare[k] === 'x') { hit(t, m.soft ? 0.05 : 0.13, 0.22 * soft, 'bandpass', m.soft ? 3200 : 1700); if (!m.soft) osc('triangle', 190, t, 0.07, 0.1, 0, 120); }
    if (m.hat[k] === 'x') hit(t, 0.03, (k % 4 === 2 ? 0.06 : 0.035) * soft, 'highpass', 7000);
    const b = m.bass[k]; if (b !== '.') osc('sawtooth', hz(chord[+b]), t, sp * 1.7, 0.2, 620);
    const a = m.arp[k]; if (a !== '.') osc(m.soft ? 'triangle' : 'square', hz(chord[+a] + 24), t, sp * 1.4, m.soft ? 0.07 : 0.045, 2600);
    if (k === 0 && m.pad) for (const n of [chord[0] + 12, chord[1] + 12, chord[2] + 12]) for (const dt of [-0.004, 0.004]) { const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter(), len = sp * 16; o.type = 'sawtooth'; o.frequency.value = hz(n) * (1 + dt); fl.type = 'lowpass'; fl.frequency.value = 900; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022 * m.pad, t + len * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.02); o.connect(fl).connect(g).connect(lp); o.start(t); o.stop(t + len * 1.05); }
  }
  // schedule everything that starts within the next `ahead` seconds
  function schedule(ahead = 0.25) { if (!mood) return; const m = MOODS[mood], sp = 60 / m.bpm / 4, until = ac.currentTime + ahead; if (next < ac.currentTime) next = ac.currentTime + 0.05; while (next < until) { play(m, step++, next, sp); next += sp; } }
  return {
    schedule, tick: () => schedule(0.25),
    set(m) { if (m === mood || (m && !MOODS[m])) return; mood = m; const t = ac.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(m ? MOODS[m].gain : 0, t, m ? 0.4 : 0.25); if (m) { step = 0; next = t + 0.12; } },
    get mood() { return mood; },
  };
}
