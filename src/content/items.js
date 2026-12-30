// What money buys. Upgrades: [key, label, what it does, ride factor it raises, gain per level, prices per level].
export const UPGRADES = [['b', 'Freins', 'Freinage plus mordant', 'kBrk', 0.16, [220, 480]], ['a', 'Moteur', 'Accélération plus franche', 'kAcc', 0.13, [260, 560]], ['g', 'Pneus', 'Plus d’angle, plus de marge au freinage', 'kGrip', 0.1, [200, 440]], ['c', 'Renforts', 'La moto encaisse mieux les chocs et les chutes', 'kTough', 0.1, [240, 520]]];
// Paint of the bike: [label, colour, price]. The last one is given for finishing chapter 5.
export const PAINTS = [['Origine', null, 0], ['Noir mat', 0x0e0f11, 150], ['Blanc alpin', 0xe6e6e2, 150], ['Rouge course', 0xa8150f, 200], ['Bleu nuit', 0x0f2a6b, 200], ['Vert anglais', 0x0e3a27, 250], ['Orange rallye', 0xd2560c, 250], ['Jaune chantier', 0xe9b90f, 250], ['Gris ciment', 0x6c7176, 300], ['Or de la Ronde', 0xa8842c, 0]];
// Ranks by experience.
export const LEVELS = [[0, 'Permis probatoire'], [150, 'Motard du dimanche'], [400, 'Habitué du bar'], [800, 'Pilier de la bande'], [1400, 'Figure du quartier'], [2200, 'Légende de l’Étoile'], [3400, 'Patron du pavé']];
// Jackets and helmets sold at the gear shop: [id, label, colour, price]
export const JACKETS = [['j0', 'Blouson noir', 0x23262b, 0], ['blouson', 'Blouson du club', 0x7a1420, 60], ['j2', 'Cuir fauve', 0x8a5a2c, 90], ['j3', 'Textile gris route', 0x5c6470, 70], ['j4', 'Fluo sécurité', 0xc8d82a, 50], ['j5', 'Bleu marine', 0x1d2a44, 80]];
export const HELMETS = [['h0', 'Casque blanc', 0xe9e9e4, 0], ['h1', 'Casque noir mat', 0x16171a, 80], ['h2', 'Casque rouge', 0xa8150f, 90], ['h3', 'Casque or', 0xb8922e, 150], ['h4', 'Casque bleu', 0x1f4fa8, 90]];
// Difficulty levels. time: factor on every countdown   par: factor on the time for a gold medal   rival / chase / police: m/s added to those who race or pursue
// dmg: factor on the damage the bike takes   fine: factor on fines and repair bills
export const DIFFS = [
  { name: 'Balade', text: 'Chronos larges, dégâts légers, police distraite. Pour découvrir.', time: 1, par: 1, rival: 0, chase: 0, police: 0, dmg: 0.5, fine: 0.6 },
  { name: 'Normal', text: 'Le jeu tel qu’il est pensé : il faut rouler pour de bon.', time: 0.8, par: 0.76, rival: 1.6, chase: 1.2, police: 1.5, dmg: 1, fine: 1 },
  { name: 'Casse-pipe', text: 'Chronos serrés, rivaux rapides, police tenace, la moindre chute coûte cher.', time: 0.68, par: 0.64, rival: 3, chase: 2.4, police: 3, dmg: 1.5, fine: 1.6 },
];

