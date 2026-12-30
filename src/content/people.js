// Who speaks in the game (display names) and how they are dressed (jacket, trousers) when they appear in the street.
export const WHO = {
  anto: 'Anto', yoni: 'Yoni', ste: 'Ste', bri: 'Bri', mart: 'Mart', lele: 'Lélé', rival: 'Le Livreur',
  perv: 'La pervenche', gege: 'Gégé', bleu: 'Toi', adj: 'L’adjoint Paturel', comt: 'La Comtesse', tonio: 'Tonio', serveur: 'Le serveur', flic: 'Le brigadier', vendeur: 'Le vendeur', passant: 'Un passant', notaire: 'Le Notaire', gardien: 'Le gardien', collec: 'Le Collectionneur', cliente: 'La cliente', chauffeur: 'Le chauffeur', valmont: 'Valmont', vera: 'Vera', roche: 'La capitaine Roche', corb: 'Un Corbeau',
};
export const LOOK = {
  anto: [0x1d2a44, 0x16171a], yoni: [0xd96a1c, 0x2a3550], ste: [0x6b6f75, 0x141518], bri: [0x9c2228, 0x1f2a3d], mart: [0x5a2d6e, 0x141518], lele: [0x4a5a3a, 0x3a2c22],
  perv: [0x2a4f8f, 0x1b2233], gege: [0xc9b79a, 0x4b4f55], rival: [0xa6d21f, 0x141518], thief: [0x16171a, 0x16171a], adj: [0x2b2f3a, 0x2b2f3a], comt: [0xb03a6a, 0xe7e5df], tonio: [0xc0c4c8, 0x16171a],
  serveur: [0xe7e5df, 0x141518], flic: [0x1b2a5a, 0x1b2233], vendeur: [0x3f628f, 0x4b4f55], scoot: [0xa6d21f, 0x2b2b2e], notaire: [0x1c1c22, 0x1c1c22], gardien: [0x2a4f8f, 0x1b2233], collec: [0x8a5a2c, 0x2b2f3a], cliente: [0xd8427a, 0x8a8f96], chauffeur: [0x16171a, 0x3a3d42], valmont: [0x3a1052, 0x16171a], vera: [0x16171a, 0x1f2a3d], roche: [0x2b3a5a, 0x1b2233], corb: [0x101114, 0x101114],
};
// which body of the crowd (engine/people.js) plays whom; the others are drawn at random
export const BODY = { anto: 'm4', yoni: 'm1', ste: 'm3', bri: 'm2', mart: 'm1', lele: 'm6', rival: 'm2', perv: 'f3', gege: 'm4', adj: 'm5', comt: 'f1', tonio: 'm3', serveur: 'm5', flic: 'm1', vendeur: 'f1', notaire: 'm5', gardien: 'm2', collec: 'm4', cliente: 'f2', chauffeur: 'm3', valmont: 'm5', vera: 'f4', roche: 'f2', corb: 'm2' };
// The pilots a player can pick (jacket, trousers, helmet). The band's own outfits are among them, so each friend can ride as himself.
// Adding one is a line here; the multiplayer screen and the other players' games pick it up as plain colours.
export const CHARS = [
  { id: 'bleu', name: 'Le Bleu', top: 0x23262b, leg: 0x1f2a3d, helm: 0xe9e9e4 }, { id: 'anto', name: 'Anto', top: 0x1d2a44, leg: 0x16171a, helm: 0x2f5fb0 },
  { id: 'yoni', name: 'Yoni', top: 0xd96a1c, leg: 0x2a3550, helm: 0x16171a }, { id: 'ste', name: 'Ste', top: 0x6b6f75, leg: 0x141518, helm: 0xc9ccd1 },
  { id: 'bri', name: 'Bri', top: 0x9c2228, leg: 0x1f2a3d, helm: 0xb3262d }, { id: 'mart', name: 'Mart', top: 0x5a2d6e, leg: 0x141518, helm: 0xd9b23a },
  { id: 'lele', name: 'Lélé', top: 0x4a5a3a, leg: 0x3a2c22, helm: 0x55683f }, { id: 'jaune', name: 'Le Jaune', top: 0xe0b01c, leg: 0x2b2b2e, helm: 0x16171a },
];
// skin tones, as multipliers of the base skin colour (seen on foot)
export const TONES = [[1, 1, 1], [0.95, 0.9, 0.86], [0.8, 0.68, 0.58], [0.62, 0.48, 0.4], [0.45, 0.34, 0.28]];
