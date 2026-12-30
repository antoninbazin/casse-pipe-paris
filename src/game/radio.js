// The radio of the cars (and of the helmet): a station is a mood of the synthesiser; between two pieces, somebody reads the news.
import { STATIONS, FLASH } from '../content/gta.js';
export function makeRadio(X) {
  const { G, audio } = X, R = { i: 0 }; let t = 60, was = false;
  R.set = (i, quiet) => { R.i = (i + STATIONS.length) % STATIONS.length; G.radio = R.i; const s = STATIONS[R.i]; audio.radio && audio.radio(X.drive.cur || G.radioHelmet ? s.id : null); if (!quiet) X.say(null, s.id ? 'Radio : ' + s.name + ' (' + s.tag + ').' : 'Radio coupée.', 1800, { quiet: true }); };
  R.next = () => { if (X.foot.on) return; if (!X.drive.cur) G.radioHelmet = 1; R.set(R.i + 1); if (!STATIONS[R.i].id) G.radioHelmet = 0; };
  R.label = () => { const s = STATIONS[R.i]; return s.id ? '♫ ' + s.name : '♫ Radio'; };
  R.tick = (dt, playing) => { const on = playing && (!!X.drive.cur || (!!G.radioHelmet && !X.foot.on)); if (on !== was) { was = on; if (on && !R.i && X.drive.cur) R.i = G.radio || 1 + Math.floor(Math.random() * (STATIONS.length - 1)); audio.radio && audio.radio(on ? STATIONS[R.i].id : null); } if (on && STATIONS[R.i].id && (t -= dt) <= 0) { t = 90 + Math.random() * 80; if (!X.missions.M) X.say(null, '📻 ' + FLASH[Math.floor(Math.random() * FLASH.length)], 5200, { quiet: true }); } };
  return R;
}
