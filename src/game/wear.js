// The state of the player's bike: every hit and every fall wears it down (G.hp, 100 to 0). A tired bike pulls less and smokes;
// at zero it limps home. Lélé repairs it at the garage, or on the spot for a call-out fee. Also: which bike is ridden (content/bikes.js).
import { PROFILE } from '../engine/ride.js';
import { BIKES } from '../content/bikes.js';

export function makeWear(X) {
  const { G, ride, bike } = X, W = {}; if (G.hp == null) G.hp = 100; if (!G.bikes) G.bikes = ['gt']; if (!G.bike) G.bike = 'gt';
  let warned = 100;
  W.bikeOf = id => BIKES.find(b => b.id === id) || BIKES[0]; W.current = () => W.bikeOf(G.bike);
  // called by tune(): the handling and the bodywork of the bike in use, and what its condition does to the engine
  W.apply = () => { const b = W.current(); ride.own = Object.assign({}, PROFILE.bike, b.prof);  ride.kDmg = 0.62 + 0.38 * Math.min(1, G.hp / 50); };
  // n: how hard (about 1 per m/s of impact). Nothing wears while another vehicle is driven.
  W.hurt = n => {
    if (X.drive.cur || n <= 0) return; const before = G.hp; G.hp = Math.max(0, G.hp - n * X.diff.dmg * (1 - 0.09 * X.sk('meca')) * (1 - 0.13 * (G.up.c || 0))); W.apply();
    for (const lim of [60, 35, 15, 0]) if (before > lim && G.hp <= lim && warned > lim) { warned = lim; X.say('lele', ['Ta moto commence à fatiguer. Passe au garage quand tu peux.', 'Elle fume, ta moto. Elle tire moins, aussi. Garage, rue de Tilsitt.', 'Encore un choc et elle te lâche. Je dis ça, je dis rien.', 'Voilà. Elle est en rade : 40 km/h maximum. Viens au garage, ou appelle-moi depuis ton téléphone.'][[60, 35, 15, 0].indexOf(lim)], 5200); }
  };
  W.cost = () => Math.round((100 - G.hp) * 2.4 * X.diff.fine * (1 - 0.1 * X.sk('meca')));
  W.repair = extra => { const c = W.cost() + (extra || 0); if (G.hp >= 100) return 'ok'; if (G.money < c) return 'money'; G.money -= c; G.hp = 100; warned = 100; W.apply(); X.audio.play('cash'); X.save(); return 'done'; };
  W.smoke = () => (X.drive.cur ? 0 : G.hp < 40 ? (40 - G.hp) / 40 : 0);
  W.tick = dt => { if (G.hp <= 0 && !X.drive.cur && !X.foot.on && ride.v > 11.5) ride.v = Math.max(11.5, ride.v - dt * 9); };
  return W;
}
