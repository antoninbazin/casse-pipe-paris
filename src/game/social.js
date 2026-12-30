// Multiplayer glue: the room (made or joined in one tap, opened to friends with a link), who is there and what can be done with each
// of them (join him at once, GPS, do his mission with him), quick messages, a round of drinks; the friends drawn in the street
// (on their bike or on foot, in their own colours, with a name tag), the vehicles of their missions, and everybody on the maps.
import * as THREE from 'three/webgpu';
import { PAINTS } from '../content/items.js';
import { CHARS, TONES } from '../content/people.js';
import { buildBike } from '../engine/moto.js';
import { disposeTree } from '../engine/shape.js';
import { MIC_WHY } from './talkie.js';

const hex = n => '#' + (n & 0xffffff).toString(16).padStart(6, '0'), LEG = 0x1f2a3d;
// a small picture of a pilot for the buttons: helmet, jacket, trousers
function portrait(top, leg, helm, size = 44) {
  const c = document.createElement('canvas'), h = Math.round(size * 1.3); c.width = size * 2; c.height = h * 2; c.style.width = size + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(size / 22, size / 22);
  g.fillStyle = hex(leg); g.beginPath(); g.roundRect(13, 34, 8, 21, 3); g.roundRect(23, 34, 8, 21, 3); g.fill();
  g.fillStyle = hex(top); g.beginPath(); g.roundRect(9, 18, 26, 21, 7); g.roundRect(4, 20, 7, 17, 3.5); g.roundRect(33, 20, 7, 17, 3.5); g.fill();
  g.fillStyle = hex(helm); g.beginPath(); g.arc(22, 10.5, 9, 0, 7); g.fill(); g.fillStyle = '#0b0d10'; g.beginPath(); g.roundRect(14.5, 8, 15, 5.5, 2.5); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.8; g.beginPath(); g.arc(22, 10.5, 9, 0, 7); g.stroke(); g.beginPath(); g.roundRect(9, 18, 26, 21, 7); g.stroke();      // an outline, so that dark outfits read on the dark card
  return c;
}

