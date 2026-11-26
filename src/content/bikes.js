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
];
