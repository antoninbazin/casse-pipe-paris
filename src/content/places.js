// Every place a mission or a shop can name. Each is pinned to a real street of the map:
//   key: [street, x, z]      the kerbside spot of that street closest to (x, z), in metres from the Arc (x east, z south)
//   key: [street, 'mid']     halfway along what the map holds of that street        key: [street, 'far']   its far end
// Street names are matched without accents or punctuation. To add a place, add a line here and use its key in a mission.
export const PLACES = {
  // --- around the Étoile (chapters 1 to 5, and the side jobs of the first game, which keep their old keys) ---
  qg: ['Rue Vernet', 195, 184], boutique: ['Rue de Tilsitt', -92, -139], nation: ['Avenue de Friedland', 204, -24], lavage: ['Rue Beaujon', 262, -154], republique: ['Rue Galilee', 288, 199],
  invalides: ['Avenue Kleber', -53, 120], briS: ['Avenue Kleber', -93, 198], briN: ['Avenue des Champs-Elysees', 259, 132], briE: ['Avenue de Wagram', 60, -115], montparnasse: ['Avenue Victor Hugo', -182, 120],
  pW: ['Avenue Victor Hugo', -264, 172], pN: ['Rue Anatole de la Forge', -180, -296], pS: ['Avenue des Portugais', -94, 297], pE: ['Rue Arsene Houssaye', 291, -49], porteOrleans: ['Avenue Marceau', 152, 263],
  peage: ['Rue du Dome', -261, 265], chantier: ['Avenue de Wagram', 128, -258], montmartre: ['Rue de Presbourg', 92, 140], batignolles: ['Avenue Mac-Mahon', -14, -128], javel: ['Rue de Tilsitt', -149, -78],
  belleville: ['Rue de Tilsitt', 136, -95], bercy: ['Rue Arsene Houssaye', 159, 70], alesia: ['Avenue Foch', -136, 21], trocadero: ['Rue la Perouse', -32, 250], opera: ['Avenue de la Grande Armee', -255, -116],
  pigalle: ['Rue Troyon', 27, -241], bastille: ['Avenue Foch', -237, 71], stmichel: ['Rue du General Lanrezac', -65, -294], oberkampf: ['Rue Lauriston', -197, 245], stBatignolles: ['Rue du General Lanrezac', -116, -208],
  stItalie: ['Rue de Presbourg', 24, 165], chatelet: ['Avenue Foch', -243, 0], italie: ['Rue Newton', 89, 293], denfert: ['Rue Galilee', 231, 259], stSous: ['Rue Beaujon', 165, -171], brico: ['Rue Anatole de la Forge', -227, -227],
  // --- the wider quarter (chapters 6 to 9, shops and terraces) ---
  gear: ['Avenue de la Grande Armee', 'mid'], maillot: ['Avenue de la Grande Armee', 'far'], ternes: ['Avenue des Ternes', 'mid'], ternesN: ['Avenue des Ternes', 'far'], pereire: ['Boulevard Pereire', 'mid'],
  courcelles: ['Boulevard de Courcelles', 'mid'], hoche: ['Avenue Hoche', 'far'], poncelet: ['Rue Poncelet', 'mid'], niel: ['Avenue Niel', 'mid'], stHonore: ['Rue du Faubourg Saint-Honore', 'mid'],
  berri: ['Rue de Berri', 'mid'], georgeV: ['Avenue George V', 'mid'], georgeVS: ['Avenue George V', 'far'], marbeuf: ['Rue Marbeuf', 'mid'], francois: ['Rue Francois Ier', 'mid'], pierre: ['Avenue Pierre Ier de Serbie', 'mid'],
  iena: ['Avenue d Iena', 'mid'], ienaS: ['Avenue d Iena', 'far'], etatsUnis: ['Place des Etats-Unis', 'mid'], boissiere: ['Rue Boissiere', 'mid'], kleberS: ['Avenue Kleber', 'far'],
  copernic: ['Rue Copernic', 'mid'], hugoW: ['Avenue Victor Hugo', 'far'], fochW: ['Avenue Foch', 'far'], fochM: ['Avenue Foch', -450, 60], acacias: ['Rue des Acacias', 'mid'], ferdinand: ['Rue Saint-Ferdinand', 'mid'],
  bassano: ['Rue de Bassano', 'mid'], washington: ['Rue Washington', 'mid'], champsE: ['Avenue des Champs-Elysees', 'far'], wagramN: ['Avenue de Wagram', 'far'], macmahonN: ['Avenue Mac-Mahon', 'far'],
  marceauS: ['Avenue Marceau', 'far'], friedlandE: ['Avenue de Friedland', 'far'], chaillot: ['Rue de Chaillot', 'mid'], lauristonS: ['Rue Lauriston', 'far'], carnot: ['Avenue Carnot', 'mid'],
  // --- across Paris, since the map reaches the Seine, the Concorde, the Bois and the Batignolles: long deliveries, far taxi fares, the long time trials.
  //     The numbers are the real positions; ('mid' and 'far' above are read on the quarter around the Étoile only, so the story stays where it was written.)
  concorde: ['Place de la Concorde', 1917, 905], royale: ['Rue Royale', 2020, 700], madeleine: ['Place de la Madeleine', 2100, 400], haussmann: ['Boulevard Haussmann', 1700, -100], rome: ['Rue de Rome', 2100, -400],
  marigny: ['Avenue de Marigny', 1500, 500], grandPalais: ['Avenue Winston Churchill', 1300, 900], almaPl: ['Place de l Alma', 440, 1100], newYork: ['Avenue de New York', 100, 1400], orsay: ['Quai d Orsay', 1450, 1250],
  tourEiffel: ['Quai Jacques Chirac', -41, 1640], bouvard: ['Avenue Joseph Bouvard', 250, 1900], rapp: ['Avenue Rapp', 500, 1500], kennedy: ['Avenue du President Kennedy', -500, 1900], passy: ['Rue de Passy', -1050, 1750],
  trocaPl: ['Place du Trocadero et du 11 Novembre 1918', -620, 1250], doumer: ['Avenue Paul Doumer', -700, 1350], mandel: ['Avenue Georges Mandel', -1100, 1150], muette: ['Rue de la Pompe', -1500, 1500], lannes: ['Boulevard Lannes', -1900, 1100],
  dauphine: ['Avenue Foch', -920, 180], pologne: ['Avenue de Pologne', -1700, 400], sablons: ['Boulevard Maillot', -1500, -500], neuilly: ['Avenue Charles de Gaulle', -1600, -900], pershing: ['Boulevard Pershing', -700, -900],
  champerret: ['Place de la Porte de Champerret', -300, -1500], levallois: ['Rue Anatole France', -800, -2000], wagramPl: ['Avenue de Wagram', 600, -1300], monceau: ['Boulevard de Courcelles', 1020, -650], villiers: ['Boulevard des Batignolles', 1600, -900],
  legendre: ['Rue Legendre', 1900, -1700], ternesPl: ['Place des Ternes', 253, -489],
};
// The places above that lie outside the first quarter: where a long delivery or a far taxi fare can end.
export const FAR = ['concorde', 'royale', 'madeleine', 'haussmann', 'rome', 'marigny', 'grandPalais', 'almaPl', 'newYork', 'orsay', 'tourEiffel', 'bouvard', 'rapp', 'kennedy', 'passy', 'trocaPl', 'doumer', 'mandel', 'muette', 'lannes', 'dauphine', 'pologne', 'sablons', 'neuilly', 'pershing', 'champerret', 'levallois', 'wagramPl', 'monceau', 'villiers', 'legendre'];