export function makeSocial(X, net) {
  const { G, traffic, world, me, foot, ride, mk, ui } = X, walkers = new Map(), rigs = new Map(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), click = fn => () => { X.audio.play('ui'); fn(); };
  let micMsg = '', micOk = null;
  // the pilot: a name and an outfit, seen by the others on the bike and on foot
  const pilot = () => ui.open('net', (c, m) => { m.x = screen;
    ui.head(c, 'Multijoueur', 'Ton pilote', 'Le pseudo et la tenue que voient les autres, à moto comme à pied.');
    const name = ui.el('input'); name.value = G.name; name.maxLength = 14; name.placeholder = 'Ton pseudo'; name.setAttribute('aria-label', 'Ton pseudo'); name.oninput = () => { G.name = name.value.trim() || 'Le Bleu'; G.nameAuto = name.value.trim() ? 0 : 1; X.save(); }; c.append(name);
    const grid = ui.el('div', 'chars'); c.append(grid);
    for (const ch of CHARS) { const b = ui.el('button', 'char' + (G.char === ch.id ? ' on' : '')); b.type = 'button'; b.append(portrait(ch.top, ch.leg, ch.helm), ui.el('span', null, ch.name));
      b.onclick = click(() => { if (G.nameAuto || G.name === 'Le Bleu') { G.name = ch.name; G.nameAuto = 1; } G.char = ch.id; /* the name comes with the outfit, unless the player typed his own */ Object.assign(G.look, { top: ch.top, leg: ch.leg, helmet: ch.helm }); X.save(); X.tune(); pilot(); }); grid.append(b); }
    c.append(ui.el('p', null, 'Teint (visible à pied) :')); const tones = ui.el('div', 'tones'); c.append(tones);
    TONES.forEach((t, i) => { const b = ui.el('button', 'tone' + ((G.tone | 0) === i ? ' on' : '')); b.type = 'button'; b.style.background = 'rgb(' + Math.round(214 * t[0]) + ',' + Math.round(160 * t[1]) + ',' + Math.round(124 * t[2]) + ')'; b.setAttribute('aria-label', 'Teint ' + (i + 1)); b.onclick = click(() => { G.tone = i; X.save(); X.tune(); pilot(); }); tones.append(b); });
    ui.btn(c, 'Casque, blouson, sac, moto : tout régler…', () => X.screens.studio('tenue', pilot));
    ui.btn(c, 'C’est bon', screen, 'mbtn go');
  });
  // the microphone of this device: what the browser says about it, and a two-second try-out
  const micLine = c => {
    const T = X.talkie, line = ui.el('p', 'mic' + (micOk === true ? ' ok' : micOk === false ? ' bad' : ''), micMsg); line.id = 'micMsg'; const show = (t, ok) => { micMsg = t || ''; micOk = ok == null ? null : ok; const q = document.getElementById('micMsg'); if (q) { q.textContent = micMsg; q.className = 'mic' + (ok === true ? ' ok' : ok === false ? ' bad' : ''); } };
    c.append(ui.el('p', null, X.touch ? 'Talkie : dans un salon, garde le doigt sur le bouton rond à droite pour parler ; relâche, c’est envoyé à tous.' : 'Talkie : dans un salon, maintiens la touche R (ou le bouton rond en bas à droite) pour parler ; relâche, c’est envoyé à tous.'));
    if (!T || !T.supported) { line.textContent = MIC_WHY.unsupported; line.className = 'mic bad'; c.append(line); return; }
    ui.btn(c, 'Tester mon micro (2 secondes)', () => T.test(show)); c.append(line);
    if (!micMsg && T.mic) T.mic.permission().then(st => { if (!micMsg) show(st === 'granted' ? 'Micro autorisé sur cet appareil.' : st === 'denied' ? MIC_WHY.denied : st === 'prompt' ? 'Le navigateur te demandera l’accès au micro au premier appui.' : '', st === 'denied' ? false : null); if (st !== 'denied') micMsg = ''; });
  };
  // ---------- the room ----------
  const MSG = ['Salut !', 'Suivez-moi', 'Attendez-moi', 'J’arrive', 'Bien joué !', 'On fait une mission ?', 'Une course ?', 'Oups…'];
  const newCode = () => { const c = 'BCDFGKLMNPRSTVZ', v = 'AEIOU', r = a => a[Math.floor(Math.random() * a.length)]; return r(c) + r(v) + r(c) + r(v) + r(c); };          // five letters that can be said aloud
  // the address of the page follows the room, so that a reload, a bookmark or « sur l’écran d’accueil » comes back to it
  const address = code => { try { const u = new URL(location.href); if (code) u.searchParams.set('salon', code); else u.searchParams.delete('salon'); history.replaceState(null, '', u); } catch (e) { /* an embedded page may refuse */ } };
  const enter = code => { net.join(code); G.room = net.code; X.save(); address(net.code); screen(); }, link = () => location.origin + location.pathname + '?salon=' + net.code;
  let note = '';
  const invite = () => { const url = link(), text = G.name + ' t’attend sur Casse-Pipe Paris, salon ' + net.code + '.'; note = '';
    if (navigator.share) navigator.share({ title: 'Casse-Pipe Paris', text, url }).catch(() => { }); else { try { navigator.clipboard.writeText(url).catch(() => { }); } catch (e) { /* the field below can be copied by hand */ } note = 'Lien copié : colle-le dans un message à tes potes.'; screen(); } };
  // the talkie and its microphone, on a card of their own
  const voice = () => ui.open('net', (c, m) => { m.x = screen; ui.head(c, 'Multijoueur', 'Talkie-walkie'); micLine(c); ui.btn(c, 'Retour', screen, 'mbtn go'); });
  const row = (c, title, sub) => { const r = ui.el('div', 'peer'), t = ui.el('div'); t.append(ui.el('b', null, title), ui.el('span', null, sub)); r.append(t); c.append(r); return (label, fn, go) => { const b = ui.el('button', 'opt' + (go ? ' on' : ''), label); b.type = 'button'; b.onclick = click(fn); r.append(b); return b; }; };
  const screen = () => ui.open('net', (c, m) => {
    m.room = 1; m.x = ui.close; const titleScr = !X.$('intro').hidden, done = () => { ui.close(); if (titleScr && net && net.status !== 'off') X.E.play(); };
    if (!net) { ui.head(c, 'Multijoueur', 'Indisponible ici', 'Le multijoueur fonctionne sur le site du jeu, pas dans cette page intégrée.'); return ui.btn(c, 'Fermer', ui.close, 'mbtn go'); }
    if (net.status === 'off' || net.status === 'error') {
      ui.head(c, 'Multijoueur', 'Rouler avec tes potes', net.status === 'error' ? 'Les relais ne répondent pas depuis ce réseau. Réessaie, ou change de connexion (Wi-Fi / 4G).' : 'Jusqu’à six dans les mêmes rues : on se voit, on se parle, on fait les missions ensemble.');
      const name = ui.el('input'); name.value = G.name === 'Le Bleu' ? '' : G.name; name.maxLength = 14; name.placeholder = 'Ton pseudo'; name.setAttribute('aria-label', 'Ton pseudo'); name.oninput = () => { const v = name.value.trim(); G.name = v || 'Le Bleu'; G.nameAuto = v ? 0 : 1; if (v) G.named = 1; X.save(); }; c.append(ui.el('small', null, 'Ton pseudo'), name);
      if (G.room) ui.btn(c, 'Retrouver le salon ' + G.room, () => enter(G.room), 'mbtn go');
      ui.btn(c, 'Créer un salon', () => enter(newCode()), G.room ? 'mbtn' : 'mbtn go');
      const code = ui.el('input'); code.placeholder = 'Code reçu d’un pote'; code.maxLength = 8; code.id = 'roomCode'; code.autocapitalize = 'characters'; code.setAttribute('aria-label', 'Code du salon'); code.value = X.E.salon && X.E.salon !== G.room ? X.E.salon : ''; c.append(ui.el('small', null, 'Ou rejoins le sien'), code);
      ui.btn(c, 'Rejoindre ce salon', () => { const v = (code.value || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!v) { code.focus(); return; } enter(v); });
      return ui.btn(c, 'Fermer', ui.close);
    }
    if (net.status === 'connecting') { ui.head(c, 'Multijoueur', 'Connexion au salon ' + net.code + '…', 'Quelques secondes.'); ui.btn(c, 'Annuler', () => { net.leave(); address(''); screen(); }); return ui.btn(c, titleScr ? 'Jouer en attendant' : 'Fermer', done, 'mbtn go'); }
    const P = X.party, list = P.peers(), Co = X.coop, n = list.length;
    ui.head(c, 'Multijoueur · salon ' + net.code, n ? (n + 1) + ' pilotes en ligne' : 'Tu es seul pour l’instant', n ? '' : 'Envoie le lien : tes potes arrivent dans ce salon en l’ouvrant.');
    ui.btn(c, n ? 'Inviter d’autres potes (envoyer le lien)' : 'Inviter mes potes (envoyer le lien)', invite, n ? 'mbtn' : 'mbtn go'); if (note) c.append(ui.el('p', 'mic ok', note));
    if (!navigator.share) { const t = ui.el('input'); t.value = link(); t.readOnly = true; t.setAttribute('aria-label', 'Lien du salon'); t.onfocus = () => t.select(); c.append(t); }
    for (const q of list) {
      const m = Co.open.get(q.id), mine = Co.host === q.id, add = row(c, q.name, X.km(q.d) + (q.foot ? ' · à pied' : '') + (m ? ' · en mission : « ' + m.t + ' »' + (mine ? ' (avec toi)' : '') : ''));
      if (m && !mine) add('Faire sa mission', () => { if (Co.join(q.id)) ui.close(); }, true); if (mine) add('Quitter sa mission', () => { Co.leave(true); screen(); });
      add('Le rejoindre', () => { if (P.join(q.id)) ui.close(); }); add('GPS', () => { P.goto(q.id); ui.close(); });
    }
    if (n) {
      c.append(ui.el('small', null, 'Un mot (tout le salon le voit)')); const chips = ui.el('div', 'opts'); c.append(chips); MSG.forEach((t, i) => { const b = ui.el('button', 'opt', t); b.type = 'button'; b.onclick = click(() => { net.event('chat', { i }); ui.close(); X.say(null, 'Envoyé : ' + t, 1800, { quiet: true }); }); chips.append(b); });
      c.append(ui.el('small', null, 'Ensemble'));
      ui.btn(c, P.race ? 'Course en cours…' : 'Lancer une course' + (X.phone.pin ? ' jusqu’à ton repère' : ''), () => { if (P.race) return; if (X.missions.M) return X.say(null, 'Finis d’abord ta mission.', 2400); if (P.start()) ui.close(); });
      ui.btn(c, 'Rassembler tout le monde ici', () => { if (P.rally()) ui.close(); });
      ui.btn(c, 'Payer ma tournée · ' + X.euro(10 * n), () => { if (G.money < 10 * n) return X.say('lele', 'Ta tournée, tu la paies avec quoi ?', 2600); G.money -= 10 * n; X.save(); net.event('round', { amt: 10 }); X.audio.play('cash'); ui.close(); X.say(null, 'Tournée payée : ' + X.euro(10) + ' pour chacun.', 2600); });
      c.append(ui.el('p', null, 'Quand un pote lance une mission, tu peux la faire avec lui : même objectif, même prime, et elle compte dans ta carrière. Rouler groupés rapporte un peu, aussi.'));
    }
    { const who = ui.el('button', 'mbtn pilot'), ch = CHARS.find(q => q.id === G.char); who.type = 'button'; who.append(portrait(G.look.top, G.look.leg == null ? LEG : G.look.leg, G.look.helmet, 30), ui.el('b', null, G.name), ui.el('i', null, (ch ? 'tenue ' + ch.name + ' · ' : '') + 'changer ›')); who.onclick = click(pilot); c.append(ui.el('small', null, 'Toi'), who); }
    ui.btn(c, 'Talkie et micro…', voice); ui.btn(c, 'Quitter le salon', () => { net.leave(); G.room = ''; X.save(); address(''); screen(); });
    c.append(ui.el('p', 'fine', 'Connexion : relais joints : ' + net.relays + (net.checked ? ', aller-retour vérifié.' : ', test de l’aller-retour…')));
    ui.btn(c, titleScr ? 'Jouer' : 'Fermer', done, 'mbtn go'); });
  if (!net) return { screen, pilot, tick() { }, people() { }, dots() { }, actors() { }, map: () => [], status: '' };
  // a friend's colours, rebuilt only when they change
  const DEF = [0x23262b, LEG, 0xe9e9e4, 0], lookOf = p => { const o = p.o && p.o.length >= 4 ? p.o : DEF, key = o.join(); if (p.lk !== key) { p.lk = key; const t = TONES[o[3]] || TONES[0]; p.L = { top: new THREE.Color(o[0] & 0xffffff), leg: new THREE.Color(o[1] & 0xffffff), helm: new THREE.Color(o[2] & 0xffffff), skin: new THREE.Color(t[0], t[1], t[2]) }; } return p.L; };
  let shown = ''; const live = () => { const k = net.status + net.count + X.coop.open.size + (X.coop.host || '') + (net.checked ? 1 : 0); if (ui.modal && ui.modal.kind === 'net' && ui.modal.room && k !== shown && !/INPUT/.test((document.activeElement || {}).tagName || '')) screen(); shown = k; };        // the screen follows the connection without a refresh button
  const nameOf = id => { const p = net.peers.get(id); return String((p && p.n) || 'Un pote').slice(0, 14); };
  net.on((k, d, from) => {
    if (k === 'join') { X.say(null, (d.n || 'Un pilote') + ' rejoint le salon.', 3500); X.audio.play('pick'); } else if (k === 'horn') { if (Math.hypot((d.x || 0) - me.x, (d.z || 0) - me.z) < 130) X.audio.play('horn'); }
    else if (k === 'chat') { const t = MSG[d.i | 0], p = net.peers.get(from); if (!t) return; if (p) p.say = { t, until: X.clock() + 6 }; X.audio.play('ui'); X.say(null, nameOf(from) + ' : ' + t, 3600); }
    else if (k === 'round') { const amt = clamp(d.amt | 0, 0, 20); if (!amt) return; G.money += amt; X.save(); X.audio.play('cash'); X.say(null, nameOf(from) + ' paie sa tournée : +' + X.euro(amt) + '.', 4200); }
    else if (k === 'here' && d.to === net.id) X.say(null, nameOf(from) + ' te rejoint.', 3000);
  });
  X.bus.on('horn', () => net.event('horn', { x: me.x, z: me.z }));
  X.$('bCrew').onclick = click(() => screen());
  const ghosts = [], r1 = v => Math.round(v * 10) / 10;
  return {
    screen, pilot, get status() { return net.status === 'connecting' ? ' · salon : connexion…' : ''; },      // once connected, the 👥 button of the HUD says how many are there
    tick(dt, playing) {
      const M = X.missions.M, cast = M && X.missions.savable(M.def) ? X.actors.slice(0, 6).map(e => [e.type.key, r1(e.x), r1(e.z), Math.round(e.a * 100) / 100, e.col && e.col.getHex ? e.col.getHex() : 0]) : null;
      net.tick(dt, !playing || foot.inside ? null : { n: G.name, x: me.x, z: me.z, a: me.a, l: foot.on ? 0 : ride.lean, v: me.v, f: foot.on, y: foot.fly && X.sky.away ? X.sky.y : 0, c: G.paint, k: X.drive && X.drive.cur ? ({ car: 1, velo: 2, moto: 3 })[X.drive.cur.kind] || 1 : 0, o: X.custom.pack(), m: cast, j: X.coop.host || '' });
      { const st = net.status, hud = st === 'off' ? '' : '👥 ' + (st === 'on' ? net.count + 1 : '…'), b = X.$('bCrew'), t = st === 'off' ? 'Multijoueur' : st === 'on' ? 'Multijoueur · salon ' + net.code + ' · ' + (net.count + 1) + ' en ligne' : 'Multijoueur · connexion…', q = X.$('bNet'); if (b.hidden !== !hud) b.hidden = !hud; if (hud && b.textContent !== hud) b.textContent = hud; if (q.textContent !== t) q.textContent = t; }
      live(); traffic.peersB.length = 0; ghosts.length = 0; let k = 0; const T = traffic.types.moto, tags = mk.tags, KIND = [T, traffic.types.saloon, traffic.types.velo, T], now = X.clock();
      for (const [id, p] of net.peers) {
        const L = lookOf(p), far = Math.hypot(p.x - me.x, p.z - me.z);
        // the vehicles of his mission (a pursuer, a guide, rivals…): seen by everybody around
        if (p.m && far < 320) { p.g = p.g || []; p.m.forEach((q, i) => { const TT = traffic.types[q[0]]; if (!TT) return; let e = p.g[i]; if (!e || e.type !== TT || Math.hypot(e.x - q[1], e.z - q[2]) > 40) e = p.g[i] = X.vehicle(q[0], q[1], q[2], q[3], q[4]); else { const u = Math.min(1, dt * 8); e.x += (q[1] - e.x) * u; e.z += (q[2] - e.z) * u; e.a += Math.atan2(Math.sin(q[3] - e.a), Math.cos(q[3] - e.a)) * u; } ghosts.push(e); }); p.g.length = p.m.length; } else p.g = null;
        if (p.f) { let w = walkers.get(id); if (!w) { w = X.person('bleu', p.x, p.z, p.a); walkers.set(id, w); } w.top = L.top; w.leg = L.leg; w.skin = L.skin; w.x = p.x; w.z = p.z; w.a = p.a; w.ph += p.v * dt * 4.4; w.y = p.y > 3 ? (w.y || 0) + (p.y - (w.y || 0)) * Math.min(1, dt * 4) : world.kerb(p.x, p.z); w.clip = p.y > 3 ? 'chute' : undefined; w.me = true; p.w = w; }
        else if (!p.k) {                                             // on his own bike: the real machine, with its colours, accessories and his outfit
          p.w = null; const key = (p.o || []).join(); let r = rigs.get(id); if (!r) { r = { bike: buildBike(X.custom.unpack(p.o), 2), key }; r.bike.group.name = 'friend'; X.scene.add(r.bike.group); rigs.set(id, r); } else if (r.key !== key) { r.key = key; r.bike.set(X.custom.unpack(p.o)); }
          const near = Math.hypot(p.x - me.x, p.z - me.z) < 260; r.bike.group.visible = near; r.used = 1; if (near) r.bike.update({ x: p.x, z: p.z, a: p.a, lean: p.l || 0, v: p.v || 0, y: world.kerb(p.x, p.z) }, dt);
          traffic.peersB.push({ type: T, x: p.x, z: p.z, a: p.a, len: T.len, wid: T.wid, roll: p.l || 0, hide: 1 });          // still something one can bump into
        }
        else { p.w = null; if (p.cc !== p.c) { p.cc = p.c; p.col = new THREE.Color(PAINTS[p.c] && PAINTS[p.c][1] != null ? PAINTS[p.c][1] : 0x7a1420); } const PT = KIND[p.k] || T; traffic.peersB.push({ type: PT, x: p.x, z: p.z, a: p.a, len: PT.len, wid: PT.wid, roll: p.k === 1 ? 0 : p.l || 0, col: !p.k ? p.col : p.k === 2 ? L.top : PT.cols[0], top: L.top, leg: L.leg, helm: L.helm }); }
        if (k < tags.length && far < 420) { const t = tags[k++], sc = clamp(far / 18, 1, 6), said = p.say && now < p.say.until ? p.say.t : ''; t.visible = true; t.scale.setScalar(said ? sc * 1.5 : sc); t.position.set(p.x, (p.y > 3 ? p.y : 0) + (p.f ? 2.25 : 2.5) + (sc - 1) * 0.55, p.z); mk.write(t, (p.n || '?') + (said ? ' : ' + said : far > 70 ? ' · ' + X.km(far) : ''), said ? '#ffcf7a' : X.coop.host === id || X.coop.crew.has(id) ? '#ffd24a' : '#49c8ff'); }      /* a name that stays readable from afar, with the distance; gold for the crew of a mission */
      }
      for (; k < tags.length; k++) tags[k].visible = false; for (const id of walkers.keys()) if (!net.peers.has(id)) walkers.delete(id);
      for (const [id, r] of rigs) { if (!r.used) r.bike.group.visible = false; r.used = 0; if (!net.peers.has(id)) { X.scene.remove(r.bike.group); disposeTree(r.bike.group); rigs.delete(id); } }
    },
    people(out) { for (const p of net.peers.values()) if (p.w) out.push(p.w); },
    actors(out) { for (const e of ghosts) out.push(e); },
    // the friends on the small map (a blue dot with their initial, pushed to the rim when they are far) and on the phone's
    dots(out) { for (const p of net.peers.values()) out.push({ x: p.x, z: p.z, col: '#49c8ff', r: 12, t: String(p.n || '?').trim().slice(0, 1).toUpperCase() }); },
    map: () => [...net.peers.values()].map(p => ({ x: p.x, z: p.z, name: String(p.n || '?').slice(0, 14), foot: !!p.f })),
  };
}
