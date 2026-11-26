// Getting around without the bike: the metro, the taxi, and the three things on wheels hidden in the streets.
// To add a station or a hiding place: a line here; game/moves.js and game/gear.js read these tables.

// Metro stations of the map: [id, name, latitude, longitude] (the real ones; an entrance is put on the nearest pavement).
const STATIONS = [
  ['etoile', 'Charles de Gaulle – Étoile', 48.8744, 2.2958], ['georgev', 'George V', 48.8720, 2.3007], ['fdr', 'Franklin D. Roosevelt', 48.8690, 2.3095], ['concorde', 'Concorde', 48.8656, 2.3212],
  ['madeleine', 'Madeleine', 48.8700, 2.3245], ['miromesnil', 'Miromesnil', 48.8735, 2.3155], ['ternes', 'Ternes', 48.8782, 2.2985], ['monceau', 'Monceau', 48.8805, 2.3094],
  ['villiers', 'Villiers', 48.8813, 2.3157], ['wagram', 'Wagram', 48.8838, 2.3046], ['pereire', 'Pereire', 48.8848, 2.2977], ['champerret', 'Porte de Champerret', 48.8857, 2.2925],
  ['argentine', 'Argentine', 48.8756, 2.2896], ['maillot', 'Porte Maillot', 48.8778, 2.2823], ['sablons', 'Les Sablons', 48.8811, 2.2719], ['hugo', 'Victor Hugo', 48.8698, 2.2857],
  ['dauphine', 'Porte Dauphine', 48.8714, 2.2769], ['trocadero', 'Trocadéro', 48.8631, 2.2872], ['passy', 'Passy', 48.8575, 2.2858], ['birhakeim', 'Bir-Hakeim', 48.8539, 2.2893],
  ['alma', 'Alma – Marceau', 48.8646, 2.3011], ['invalides', 'Invalides', 48.8610, 2.3146], ['muette', 'La Muette', 48.8581, 2.2742], ['brochant', 'Brochant', 48.8906, 2.3200],
  ['ecole', 'École Militaire', 48.8549, 2.3064], ['levallois', 'Anatole France', 48.8922, 2.2852],
];
const LAT0 = 48.87378, LON0 = 2.29504, KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 110574;
export const METRO = STATIONS.map(([id, name, lat, lon]) => ({ id, name, x: (lon - LON0) * KX, z: -(lat - LAT0) * KZ }));
export const TICKET = 2;                                            // euros, whatever the distance

// The taxi: called from the phone's map once a waypoint is set. A fixed charge, then so much per 100 m of the way there.
export const TAXI = { base: 6, per100: 1.2 };
// A friend brings the player's bike to where he stands (from the phone, or on leaving the metro)
export const FETCH = 20;

// Things on wheels to find, then to ride on foot. v: top speed (m/s), acc: how fast it gets there, drag: how fast it slows by itself,
// at: about where it is hidden (it is put on the nearest pavement), hint: said in the guide.
export const GEAR = [
  { id: 'roller', name: 'les rollers', on: 'Chausser les rollers', label: 'Rollers', v: 8.6, acc: 4.2, drag: 0.9, lift: 0.07, at: [-520, 1380], hint: 'une paire de rollers traîne sur l’esplanade du Trocadéro' },
  { id: 'skate', name: 'le skate', on: 'Monter sur le skate', label: 'Skate', v: 7.4, acc: 3.4, drag: 0.7, lift: 0.11, at: [-41, 1790], hint: 'un skate oublié sous la tour Eiffel' },
  { id: 'trott', name: 'la trottinette', on: 'Prendre la trottinette', label: 'Trottinette', v: 8.0, acc: 5.0, drag: 1.3, lift: 0.1, at: [1030, -720], hint: 'une trottinette abandonnée au parc Monceau' },
];
