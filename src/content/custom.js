// Personalisation: what can be chosen for the bike, the outfit and the rider. Colours are free; a finish, an accessory, a kind of helmet,
// jacket or bag is bought once (accessories: once per bike). To add a choice: a line here (and, for a new shape, its drawing in engine/).
export const PALETTE = [['Noir', 0x16171a], ['Anthracite', 0x3a3d42], ['Gris route', 0x8a8f96], ['Blanc', 0xeeeeea], ['Rouge', 0xb3261e], ['Bordeaux', 0x7a1420], ['Orange', 0xe8621a], ['Jaune', 0xd9a514], ['Fluo', 0xc8e619], ['Vert anglais', 0x0e3a27], ['Kaki', 0x55683f], ['Turquoise', 0x1f8f8a], ['Bleu roi', 0x1b4fd6], ['Bleu nuit', 0x0f2a6b], ['Violet', 0x5a2d6e], ['Rose', 0xd8427a], ['Fauve', 0x8a5a2c], ['Sable', 0xc9b79a]];
export const FINISH = [['brillant', 'Brillant', 0], ['mat', 'Mat', 150], ['metal', 'Chromé', 300]];
// accessories: key, label, price, choices (two-state when absent)
export const PARTS = [['screen', 'Bulle', 70, ['Sans', 'Courte', 'Haute']], ['cases', 'Valises', 180], ['top', 'Top-case', 120], ['guards', 'Protège-mains', 60], ['crash', 'Pare-carters', 90], ['can', 'Échappement court', 220]];
export const HELMS = [['integral', 'Intégral', 0], ['jet', 'Jet', 60], ['cross', 'Cross', 90]];
export const COATS = [['cuir', 'Blouson cuir', 0], ['textile', 'Veste textile', 70], ['hoodie', 'Sweat à capuche', 40], ['gilet', 'Gilet fluo', 30]];
export const PACKS = [['none', 'Rien', 0], ['sac', 'Sac à dos', 30], ['cube', 'Sac de livraison', 50]];
export const BUILDS = [['fin', 'Fin'], ['moyen', 'Moyen'], ['costaud', 'Costaud']], HEIGHTS = [[0.94, 'Petit'], [1, 'Moyen'], [1.06, 'Grand']];
export const SKINS = [0xd9a27e, 0xce926c, 0xae6e49, 0x874e32, 0x623723], VISORS = [['Fumée', 0x0b0d10], ['Miroir', 0x8fa3b5], ['Or', 0xa8842c], ['Bleue', 0x1b3fa8]];
export const MODEL_IDS = ['gt', 'roadster', 'sport', 'trail', 'custom', 'scoot', 'motard', 'retro', 'cafe', 'bobber', 'scrambler', 'endurance', 'aventure', 'fighter', 'bagger', 'volt', 'maxi', 'flattrack'];          // the order is what the other players receive: only ever add at the end
