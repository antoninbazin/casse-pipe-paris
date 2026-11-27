// Jobs and challenges that are always there, each with five levels that get harder and pay more. They appear as teal halos
// on the map once the career has reached their chapter. A level won opens the next; the fifth can be replayed for the record.
//   { id, at: place of the halo, title, from: who offers it, chap: first chapter it shows in, icon, make(lv, tools) -> { brief, reward, steps(ctx), tod, wx } }
// lv goes from 0 to 4; ctx.pick(list) draws a place at random. Steps are written exactly like those of a mission.
import { FAR } from './places.js';
export const DEST = ['maillot', 'ternes', 'pereire', 'courcelles', 'hoche', 'poncelet', 'niel', 'stHonore', 'berri', 'georgeV', 'marbeuf', 'francois', 'pierre', 'iena', 'etatsUnis', 'boissiere', 'kleberS', 'copernic', 'hugoW', 'fochW', 'fochM', 'acacias', 'ferdinand', 'bassano', 'washington', 'champsE', 'wagramN', 'macmahonN', 'marceauS', 'friedlandE', 'chaillot', 'lauristonS', 'carnot'];
const others = (ctx, n, not) => { const out = []; let guard = 0; while (out.length < n && guard++ < 200) { const k = ctx.pick(DEST); if (k !== not && k !== out[out.length - 1]) out.push(k); } return out; };
export const ACTS = [
  { id: 'coursier', at: 'marbeuf', title: 'Coursier express', from: 'vendeur', chap: 1, icon: '✉',
    make: lv => ({ reward: 80 + lv * 45, brief: (3 + lv) + ' plis à livrer, le chrono repart à chaque adresse. ' + ['Tranquille pour commencer.', 'Un peu moins de marge.', 'Il va falloir couper dans la circulation.', 'Aucun feu ne t’attendra.', 'Tournée du patron : pas une seconde à perdre.'][lv],
      steps: ctx => others(ctx, 3 + lv, 'marbeuf').map((k, i, a) => ({ to: k, text: 'Pli ' + (i + 1) + '/' + a.length, hold: 0.5, timed: [1.12, 1.02, 0.94, 0.87, 0.8][lv] })) }) },
  { id: 'taxi', at: 'maillot', title: 'Taxi-moto', from: 'gege', chap: 1, icon: '☗',
    make: lv => ({ reward: 90 + lv * 50 + (lv ? 70 : 0), brief: (2 + (lv > 1 ? 1 : 0) + (lv > 3 ? 1 : 0)) + ' clients à déposer sans les secouer, et sans traîner. Plus le niveau monte, plus ils sont pressés et fragiles.' + (lv ? ' Le dernier va loin : une vraie course à travers Paris.' : ''),
      steps: ctx => { const n = 2 + (lv > 1 ? 1 : 0) + (lv > 3 ? 1 : 0), d = others(ctx, n * 2, 'maillot'), out = []; if (lv) d[n * 2 - 1] = ctx.pick(FAR);          /* from the second level on, the last fare crosses town */ for (let i = 0; i < n; i++) { if (i) out.push({ to: d[i * 2], text: 'Client suivant ' + (i + 1) + '/' + n, hold: 1, timed: 1.3 - lv * 0.06 }); out.push({ to: d[i * 2 + 1], text: 'Déposer le client ' + (i + 1) + '/' + n, hold: 1, timed: 1.3 - lv * 0.08, pax: { who: 'Le client', warn: '« Doucement ! »', fail: 'Il est descendu en marche. Zéro étoile.' } }); } return out; } }) },
  { id: 'stunt', at: 'carnot', title: 'Défi figures', from: 'mart', chap: 1, icon: '✦',
    make: lv => ([
      { reward: 90, brief: 'Une roue arrière de 25 mètres. Maintiens la touche Maj (ou glisse le pouce vers le haut sur GAZ) en gardant du gaz, relâche avant de te retourner.', steps: () => [{ stunt: { wheelie: 25 }, limit: 120, text: 'Une roue arrière de 25 mètres' }] },
      { reward: 140, brief: 'Frôle six véhicules qui roulent, en une minute et demie. Passe près, vite, sans toucher.', steps: () => [{ stunt: { near: 6 }, limit: 90, text: 'Frôler 6 véhicules en mouvement' }] },
      { reward: 190, brief: 'Un saut de 10 mètres depuis un tremplin de chantier (les triangles de la carte).', steps: () => [{ stunt: { air: 10 }, limit: 240, text: 'Un saut de 10 mètres' }] },
      { reward: 260, brief: '900 points de style en deux minutes : enchaîne les figures sans tomber, le combo multiplie tout.', steps: () => [{ stunt: { score: 900 }, limit: 120, text: '900 points de style' }] },
      { reward: 360, brief: 'Le grand numéro : une roue arrière de 120 mètres, puis 2 000 points de style.', steps: () => [{ stunt: { wheelie: 120 }, limit: 200, text: 'Une roue arrière de 120 mètres' }, { stunt: { score: 2000 }, limit: 200, text: '2 000 points de style' }] }][lv]) },
  { id: 'run', at: 'fochW', title: 'Run de l’avenue', from: 'tonio', chap: 2, icon: '⚑',
    make: lv => ({ reward: 110 + lv * 60, tod: lv > 1 ? 'night' : null, brief: 'Course contre ' + ['un pilote de Tonio', 'deux pilotes', 'deux pilotes, de nuit', 'trois pilotes, de nuit', 'Tonio et ses deux meilleurs, de nuit'][lv] + '. Deux manches à travers le quartier.',
      steps: ctx => { const d = others(ctx, 2, 'fochW'), n = [1, 2, 2, 3, 3][lv], pace = 11.4 + lv * 0.85; return [{ to: d[0], race: n, pace, text: 'Première manche' }, { to: d[1], race: n, pace: pace + 0.4, text: 'Deuxième manche' }]; } }) },
  { id: 'velo', at: 'hoche', title: 'Vélo-cargo', from: 'rival', chap: 2, icon: '⚙',
    make: lv => ({ reward: 70 + lv * 40, brief: (3 + (lv > 2 ? 1 : 0)) + ' paniers à livrer à vélo. Pas de moteur : tout est dans la trajectoire. Le chrono se resserre à chaque niveau.',
      steps: ctx => others(ctx, 3 + (lv > 2 ? 1 : 0), 'hoche').map((k, i, a) => ({ to: k, veh: 'velo', text: 'À vélo : panier ' + (i + 1) + '/' + a.length, hold: 0.5, timed: 2.5 - lv * 0.17 })) }) },
  { id: 'convoi', at: 'pereire', title: 'Convoyage', from: 'lele', chap: 3, icon: '⛟',
    make: lv => ({ reward: 120 + lv * 55, wx: lv === 3 ? 1 : 0, tod: lv === 4 ? 'night' : null, brief: 'Livrer la voiture d’un client à son adresse, sans une rayure' + ['.', ', et dans les temps.', ' : un seul choc toléré.', ', sous la pluie.', ', de nuit, zéro choc.'][lv],
      steps: ctx => { const d = others(ctx, 1, 'pereire'); return [{ to: d[0], veh: 'car', fragile: [3, 2, 1, 1, 0][lv], fragName: 'Carrosserie', fragFail: 'Le client a fait le tour de sa voiture. Deux fois. Il ne paiera pas.', timed: 1.5 - lv * 0.1, text: 'En voiture : livrer chez le client', hold: 1 }]; } }) },
  { id: 'demenage', at: 'courcelles', title: 'Déménagement', from: 'comt', chap: 3, icon: '▣',
    make: lv => ({ reward: 130 + lv * 60, brief: 'Un chargement fragile à déplacer en camionnette, en ' + (2 + (lv > 1 ? 1 : 0)) + ' arrêts. Freine tôt, tourne large : tout ce qui est derrière toi glisse.',
      steps: ctx => others(ctx, 2 + (lv > 1 ? 1 : 0), 'courcelles').map((k, i, a) => ({ to: k, veh: 'van', timed: 1.7 - lv * 0.1, pax: { who: 'Le chargement', warn: 'Ça glisse à l’arrière !', fail: 'Un grand bruit de vaisselle. Le chargement est en miettes.' }, text: 'En camionnette : arrêt ' + (i + 1) + '/' + a.length, hold: 1.5 })) }) },
];
// What can happen in the street while riding around (game/events.js draws one from time to time, a white halo not far ahead).
//   { id, title, from, chap, make(ctx) -> { brief, reward, steps } }
export const EVENTS = [
  { id: 'voleur', title: 'Au voleur !', from: 'passant', make: () => ({ reward: 110, brief: 'Un scooter vient d’arracher un sac ! Rattrape-le et colle-lui au train jusqu’à ce qu’il lâche prise.', steps: ctx => [{ catch: { v: 12.5 + ctx.rng() * 2 }, text: 'Rattraper le voleur et rester à moins de 6 mètres de lui' }] }) },
  { id: 'colis', title: 'Colis en vrac', from: 'vendeur', make: () => ({ reward: 70, brief: 'La porte de ma camionnette s’est ouverte ! Mes colis sont partout sur la chaussée. Ramasse-les avant qu’une voiture ne roule dessus.', steps: () => [{ collect: 5, item: 'Colis', limit: 70, text: 'Ramasser les 5 colis tombés sur la chaussée' }] }) },
  { id: 'touriste', title: 'Touriste perdu', from: 'passant', make: ctx => ({ reward: 90, brief: 'Excusez-moi ! Mon train part dans cinq minutes et je ne trouve plus rien dans cette ville. Vous pouvez me déposer ?', steps: () => [{ to: ctx.pick(DEST), pax: { who: 'Le touriste', warn: '« Oh là là ! »', fail: 'Il préfère rater son train que finir le trajet.' }, timed: 1.15, text: 'Déposer le touriste à temps', hold: 1 }] }) },
  { id: 'braquage', title: 'Coups de feu !', from: 'passant', fx: 'shots', make: () => ({ reward: 220, brief: 'Ça tire devant la bijouterie ! Ils sont partis sur un scooter avec le sac. La police arrive, mais pas assez vite : colle-leur au train.', steps: ctx => [{ catch: { v: 13.5 + ctx.rng() * 2 }, text: 'Rattraper les braqueurs et rester à moins de 6 mètres d’eux' }] }) },
  { id: 'tournage', title: 'Silence, on tourne', from: 'Le réalisateur', make: () => ({ reward: 120, brief: 'Coupez ! Notre cascadeur a mangé des huîtres. Toi, avec la moto : traverse le plan sur la roue arrière, quarante mètres, et on garde la prise.', steps: () => [{ stunt: { wheelie: 40 }, limit: 60, text: 'Traverser le plan sur la roue arrière : 40 mètres' }] }) },
  { id: 'chien', title: 'Chien perdu', from: 'passant', make: () => ({ reward: 90, brief: 'Mon chien a filé derrière un pigeon ! Il s’appelle Radar, il a peur des motos et il adore les recoins. Vous voulez bien regarder ?', steps: () => [{ foot: true, search: 3, text: 'À pied : fouiller les recoins pour retrouver le chien', limit: 150 }] }) },
  { id: 'liasse', title: 'Le sac éventré', from: 'vendeur', make: () => ({ reward: 60, brief: 'Ma recette de la semaine ! Le sac s’est ouvert sur la chaussée. Ramasse tout avant que les passants ne se servent, je te laisse un billet sur dix.', steps: () => [{ collect: 8, item: 'Liasse', limit: 60, text: 'Ramasser les 8 liasses éparpillées sur la chaussée' }] }) },
  { id: 'defi', title: 'Défi au feu rouge', from: 'tonio', make: ctx => ({ reward: 100, brief: 'Un pilote s’arrête à ta hauteur et fait hurler son moteur. Le premier arrivé garde la mise.', steps: () => [{ to: ctx.pick(DEST), race: 1, pace: 12.4 + ctx.rng() * 1.6, text: 'Sprint : arriver avant lui' }] }) },
];

// One generated job in two that carries something ends across town, at one of the far places: a long course, better paid.
// (h: a number drawn from the job's seed. The jobs themselves come from content/v1.js, which is generated and left alone.)
export function longCourse(def, h) {
  if (def.long !== undefined) return def; def.long = false; const st = def.build();
  if (st.length !== 2 || !st[1].to || !(st[1].fragile || st[1].pax || st[1].minv || st[1].maxv) || h % 2) return def;
  const to = FAR[(h >>> 1) % FAR.length], build = def.build, what = def.title.includes(' : ') ? def.title.slice(def.title.indexOf(' : ') + 3) : '';
  return Object.assign(def, { long: true, title: 'Longue course' + (what && what.length < 40 ? ' : ' + what : ''), tags: (def.tags || []).concat('Longue course'), reward: Math.round(def.reward * 1.8 / 10) * 10,
    brief: def.brief + ' Et ce n’est pas la porte à côté : c’est à l’autre bout de la carte. Ça paie en conséquence.', build() { const s = build.call(this); s[1].to = to; return s; } });
}
