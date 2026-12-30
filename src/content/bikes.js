// The bikes sold at the dealer (generic models, invented names). `prof` overrides the base handling of engine/ride.js (PROFILE.bike);
// `model` names the machine drawn (engine/moto.js: MODELS).
// The workshop's upgrades (brakes, engine, tyres) apply to whichever bike is ridden. To add one: a line here.
export const BIKES = [
  { id: 'gt', model: 'gt', name: 'La Routière', price: 0, text: 'Ta première grosse. Deux valises, une bulle et une patience d’ange.', prof: {} },
  { id: 'scoot', model: 'scoot', name: 'Le Frelon 125', price: 900, text: 'Léger et vif, pas rapide. Se faufile partout, pardonne tout. Ne lève pas la roue.', prof: { acc: 5.6, top: 31, grip: 7.6, yaw: 1.55, roll: 4.4, gears: 3, wheelie: 0 } },
  { id: 'road', model: 'roadster', name: 'Le Roadster', price: 1900, text: 'Rien d’inutile : un moteur, un guidon large. Plus nerveux, bascule d’un angle à l’autre sans réfléchir.', prof: { acc: 8.6, top: 53, grip: 7.9, roll: 3.6 } },
  { id: 'trail', model: 'trail', name: 'Le Trail', price: 2600, text: 'Haut sur pattes. Encaisse les trottoirs et les tremplins, se moque de la pluie.', prof: { acc: 7.8, top: 47, grip: 7.6, roll: 3.5, rain: 0.5, land: 1.35 } },
  { id: 'motard', model: 'motard', name: 'Le Supermot’', price: 2900, text: 'Une moto de cross chaussée en pneus de route. Haute, légère, joueuse : lève la roue pour un rien et glisse sur commande.', prof: { acc: 8.9, top: 44, grip: 7.7, roll: 4.2, yaw: 1.3, land: 1.3 } },
  { id: 'custom', model: 'custom', name: 'Le Custom', price: 3400, text: 'Bas, long, lourd. Un couple de tracteur, des virages de paquebot. Le roi du burn.', prof: { acc: 7.4, top: 46, grip: 6.5, roll: 2.3, yaw: 1.05, wheelie: 0 } },
  { id: 'sport', model: 'sport', name: 'La Sportive', price: 5200, text: 'Deux cent quarante chrono. Freine tard, accélère fort, ne pardonne rien.', prof: { acc: 10.4, top: 67, grip: 8.7, roll: 3.3 } },
  { id: 'maxi', model: 'maxi', name: 'Le Maxi 560', price: 3900, text: 'Un scooter qui se prend pour une moto, et qui n’a pas tout à fait tort. Coffre, bulle, reprises de bus en retard.', prof: { acc: 7.0, top: 47, grip: 7.7, yaw: 1.35, roll: 3.4, gears: 1, wheelie: 0 } },
  { id: 'volt', model: 'volt', name: 'La Volt', price: 5900, text: 'Pas de vitesses, pas de bruit, pas de pitié. Le couple arrive avant l’idée.', prof: { acc: 11.2, top: 50, grip: 8.1, roll: 3.5, gears: 1 } },
  { id: 'aventure', model: 'aventure', name: 'La Grand Raid', price: 6400, text: 'Réservoir pour traverser un désert, réglée pour traverser le XVIIe. Monte les trottoirs sans prévenir.', prof: { acc: 8.4, top: 56, grip: 7.9, roll: 3.2, rain: 0.45, land: 1.5 } },
  { id: 'bagger', model: 'bagger', name: 'Le Bagger', price: 7200, text: 'Un canapé avec un V2 dedans. Les sacoches ferment à clé, le regard des passants non.', prof: { acc: 7.8, top: 50, grip: 6.7, roll: 2.2, yaw: 1.0, wheelie: 0 } },
  { id: 'fighter', model: 'fighter', name: 'La Fighter V4', price: 8900, text: 'Une sportive à qui on a arraché le carénage et la politesse. Ailerons de série, sang-froid en option.', prof: { acc: 11.4, top: 65, grip: 8.6, roll: 3.8 } },
  // --- collector machines (rare: 1): sold by every dealer under « Pièces de collection », dear on purpose. Each has its own model in engine/moto.js.
  { id: 'retro', model: 'retro', name: 'Le Bourdon 58', price: 5400, rare: 1, text: 'Un scooter d’avant ta naissance, refait à neuf. Lent, bruyant, et tout le monde se retourne sur son passage.', prof: { acc: 5.9, top: 33, grip: 7.7, yaw: 1.6, roll: 4.5, gears: 3, wheelie: 0 } },
  { id: 'cafe', model: 'cafe', name: 'La Café Racer 69', price: 6800, rare: 1, text: 'Bracelets, roues à rayons, selle monoplace. On roule couché dessus, et on s’arrête au café pour qu’on la regarde.', prof: { acc: 9.3, top: 57, grip: 8.1, roll: 3.7 } },
  { id: 'bobber', model: 'bobber', name: 'Le Bobber', price: 7600, rare: 1, text: 'Tout ce qui ne sert pas à avancer a été scié. Reste un gros pneu, un gros moteur et un petit siège.', prof: { acc: 8.0, top: 48, grip: 6.7, roll: 2.6, yaw: 1.1, wheelie: 0 } },
  { id: 'scrambler', model: 'scrambler', name: 'Le Scrambler', price: 8200, rare: 1, text: 'Une ancienne de course tout-terrain. Saute les trottoirs en riant, tient debout sous la pluie.', prof: { acc: 8.5, top: 47, grip: 7.8, roll: 4.0, yaw: 1.25, land: 1.4, rain: 0.6 } },
  { id: 'flattrack', model: 'flattrack', name: 'La Dirt 45', price: 9400, rare: 1, text: 'Une moto d’ovale en terre battue, homologuée on ne sait comment. Tourne à gauche même quand on ne lui demande rien.', prof: { acc: 9.4, top: 52, grip: 7.9, roll: 4.1, yaw: 1.35, land: 1.3 } },
  { id: 'endurance', model: 'endurance', name: 'La Longue Nuit', price: 12500, rare: 1, text: 'Une machine d’endurance à la retraite. La plus rapide du catalogue, et de loin la plus chère.', prof: { acc: 11.0, top: 72, grip: 8.9, roll: 3.2 } },
];
// --- the twenty machines that sleep in the streets of Paris (street: about where each is parked). They are not for sale: they are found,
//     and taken on foot (game/rares.js). Each is one of the models above in a livery of its own, a little sharper than the shop's.
//     id, name, model, paint, second colour, finish, rims, seat, accessories, [x, z] in metres from the Arc, where it is (said on the phone's map)
const STREET = [
  ['s01', 'La Comète', 'sport', 0xe8621a, 0x16171a, 'metal', 0xa8842c, 0x121214, { screen: 1, can: 1 }, [1890, 870], 'place de la Concorde'],
  ['s02', 'Le Fantôme', 'roadster', 0xeeeeea, 0xeeeeea, 'mat', 0xeeeeea, 0x8a8f96, { can: 1 }, [2100, 420], 'à la Madeleine'],
  ['s03', 'La Vipère', 'sport', 0xc8e619, 0x16171a, 'brillant', 0x16171a, 0x121214, { screen: 1 }, [1300, 900], 'devant le Grand Palais'],
  ['s04', 'Le Corbeau', 'custom', 0x16171a, 0x16171a, 'mat', 0x16171a, 0x16171a, {}, [440, 1100], 'place de l’Alma'],
  ['s05', 'La Dame de fer', 'gt', 0x8a5a2c, 0x3a3d42, 'metal', 0x8a5a2c, 0x2a1c12, { screen: 2, cases: 1 }, [-41, 1640], 'au pied de la tour Eiffel'],
  ['s06', 'Le Mistral', 'trail', 0x1b4fd6, 0xeeeeea, 'brillant', 0xa8842c, 0x121214, { screen: 2, guards: 1, crash: 1 }, [250, 1900], 'au Champ-de-Mars'],
  ['s07', 'Le Maréchal', 'custom', 0x7a1420, 0xc9b79a, 'brillant', 0xb9bcc0, 0x3a2c22, { screen: 1 }, [1450, 1300], 'aux Invalides'],
  ['s08', 'La Louve', 'roadster', 0x3a3d42, 0xb3261e, 'metal', 0xb3261e, 0x121214, { crash: 1, can: 1 }, [-620, 1250], 'au Trocadéro'],
  ['s09', 'Le Bolide', 'motard', 0xb3261e, 0xd9a514, 'brillant', 0xd9a514, 0x121214, { guards: 1, can: 1 }, [-1050, 1750], 'rue de Passy'],
  ['s10', 'La Sirène', 'scoot', 0x1f8f8a, 0xeeeeea, 'metal', 0xeeeeea, 0xc9b79a, { screen: 1, top: 1 }, [-500, 1900], 'près du pont de Bir-Hakeim'],
  ['s11', 'Le Phénix', 'sport', 0xb3261e, 0xa8842c, 'metal', 0xa8842c, 0x121214, { screen: 1, can: 1 }, [-1500, 1500], 'à la Muette'],
  ['s12', 'La Sylve', 'trail', 0x0e3a27, 0x55683f, 'mat', 0x16171a, 0x3a2c22, { screen: 1, guards: 1, crash: 1, cases: 1 }, [-1900, 1100], 'le long du bois de Boulogne'],
  ['s13', 'Le Baron', 'gt', 0x0f2a6b, 0xc9b79a, 'brillant', 0xb9bcc0, 0x3a2c22, { screen: 2, cases: 1, top: 1 }, [-920, 180], 'porte Dauphine'],
  ['s14', 'L’Éclair', 'cafe', 0xd9a514, 0x16171a, 'brillant', 0x16171a, 0x121214, { can: 1 }, [-1500, -500], 'aux Sablons'],
  ['s15', 'La Duchesse', 'retro', 0xd8427a, 0xeeeeea, 'brillant', 0xeeeeea, 0xeeeeea, { screen: 1 }, [-1600, -900], 'à Neuilly'],
  ['s16', 'Le Pirate', 'bobber', 0x16171a, 0xb3261e, 'mat', 0xb3261e, 0x16171a, {}, [-300, -1500], 'porte de Champerret'],
  ['s17', 'La Luciole', 'scoot', 0xc8e619, 0x16171a, 'brillant', 0x16171a, 0x121214, { top: 1 }, [-800, -2000], 'à Levallois'],
  ['s18', 'Le Sphinx', 'scrambler', 0xc9b79a, 0x16171a, 'mat', 0x16171a, 0x8a5a2c, { guards: 1 }, [600, -1300], 'place de Wagram'],
  ['s19', 'La Bourrasque', 'motard', 0xeeeeea, 0x1b4fd6, 'brillant', 0x1b4fd6, 0x121214, { guards: 1 }, [1020, -650], 'au parc Monceau'],
  ['s20', 'L’Hirondelle', 'roadster', 0x0f2a6b, 0xeeeeea, 'metal', 0xeeeeea, 0x121214, { can: 1 }, [1900, -1700], 'aux Batignolles'],
];
for (const [id, name, model, paint, paint2, finish, rim, seat, parts, street, where] of STREET) {
  const base = BIKES.find(b => b.model === model), p = Object.assign({ acc: 7.2, top: 50 }, base.prof);
  BIKES.push({ id, model, name, price: 0, street, where, text: 'Trouvée ' + where + '. ' + base.text, look: { paint, paint2, finish, rim, seat, parts }, prof: Object.assign({}, base.prof, { acc: Math.round(p.acc * 106) / 100, top: Math.round(p.top * 1.05) }) });
}
export const RARES = BIKES.filter(b => b.street), COLLECTOR = BIKES.filter(b => b.rare);
