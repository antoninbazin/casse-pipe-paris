// The phone: the whole map (touch it to set a GPS waypoint), the activities and their levels, the trophies, the statistics,
// and Lélé's number. Opened with M (or Tab), from the pause menu, or by touching the small map on a phone.
import { TROPHIES } from '../content/trophies.js';
import { ACTS } from '../content/activities.js';
import { BIKES } from '../content/bikes.js';

export function makePhone(X) {
  const { G, ui, D } = X, { el, btn } = ui, P = { pin: null }, SIZE = 720, FULL = D.R + 30, NEAR = Math.min(FULL, 640); let tab = 'map', told = 0, wide = false, V = { cx: 0, cz: 0, h: NEAR }, cache = { key: '', cv: null };
  /* The map has two scales: the streets around the rider (about what the whole map was before it grew), and all of Paris.
     V is the window shown: its centre and half its side, in metres. */
  const frame = () => { if (wide) return { cx: 0, cz: 0, h: FULL }; const lim = FULL - NEAR, c = v => Math.round(Math.max(-lim, Math.min(lim, v)) / 20) * 20; return { cx: c(X.me.x), cz: c(X.me.z), h: NEAR }; };
  const mx = x => (x - V.cx + V.h) * SIZE / (2 * V.h), mz = z => (z - V.cz + V.h) * SIZE / (2 * V.h), inView = (x, z, m = 0) => Math.abs(x - V.cx) < V.h + m && Math.abs(z - V.cz) < V.h + m;
  const boxes = list => list.map(o => { const p = o.p || o; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < z0) z0 = p[i + 1]; if (p[i + 1] > z1) z1 = p[i + 1]; } return [x0, x1, z0, z1]; });
  let bx = null; const seen = b => b[0] < V.cx + V.h && b[1] > V.cx - V.h && b[2] < V.cz + V.h && b[3] > V.cz - V.h;
  // the street plan of the window, drawn once and kept until the window moves
  const plan = () => { const key = V.cx + ',' + V.cz + ',' + V.h; if (cache.key === key) return cache.cv; bx = bx || { b: boxes(D.b), r: boxes(D.r), g: boxes(D.g || []), w: boxes(D.w || []) };
    const cv = cache.cv || document.createElement('canvas'); cv.width = cv.height = SIZE; const g = cv.getContext('2d'), k = SIZE / (2 * V.h); g.fillStyle = '#141820'; g.fillRect(0, 0, SIZE, SIZE);
    const ring = p => { g.moveTo(mx(p[0]), mz(p[1])); for (let i = 2; i < p.length; i += 2) g.lineTo(mx(p[i]), mz(p[i + 1])); g.closePath(); };
    /* one fill per outline: a single path holding the 21 000 buildings takes seconds to fill, 21 000 small ones a few hundredths */
    g.fillStyle = '#1b3026'; (D.g || []).forEach((p, i) => { if (seen(bx.g[i]) && p.length >= 6) { g.beginPath(); ring(p); g.fill(); } });                                   // parks, the Bois
    g.fillStyle = wide ? '#262d3a' : '#222834'; D.b.forEach((b, i) => { if (b.p.length >= 6 && seen(bx.b[i])) { g.beginPath(); ring(b.p); g.fill(); } });
    g.fillStyle = '#23486b'; g.beginPath(); (D.w || []).forEach((w, i) => { if (!seen(bx.w[i])) return; ring(w.p); for (const h of w.o || []) ring(h); }); g.fill('evenodd');                 // the Seine, the lakes
    g.lineCap = g.lineJoin = 'round'; for (const pass of wide ? [2, 1] : [3, 2, 1]) D.r.forEach((r, i) => { if (r.c !== pass || !seen(bx.r[i])) return; g.strokeStyle = pass === 1 ? '#aab2c2' : pass === 2 ? '#6c7484' : '#474e5c'; g.lineWidth = Math.max(wide ? pass === 1 ? 1.5 : 0.8 : 1.4, r.w * k * 0.85); g.beginPath(); g.moveTo(mx(r.p[0]), mz(r.p[1])); for (let j = 2; j < r.p.length; j += 2) g.lineTo(mx(r.p[j]), mz(r.p[j + 1])); g.stroke(); });
    if (inView(0, 0)) { g.fillStyle = '#d9c7a0'; const s = wide ? 4 : 6; g.fillRect(mx(0) - s, mz(0) - s * 0.7, s * 2, s * 1.4); }
    cache = { key, cv }; return cv; };
  const KIND = ['#ffb23f', '#49c8ff', '#6fe08a', '#c58bff', '#3fd6c0', '#ffffff', '#ff7a59'];
  const draw = cv => {
    const g = cv.getContext('2d'), me = X.me, z = wide ? 0.62 : 1, edge = SIZE - 16; g.drawImage(plan(), 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    /* far: what lies outside the window is shown on its edge, smaller, so that one knows which way it is */
    const dot = (x, y, col, r, t, ink, far) => { let px = mx(x), pz = mz(y); if (!inView(x, y)) { if (!far) return; px = Math.max(16, Math.min(edge, px)); pz = Math.max(16, Math.min(edge, pz)); r *= 0.7; } r *= z; g.fillStyle = col; g.beginPath(); g.arc(px, pz, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.5; g.stroke(); if (t && r > 5) { g.fillStyle = ink || '#14161a'; g.font = '700 ' + Math.round(r * 1.25) + 'px system-ui, Arial'; g.fillText(t, px, pz + 0.5); } };
    // the names of the places of Paris: gold once the player has been there
    { g.font = '700 ' + (wide ? 16 : 17) + 'px system-ui, Arial'; const put = [];
      for (const s of X.roam.sights) { if (!inView(s.x, s.z, -20)) continue; const got = (G.sights || {})[s.id], t = s.tag, w = g.measureText(t).width, px = Math.max(w / 2 + 4, Math.min(SIZE - w / 2 - 4, mx(s.x))); let pz = Math.max(12, Math.min(SIZE - 12, mz(s.z) - (wide ? 0 : 20)));
        for (let n = 0; n < 3 && put.some(q => Math.abs(q[0] - px) < (q[2] + w) / 2 + 6 && Math.abs(q[1] - pz) < 18); n++) pz += 19;          // two names must not sit on each other
        put.push([px, pz, w]); g.lineWidth = 4; g.strokeStyle = 'rgba(12,15,20,.9)'; g.strokeText(t, px, pz); g.fillStyle = got ? '#ffd24a' : '#9aa3b2'; g.fillText(t, px, pz); } }
    if (!wide) for (const t of X.roam.terraces) dot(t.x, t.z, '#e9c46a', 7); for (const s of X.roam.shops) dot(s.door.x, s.door.z, '#f2efe8', 11, s.name.replace(/^(Le |La |Au |Garage de |Maison de la |Station |Boulangerie )/, '')[0]);
    for (const s of X.moves.stations) dot(s.x, s.z, '#3b7bff', wide ? 9 : 11, 'M', '#fff'); for (const r of X.rares.left()) dot(r.x, r.z, '#ff7ab8', wide ? 9 : 10, '◆', '#fff');          // metro stations; rare machines still in their street
    for (const r of X.spots.radars) dot(r.px, r.pz, '#ff5a4a', 10, 'R', '#fff'); for (const q of X.spots.ramps) dot(q.x, q.z, G.jumps[q.i] ? '#8a8f96' : '#ffd24a', 11, '▲');
    if (G.plan) for (const s of X.roam.left()) dot(s.x, s.z, '#ffd24a', 4);
    for (const o of X.missions.offers) dot(o.p.x, o.p.z, KIND[o.kind], (o.kind ? 14 : 18) / (wide ? 0.8 : 1), o.kind === 0 ? '★' : o.kind === 3 ? '⏱' : o.kind === 4 ? o.icon : o.kind === 5 ? '!' : o.kind === 6 ? '✪' : '€', null, o.kind === 0 || o.kind === 3 || o.kind === 6);
    const M = X.missions.M; if (M && X.missions.goal.visible) dot(M.T.x, M.T.z, '#ffd24a', 16 / z, '◎', null, true);
    // the player's own bike, when they are not on it: the cousin's badge and its label; kept on the edge of the window when the bike is outside it
    if (X.foot.on || X.drive.cur) { const b = X.bikeAt(), bx = Math.max(26, Math.min(SIZE - 26, mx(b.x))), bz = Math.max(26, Math.min(SIZE - 50, mz(b.z))); X.nav.motoMark(g, bx, bz, wide ? 1.15 : 1.5); g.font = '700 17px system-ui, Arial'; const w = g.measureText('Ma moto').width + 12, lx = Math.min(SIZE - w - 4, Math.max(4, bx - w / 2)), ly = Math.min(SIZE - 26, bz + 24); g.fillStyle = 'rgba(10,12,17,.85)'; g.beginPath(); g.roundRect(lx, ly, w, 22, 6); g.fill(); g.fillStyle = '#bfe9ff'; g.fillText('Ma moto', lx + w / 2, ly + 12); }
    { const t = X.coop.target(); if (t && !M) dot(t.x, t.z, '#ffd24a', 16 / z, '◎', null, true); }
    // the friends of the room, with their names
    for (const q of X.social.map()) { dot(q.x, q.z, '#49c8ff', 13 / z, q.name.slice(0, 1).toUpperCase(), null, true); const px = Math.max(16, Math.min(edge, mx(q.x))), pz = Math.max(16, Math.min(edge, mz(q.z))); g.font = '700 17px system-ui, Arial'; const w = g.measureText(q.name).width + 12, lx = Math.min(SIZE - w - 4, Math.max(4, px - w / 2)), ly = Math.max(4, pz - 38); g.fillStyle = 'rgba(10,12,17,.85)'; g.beginPath(); g.roundRect(lx, ly, w, 22, 6); g.fill(); g.fillStyle = '#bfe9ff'; g.fillText(q.name, lx + w / 2, ly + 12); }
    if (P.pin) { const px = Math.max(16, Math.min(edge, mx(P.pin.x))), pz = Math.max(16, Math.min(edge, mz(P.pin.z))); g.strokeStyle = '#ff5fa2'; g.lineWidth = 4; g.beginPath(); g.arc(px, pz, 11, 0, 7); g.stroke(); g.beginPath(); g.moveTo(px, pz - 16); g.lineTo(px, pz + 16); g.moveTo(px - 16, pz); g.lineTo(px + 16, pz); g.stroke(); }
    { const s = wide ? 0.75 : 1; g.save(); g.translate(mx(me.x), mz(me.z)); g.rotate(-me.a + Math.PI); g.scale(s, s); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -22); g.lineTo(14, 16); g.lineTo(0, 8); g.lineTo(-14, 16); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    if (!wide) { g.fillStyle = 'rgba(10,12,17,.8)'; g.beginPath(); g.roundRect(SIZE - 150, SIZE - 38, 140, 28, 8); g.fill(); g.strokeStyle = '#cfd6e2'; g.lineWidth = 2; const w = 100 * SIZE / (2 * V.h); g.beginPath(); g.moveTo(SIZE - 140, SIZE - 20); g.lineTo(SIZE - 140, SIZE - 15); g.lineTo(SIZE - 140 + w, SIZE - 15); g.lineTo(SIZE - 140 + w, SIZE - 20); g.stroke(); g.fillStyle = '#cfd6e2'; g.font = '600 14px system-ui, Arial'; g.textAlign = 'left'; g.fillText('100 m', SIZE - 140 + w + 8, SIZE - 19); }
  };
  P.px = (x, z) => [mx(x), mz(z)];          // where a point of the world falls on the map as it is shown (canvas pixels)
  // how much of the game is done, in percent
  P.done = () => { const st = X.missions, story = X.STORY, s = story.filter(m => G.done[m.id]).length / story.length, gold = story.filter(m => (G.medal[m.id] || 0) >= 3).length / story.length, act = ACTS.reduce((a, q) => a + Math.min(5, (G.act && G.act[q.id]) || 0), 0) / (ACTS.length * 5), stick = Object.keys(G.stickers).length / X.roam.stickers.length, jump = Object.keys(G.jumps).length / Math.max(1, X.spots.ramps.length), rad = Object.keys(G.radar).length / Math.max(1, X.spots.radars.length), tro = Object.keys(G.tro || {}).length / TROPHIES.length, tri = st.trials.filter(t => G.best[t.id]).length / st.trials.length;
    return Math.round((s * 45 + gold * 10 + act * 15 + stick * 6 + jump * 5 + rad * 3 + tri * 4 + tro * 12)); };
  const TABS = [['map', 'Carte'], ['acts', 'Activités'], ['tro', 'Trophées'], ['stat', 'Chiffres'], ['lele', 'Lélé']];
  P.open = t => { if (t) tab = t; ui.open('phone', (c, m) => { m.x = ui.close;
    ui.head(c, 'Téléphone · ' + X.euro(G.money) + ' · jeu terminé à ' + P.done() + ' %', TABS.find(q => q[0] === tab)[1]); const row = el('div', 'tabs'); c.append(row); for (const [id, name] of TABS) { const b = el('button', 'tab' + (id === tab ? ' on' : ''), name); b.type = 'button'; b.onclick = () => { X.audio.play('ui'); P.open(id); }; row.append(b); }
    if (tab === 'map') {
      if (P.pin && !wide) { const f = frame(); if (Math.abs(P.pin.x - f.cx) > f.h || Math.abs(P.pin.z - f.cz) > f.h) wide = true; }          // a waypoint set far away: show it
      V = frame(); const cv = el('canvas', 'bigmap'); cv.width = cv.height = SIZE; c.append(cv); draw(cv);
      cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), x = V.cx - V.h + (e.clientX - r.left) / r.width * 2 * V.h, z = V.cz - V.h + (e.clientY - r.top) / r.height * 2 * V.h; if (Math.max(Math.abs(x), Math.abs(z)) > D.R) return; P.pin = { x, z }; X.audio.play('pick'); draw(cv); taxiSet(); const n = X.world.street(x, z); info.textContent = 'Repère posé' + (n ? ' : ' + n : '') + '. Le GPS t’y conduit' + (X.missions.M ? ' dès la fin de la mission.' : '.'); });
      btn(c, wide ? 'Voir les rues autour de moi' : 'Voir tout Paris', () => { wide = !wide; P.open(); });
      /* a taxi to the waypoint, and a friend who brings the bike over (game/moves.js) */
      const taxi = btn(c, '', () => { const pin = P.pin; if (!pin) return; ui.close(); if (X.moves.taxi(pin.x, pin.z)) P.pin = null; }), taxiSet = () => { taxi.hidden = !P.pin; if (P.pin) taxi.textContent = 'Y aller en taxi · ' + X.euro(X.moves.fare(P.pin.x, P.pin.z).price); }; taxiSet();
      if (X.moves.canFetch()) btn(c, 'Faire venir ma moto ici · ' + X.euro(X.moves.FETCH), () => { ui.close(); X.moves.fetch(); });
      const info = el('p', null, 'Touche la carte pour poser un repère : le GPS t’y conduit. ★ carrière · € petits boulots · ⏱ chronos · ✪ grandes virées · turquoise : activités · M métro · ◆ motos rares à voler · mauve : personnages des rues · brun : caisses mystère · R radars · ▲ tremplins · blanc : boutiques' + (X.foot.on || X.drive.cur ? ' · pastille bleue : ta moto' : '') + (X.social.map().length ? ' · bleu : tes potes' : '') + '. Les lieux de Paris passent en doré quand tu y es allé (' + Object.keys(G.sights || {}).length + '/' + X.roam.sights.length + ').'); c.append(info);
      if (P.pin) btn(c, 'Effacer le repère', () => { P.pin = null; P.open(); });
    } else if (tab === 'acts') {
      c.append(el('p', null, 'Cinq niveaux chacune, de plus en plus durs et mieux payés. Les halos turquoise de la carte.'));
      for (const a of ACTS) { const lv = Math.min(5, (G.act && G.act[a.id]) || 0), open = G.chap >= a.chap, b = btn(c, a.icon + ' ' + a.title + ' ' + '●'.repeat(lv) + '○'.repeat(5 - lv) + (open ? '' : ' · à partir du chapitre ' + (a.chap + 1)), () => { const p = X.PL[a.at]; if (p) { P.pin = { x: p.x, z: p.z }; P.open('map'); } }); b.disabled = !open; }
      const T = X.missions.trials; c.append(el('small', null, 'Chronos (halos violets)'), el('p', null, T.map(t => t.title.replace('Chrono : ', '') + ' : ' + (G.best[t.id] ? X.fmt(G.best[t.id]) : '—')).join(' · ')));
      c.append(el('small', null, 'À trouver'), el('p', null, 'Tremplins sautés : ' + Object.keys(G.jumps).length + '/' + X.spots.ramps.length + ' · radars déclenchés : ' + Object.keys(G.radar).length + '/' + X.spots.radars.length + ' · autocollants du club : ' + Object.keys(G.stickers).length + '/' + X.roam.stickers.length + ' · lieux de Paris découverts : ' + Object.keys(G.sights || {}).length + '/' + X.roam.sights.length + ' · motos rares : ' + X.rares.count() + '/' + X.rares.list.length + ' · rollers, skate, trottinette : ' + X.gear.owned().length + '/3'), (() => { const s = X.street.stats(); return el('p', null, 'Dans la rue — personnages rencontrés : ' + s.met + '/' + s.odd + ' · arnaques déjouées : ' + s.foil + ' · billets trouvés : ' + s.cash + '/' + s.bills + ' · ballons éclatés : ' + s.pop + '/' + s.balloons + ' · caisses mystère ouvertes : ' + s.crates); })());
    } else if (tab === 'tro') {
      const got = G.tro || {}; c.append(el('p', null, Object.keys(got).length + ' sur ' + TROPHIES.length + ' obtenus.'));
      for (const t of TROPHIES) { const p = el('p', 'tro' + (got[t[0]] ? ' on' : '')); p.append(el('b', null, (got[t[0]] ? '🏆 ' : '· ') + t[1]), ' — ' + t[2]); c.append(p); }
    } else if (tab === 'stat') {
      const S = G.stat, kmh = v => Math.round(v * 3.6) + ' km/h', rows = [['Distance parcourue', S.km.toFixed(1) + ' km (dont ' + S.kmNight.toFixed(1) + ' de nuit, ' + S.kmRain.toFixed(1) + ' sous la pluie)'], ['Vitesse maximale', kmh(S.top)], ['Plus longue roue arrière', Math.round(S.whl) + ' m'], ['Plus long stoppie', Math.round(S.sto) + ' m'], ['Plus long saut', Math.round(S.air) + ' m'], ['Meilleur combo', S.combo + ' points'], ['Points de style', String(G.style || 0)], ['Véhicules frôlés', S.near + ' (interfile : ' + S.inter + ')'], ['Flashs', S.flash + (S.flashTop ? ' (record ' + kmh(S.flashTop) + ')' : '')], ['Amendes payées', X.euro(S.fines)], ['Chutes', String(S.falls)], ['Patrouilles semées', String(S.lost)], ['Imprévus réglés', String(S.events)], ['Missions sans chute, à la suite', String(S.streak)]];
      const moto = X.wear.current(); c.append(el('p', null, 'Moto : ' + moto.name + ' · état ' + Math.round(G.hp) + ' % · ' + (G.bikes.length) + ' sur ' + BIKES.length + ' au garage')); for (const [a, b] of rows) { const p = el('p', 'row'); p.append(el('span', null, a), el('b', null, b)); c.append(p); }
    } else {
      c.append(el('p', null, 'Lélé décroche toujours. Il râle, mais il décroche.'));
      const far = (X.foot.on || X.drive.cur) && Math.hypot(X.bikeAt().x - X.me.x, X.bikeAt().z - X.me.z) > 25 && !X.foot.inside;
      btn(c, 'Me ramener ma moto ici · 25 €', () => { if (!far) return X.say('lele', 'Elle est à côté de toi, ta moto.', 2600); if (G.money < 25) return X.say('lele', 'Je ne me déplace pas pour moins de 25 €.', 2600); if (!X.drive.fetch()) return X.say(null, 'Pas la place de la poser ici.', 2400); G.money -= 25; X.save(); ui.close(); X.say('lele', 'Elle est là. Tu me dois un café.', 3200); });
      const cost = X.wear.cost(); btn(c, G.hp >= 100 ? 'Réparer ma moto sur place · elle est en parfait état' : 'Réparer ma moto sur place · ' + X.euro(cost + 40) + ' (dont 40 € de déplacement)', () => { const r = X.wear.repair(40); if (r === 'ok') return X.say('lele', 'Elle n’a rien, ta moto. Toi, je ne sais pas.', 2800); if (r === 'money') return X.say('lele', 'Il te manque de quoi me payer. Roule doucement jusqu’au garage.', 3200); ui.close(); X.say('lele', 'Comme neuve. Essaie de la garder plus d’une journée.', 3400); });
      btn(c, 'Quelle heure il est ?', () => X.say('lele', ({ day: 'Il fait jour, regarde dehors.', gold: 'Fin d’après-midi. L’heure où tout le monde rentre.', dusk: 'Le soir tombe. Allume ton phare.', night: 'Il fait nuit. Les gens normaux dorment.' })[X.E.sky.hour] + (X.E.sky.rain > 0.4 ? ' Et il pleut.' : ''), 3600));
    }
    btn(c, 'Fermer', ui.close, 'mbtn go'); }); };
  // new trophies are announced one at a time
  P.tick = dt => { if ((told -= dt) > 0) return; told = 3; G.tro = G.tro || {}; for (const t of TROPHIES) { if (G.tro[t[0]]) continue; let ok = false; try { ok = !!t[3](G, G.stat); } catch (e) { ok = false; } if (ok) { G.tro[t[0]] = 1; G.xp += 40; X.audio.play('ok'); X.say(null, '🏆 Trophée : ' + t[1] + ' — ' + t[2] + ' (+40 XP)', 5200); X.bus.emit('trophy', { id: t[0] }); X.save(); return; } } };
  return P;
}
