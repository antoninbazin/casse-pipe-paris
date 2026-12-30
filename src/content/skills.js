// What the player becomes, and what his vehicles become. All of it is data: a skill, an upgrade or a price is one line here.
// Six skills, five levels each. One point per level of experience (lvOf), a few more given by the story.
export const SKILLS = [
  { k: 'pil', name: 'Pilotage', icon: '🏍', text: 'Plus d’adhérence, et il faut un choc plus fort pour te faire tomber.', at: n => '+' + n * 4 + ' % d’adhérence, chute à ' + Math.round((7 + n * 0.7) * 3.6) + ' km/h de choc' },
  { k: 'froid', name: 'Sang-froid', icon: '🧊', text: 'Le temps ralentit quand tu te concentres (C, ou le bouton SANG-FROID).', at: n => (n ? (2.6 + n * 1.1).toFixed(1).replace('.', ',') + ' s de concentration' : 'Un premier point pour l’apprendre') },
  { k: 'end', name: 'Endurance', icon: '❤', text: 'Plus de vie, plus de souffle, et tu te remets plus vite.', at: n => 100 + n * 14 + ' points de vie' },
  { k: 'force', name: 'Force', icon: '✊', text: 'Tes coups portent plus souvent double.', at: n => n * 18 + ' % de coups doubles' },
  { k: 'meca', name: 'Mécanique', icon: '🔧', text: 'Tout ce que tu conduis encaisse mieux et se répare pour moins cher.', at: n => '−' + n * 9 + ' % de dégâts, −' + n * 10 + ' % au garage' },
  { k: 'bag', name: 'Bagout', icon: '💬', text: 'Tu te fais mieux payer et tu paies moins d’amendes.', at: n => '+' + n * 6 + ' % sur les primes, −' + n * 8 + ' % d’amendes' },
];
export const SKILL_MAX = 5;
// experience needed for level n
export const xpOfLv = n => Math.round(30 * Math.pow(n, 1.55)), lvOf = xp => { let n = 0; while (n < 40 && xp >= xpOfLv(n + 1)) n++; return n; };
// Upgrades of the cars one owns: [key, label, what it does, prices per level]
export const CAR_UPS = [['a', 'Moteur', 'Accélération et reprise', [450, 1100, 2400]], ['b', 'Freins', 'Freinage plus court', [300, 750, 1600]], ['g', 'Pneus', 'Tenue de route', [280, 700, 1500]], ['c', 'Blindage', 'Encaisse les chocs, et les rend', [600, 1400, 3000]], ['n', 'Nitro', 'Maj (ou GAZ glissé vers le haut) : une poussée de trois secondes', [900, 1900]]];
// What a car costs with real papers (at the Hangar, at the wheel of it), and what a garage sells new.
export const PAPERS = { city: 500, hatch: 700, saloon: 1100, estate: 1100, suv: 1700, coupe: 1900, kangoo: 700, van: 900, taxi: 1200, police: 2800, sport: 4800, cabrio: 1900, retro: 1200, micro: 300, ev: 1900, limo: 2600, pickup: 1900, truck: 2600, benne: 4200, bus: 6500, ambul: 2300, poste: 800 };
export const SHOWROOM = [['hatch', 'Compacte', 1900], ['suv', 'Tout-terrain', 4200], ['coupe', 'Coupé', 5200], ['pickup', 'Pick-up', 4600], ['sport', 'Supercar', 14500]];
export const CAR_NAMES = { city: 'Citadine', hatch: 'Compacte', saloon: 'Berline', estate: 'Break', suv: 'Tout-terrain', coupe: 'Coupé', kangoo: 'Ludospace', van: 'Fourgon', taxi: 'Taxi', police: 'Ex-voiture de police', sport: 'Supercar', cabrio: 'Cabriolet', retro: 'Petite ancienne', micro: 'Sans permis', ev: 'Électrique', limo: 'Limousine', pickup: 'Pick-up', truck: 'Camion', benne: 'Benne à ordures', bus: 'Autobus', ambul: 'Ambulance', poste: 'Fourgonnette' };
