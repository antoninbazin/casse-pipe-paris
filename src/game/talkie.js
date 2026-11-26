// The walkie-talkie of the multiplayer room: hold the button (or the R key), speak, let go, and everyone in the room hears it.
// The microphone is only open while the button is held, so the browser's "recording" light is off the rest of the time.
import { makeMic, pack, unpack, RATE, MAX_SECS } from '../net/voice.js';

export const MIC_WHY = {
  unsupported: 'Ce navigateur ne donne pas accès au micro ici : il faut ouvrir le jeu sur son site (https), pas dans un aperçu.',
  denied: 'Micro refusé. Autorise-le pour ce site (icône à gauche de l’adresse, ou Réglages du téléphone > ton navigateur > Micro), puis réessaie.',
  nomic: 'Aucun micro trouvé sur cet appareil.', inuse: 'Le micro est pris par une autre application.', error: 'Le micro n’a pas démarré. Réessaie.',
};
const QUIET = 0.0015;                                                      // below this level the clip is taken for a dead microphone

export function makeTalkie(X, net) {
  const { audio } = X, btn = X.$('talk'), lab = X.$('talkL'), T = { state: 'idle', held: false, rx: 0, sent: 0, heard: 0, last: null, lastIn: null, err: '' };
  if (!net || !btn) { if (btn) btn.hidden = true; return Object.assign(T, { tick() { }, press() { }, release() { }, test: async say => say(MIC_WHY.unsupported, false), supported: false }); }
  const mic = T.mic = makeMic(() => { audio.start(); return audio.ctx; }, { old: !!X.E.oldMic }); T.supported = mic.supported;
  let t0 = 0, asked = 0, run = 0, over = false, noteT = 0, shown = '';
  const note = (text, secs = 2.2) => { lab.textContent = text; noteT = secs; }, hint = slow => note(slow ? 'Micro prêt : reste appuyé pour parler' : 'Reste appuyé pour parler', 3.2);
  const fail = r => { T.err = r; note('Micro indisponible', 3); X.say(null, MIC_WHY[r] || MIC_WHY.error, 7000); };

  const finish = async () => {
    T.state = 'sending'; const rec = await mic.stop(); T.state = 'idle'; if (!rec) return; const p = pack(rec.chunks, rec.rate);
    if (p.secs < 0.4) return hint(false);
    if (p.level < QUIET) { note('Rien entendu', 3); return X.say(null, 'Rien entendu : le micro de cet appareil semble coupé.', 4500); }
    if (!net.voice(p.bytes)) return note('Pas de liaison : non envoyé', 3);
    T.sent++; T.last = { secs: p.secs, bytes: p.bytes.length, level: p.level, path: mic.path }; audio.play('talkOff'); note(net.count ? 'Envoyé' : 'Envoyé (personne d’autre dans le salon)', net.count ? 1.6 : 3);
  };
  T.press = () => {
    if (T.held) return; T.held = true; over = false; if (net.status !== 'on') return; if (T.state === 'opening' && performance.now() - asked > 15000) T.state = 'idle';     // a permission prompt left unanswered
    if (T.state !== 'idle' || mic.state !== 'idle') return; audio.start(); T.state = 'opening'; asked = performance.now(); const my = ++run; let before = ''; mic.permission().then(st => { if (!before) before = st; });
    mic.start().then(r => {
      if (my !== run) { if (r === 'ok') mic.stop(true); return; } const took = performance.now() - asked, slow = before === 'prompt' ? took > 900 : before === 'granted' ? false : took > 2500;
      // slow: the browser asked the player first. His finger left the button to answer, and the page may never have been told:
      // nothing is recorded on that press, so that a microphone never stays open by itself.
      if (r === 'ok' && slow) { mic.stop(true); T.state = 'idle'; T.held = false; return hint(true); }
      if (r === 'ok') { if (T.held) { T.state = 'rec'; t0 = performance.now(); audio.play('talkOn'); note('Parle…', MAX_SECS + 1); } else { mic.stop(true); T.state = 'idle'; hint(slow); } return; }
      T.state = 'idle'; if (r === 'cancelled') hint(slow); else if (r !== 'busy') fail(r);
    });
  };
  T.release = () => { if (!T.held) return; T.held = false; if (T.state === 'rec' && !over) finish(); else if (T.state === 'opening') mic.stop(true); };

  // What the others sent. Like a real set it is one way at a time: a message that comes in while this player is talking waits until he lets go
  // (it would be recorded over his own voice otherwise).
  const inbox = [], play = c => {
    const left = audio.voice(c.x, RATE); let e = 0; for (let i = 0; i < c.x.length; i += 4) e += c.x[i] * c.x[i];
    T.heard++; T.lastIn = { from: c.name, secs: c.x.length / RATE, rms: Math.sqrt(e / (c.x.length / 4)), played: left }; T.rx = Math.max(1, left); T.who = c.name;
    if (!left) X.say(null, c.name + ' te parle au talkie, mais le son du jeu n’est pas lancé : touche l’écran.', 5000);
  };
  net.on((k, d, from) => {
    if (k !== 'voice' || !d.bytes || inbox.length > 4 || T.rx > 20) return; const x = unpack(d.bytes); if (x.length < RATE * 0.2 || x.length > RATE * (MAX_SECS + 0.5)) return;
    const p = net.peers.get(from); inbox.push({ x, name: (p && p.n) || 'Un pilote' });
  });

  // From the multiplayer screen: two seconds of this device's microphone, played straight back as the others would hear it.
  T.test = async say => {
    if (T.state !== 'idle') return; audio.start(); T.state = 'opening'; const my = ++run, r = await mic.start(); if (my !== run) return;
    if (r !== 'ok') { T.state = 'idle'; T.err = r; return say(r === 'cancelled' ? '' : MIC_WHY[r] || MIC_WHY.error, false); }
    T.state = 'rec'; t0 = performance.now(); over = true; say('Parle maintenant… (2 secondes)'); await new Promise(f => setTimeout(f, 2000));
    const rec = await mic.stop(); T.state = 'idle'; if (!rec) return say(MIC_WHY.error, false); const p = pack(rec.chunks, rec.rate); T.lastTest = { secs: p.secs, level: p.level, path: mic.path };
    if (p.level < QUIET) return say('Le micro s’ouvre, mais on n’entend rien : vérifie qu’il n’est pas coupé ou couvert.', false);
    audio.voice(unpack(p.bytes), RATE); say('Micro OK : tu t’entends tel que les autres te recevront.', true);
  };

  btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (er) { /* fine without */ } T.press(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, () => T.release()); btn.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName) && !X.ui.modal) T.press(); }); addEventListener('keyup', e => { if (e.code === 'KeyR') T.release(); }); addEventListener('blur', () => T.release());

  T.tick = (dt, playing) => {
    while (inbox.length && T.state === 'idle') play(inbox.shift());
    if (T.rx > 0) { T.rx -= dt; if (T.state === 'idle') { lab.textContent = T.who; noteT = 0.3; } }
    const on = net.status === 'on' && playing; if (btn.hidden === on) btn.hidden = !on; if (!on) { if (T.held) T.release(); return; }
    let p = 0; if (T.state === 'rec') { p = (performance.now() - t0) / 1000 / MAX_SECS; if (p >= 1 && !over) { over = true; finish(); } }      // the clip is full: it leaves by itself
    if (noteT > 0 && (noteT -= dt) <= 0) lab.textContent = '';
    const s = T.state !== 'idle' ? T.state : T.rx > 0 ? 'rx' : 'idle', sig = s + (s === 'rec' ? Math.round(p * 50) : ''); if (sig !== shown) { shown = sig; btn.dataset.s = s; btn.style.setProperty('--p', Math.min(1, p).toFixed(2)); }
  };
  return T;
}
