// Style: what the riding itself earns. Close passes, lane splitting, wheelies, stoppies, slides, burnouts, jumps and top speed
// each score points; chaining them multiplies the next ones (up to x5). The chain is banked as money and experience a few seconds
// after the last figure, and lost in a fall or a hard hit. The counters of G.stat (distance, records) are kept here too.
// Other systems hear about each figure through the 'trick' event: { k, v, pts }.
const STAT0 = { km: 0, kmNight: 0, kmRain: 0, top: 0, whl: 0, sto: 0, air: 0, near: 0, inter: 0, combo: 0, burn: 0, flash: 0, flashTop: 0, fines: 0, falls: 0, events: 0, streak: 0, lost: 0, tricks: 0 };

export function makeStyle(X) {
  const { ride, traffic, G, bus } = X, $ = X.$, T = { live: { wheelie: 0, sto: 0, burn: 0, slide: 0 }, chain: 0, n: 0, t: 0 }; G.stat = Object.assign({}, STAT0, G.stat); let S = G.stat;
  let label = '', lastNear = 0, lastSide = 0, fast = 0, fastArmed = true, shown = '';
  const mult = () => Math.min(5, 1 + (T.n - 1) * 0.5);
  const show = () => { const sig = T.chain + label + T.n; if (sig === shown) return; shown = sig; $('combo').hidden = !T.chain; if (T.chain) { $('comboP').textContent = T.chain; $('comboT').textContent = label + (T.n > 1 ? ' · ×' + mult() : ''); } };
  // a figure: k names it, base is its worth before the multiplier, v its measure (metres, seconds)
  T.trick = (k, text, base, v, more) => { T.n++; const pts = Math.round(base * mult()); T.chain += pts; T.t = 4.5; label = text; S.tricks++; bus.emit('trick', Object.assign({ k, v, pts }, more)); show(); return pts; };
  T.bank = () => { if (!T.chain) return; const c = T.chain, cash = Math.round(c / 25), xp = Math.round(c / 40); G.money += cash; G.xp += xp; G.style = (G.style || 0) + c; S.combo = Math.max(S.combo, c); if (c >= 120) X.say(null, 'Combo de ' + c + ' points : +' + cash + ' € et +' + xp + ' XP', 2800, { quiet: c < 500 }); if (c >= 500) X.audio.play('ok'); T.chain = 0; T.n = 0; T.t = 0; $('combo').dataset.end = 'bank'; show(); };
  T.lose = () => { if (T.chain >= 100) X.say(null, 'Combo perdu : ' + T.chain + ' points envolés.', 2200, { quiet: true }); T.chain = 0; T.n = 0; T.t = 0; $('combo').dataset.end = 'lose'; show(); };
  // called by the game when the ride reports a landing: e.d metres flown, from a ramp or not
  T.land = (e, ramp) => { if (e.d < 3.5) return; S.air = Math.max(S.air, e.d); T.trick('air', 'Saut ' + Math.round(e.d) + ' m', e.d * 7, e.d); if (ramp != null) bus.emit('trick', { k: 'ramp', i: ramp, v: e.d, pts: 0 }); };

  T.reset = () => { G.stat = Object.assign({}, STAT0, G.stat); S = G.stat; T.chain = 0; T.n = 0; T.t = 0; show(); };
  T.tick = (dt, riding, sky) => {
    const L = T.live, v = ride.v;
    if (riding) {
      const d = v * dt / 1000; S.km += d; if (sky && sky.night > 0.7) S.kmNight += d; if (sky && sky.wet > 0.5) S.kmRain += d; if (v > S.top) S.top = v;
      // front wheel up, rear wheel up
      if (ride.wh > 0.3) { L.wheelie += v * dt; if (T.chain) T.t = Math.max(T.t, 1.5); } else if (L.wheelie > 0) { const m = L.wheelie; L.wheelie = 0; if (m >= 8 && !ride.down) { S.whl = Math.max(S.whl, m); T.trick('wheelie', 'Roue arrière ' + Math.round(m) + ' m', m * 2.2, m); } }
      if (ride.sto > 0.22) L.sto += v * dt; else if (L.sto > 0) { const m = L.sto; L.sto = 0; if (m >= 3 && !ride.down) { S.sto = Math.max(S.sto, m); T.trick('sto', 'Stoppie ' + Math.round(m) + ' m', m * 7, m); } }
      if (ride.slide > 0.5 && v > 6) L.slide += dt; else if (L.slide > 0) { const s = L.slide; L.slide = 0; if (s >= 0.6 && !ride.down) T.trick('slide', 'Glisse ' + s.toFixed(1) + ' s', s * 50, s); }
      if (ride.burn > 0.2) L.burn = ride.burn; else if (L.burn > 0) { const s = L.burn; L.burn = 0; S.burn = Math.max(S.burn, s); if (s >= 1.5) T.trick('burn', 'Burn ' + s.toFixed(1) + ' s', s * 22, s); }
      // close passes: a moving vehicle that goes from in front to behind, an arm's length away
      if (v > 9 && !ride.air) { const sx = Math.sin(ride.a), sz = Math.cos(ride.a), now = X.clock();
        for (const o of traffic.veh) { if (!o.on) continue; const dx = o.x - ride.x, dz = o.z - ride.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) { o.nmF = undefined; continue; } const f = dx * sx + dz * sz, l = dx * sz - dz * sx;
          if (o.nmF > 0 && f <= 0 && Math.abs(l) < o.wid / 2 + 1.25 && v - o.v * (Math.sin(o.a) * sx + Math.cos(o.a) * sz) > 5 && !(o.hitT > 0)) { S.near++; const side = Math.sign(l); T.trick('near', 'Frôlé !', 30 + v, 1); if (now - lastNear < 1.5 && side !== lastSide) { S.inter++; T.trick('inter', 'Interfile !', 70, 1); } lastNear = now; lastSide = side; }
          o.nmF = f; } }
      // flat out for three seconds
      if (v > 39) { fast += dt; if (fast > 3 && fastArmed) { fastArmed = false; T.trick('speed', 'Pointe à ' + Math.round(v * 3.6) + ' km/h', 60 + v, v); } } else { fast = 0; if (v < 30) fastArmed = true; }
    } else { L.wheelie = L.sto = L.slide = L.burn = 0; }
    if (T.t > 0 && !(ride.wh > 0.3 || ride.air)) { T.t -= dt; if (T.t <= 0) T.bank(); }
    if (T.chain) $('comboB').style.width = Math.max(0, Math.min(100, T.t / 4.5 * 100)) + '%';
  };
  return T;
}
