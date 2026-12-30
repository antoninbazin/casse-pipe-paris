// The open city: jobs that come with a vehicle, businesses and homes to buy, the export yard, places to take off from. Data only; the rules are in
// src/game/law.js, jobs.js, biz.js and sky.js.

/* What one can do for a living at the wheel of a vehicle of the street (game/jobs.js).
   on: the models that give the job   go: how the button calls it   sp: metres per second the clock allows   pay: base and per 100 m   lines: what is said */
export const JOBS = {
  taxi: { on: ['taxi'], name: 'Taxi', go: 'Prendre des clients', sp: 8.6, base: 14, per: 3.4, pick: 'Prends le client', drop: 'Dépose le client', who: 'client', lines: ['« Gare Saint-Lazare, et ne prenez pas par les Champs. »', '« Vous connaissez un raccourci ? Moi non plus. »', '« Je suis en retard depuis 1998. »', '« Votre radio, là, c’est pour rire ? »', '« Doucement, j’ai une quiche sur les genoux. »'] },
  ambul: { on: ['ambul'], name: 'Ambulance', go: 'Prendre les urgences', sp: 10.2, base: 30, per: 4, pick: 'Va chercher le blessé', drop: 'Conduis-le à l’hôpital, sans le secouer', who: 'blessé', care: true, to: 'hopital', lines: ['« Je suis tombé dans l’escalier. Deux fois. »', '« C’est mon doigt. Enfin, c’était. »', '« Un pigeon. Ne me demandez pas. »', '« J’ai voulu réparer le grille-pain. »'] },
  patrol: { on: ['police'], name: 'Patrouille', go: 'Jouer au policier', sp: 0, base: 90, per: 0, hunt: true, lines: ['« Suspect en scooter, il a volé un camembert. »', '« Un livreur a grillé quatorze feux. Rattrape-le. »', '« Sac à main arraché. Le voleur n’aime pas les virages. »', '« Il a insulté un cheval de la Garde. C’est grave. »'] },
  colis: { on: ['van', 'kangoo', 'poste', 'truck'], name: 'Colis', go: 'Livrer des colis', sp: 7.8, base: 16, per: 2.8, drop: 'Livre le colis', lines: ['« Laissez-le chez le voisin. Le voisin, c’est vous ? »', '« C’est écrit fragile. En petit. »', '« Enfin ! Je l’attends depuis mon divorce. »', '« Signez là. Et là. Et là aussi. »'] },
  repas: { on: ['scoot', 'scootL', 'scootP', 'velo'], name: 'Repas', go: 'Livrer des repas', sp: 8.2, base: 9, per: 2.6, pick: 'Récupère la commande', drop: 'Livre pendant que c’est chaud', lines: ['« Il manque la sauce. Il manque toujours la sauce. »', '« Troisième étage, l’ascenseur est en deuil. »', '« Vous avez croqué dedans ? »', '« Une étoile. Pour l’accueil. »'] },
  bus: { on: ['bus'], name: 'Ligne 52', go: 'Faire la ligne 52', sp: 6.4, base: 26, per: 2.4, drop: 'Arrêt suivant', line: true, lines: ['« Bonjour » a dit un passager. Un seul.', 'Une poussette, deux valises, un accordéon.', 'Quelqu’un demande si c’est bien le 73.', 'Le bus sent le poulet rôti. Personne ne sait pourquoi.'] },
  benne: { on: ['benne'], name: 'Ramassage', go: 'Ramasser les poubelles', sp: 6.2, base: 18, per: 1.8, drop: 'Ramasse les poubelles', near: true, lines: ['Un sapin. En juin.', 'Une armoire normande, dans un bac jaune.', 'Le voisin du dessus applaudit.', 'Quelqu’un a jeté un piano droit.'] },
  star: { on: ['limo', 'cabrio', 'sport'], name: 'Chauffeur privé', go: 'Conduire des vedettes', sp: 9.4, base: 40, per: 4.6, pick: 'Passe prendre la vedette', drop: 'Dépose-la, sans une rayure', care: true, who: 'vedette', lines: ['« Pas de photos. Enfin si, mais de ce côté. »', '« Mon chien voyage devant. »', '« Vous m’avez reconnue ? Non ? Regardez mieux. »', '« Faites le tour deux fois, ils ne m’ont pas vue. »'] },
};
// kind of vehicle driven -> the job it gives
export const jobFor = key => Object.keys(JOBS).find(k => JOBS[k].on.includes(key)) || null;

/* Businesses: they earn money while the game is played, up to a full till (cap minutes), and the money waits there. Three levels.
   { id, place (content/places.js), name, sign, price, rate: euros a minute, up: what each improvement is } */
export const BUSINESS = [
  { id: 'kiosque', place: 'briE', name: 'Kiosque à journaux', sign: ['PRESSE', '#1f4a34', '#f2efe8'], price: 900, rate: 9, up: ['Vendre des glaces', 'Vendre des tours Eiffel clignotantes'], tale: 'Trois journaux, douze magazines, et des tours Eiffel en porte-clés. Surtout des tours Eiffel.' },
  { id: 'laverie', place: 'poncelet', name: 'Laverie des Ternes', sign: ['LAVERIE', '#1c3f66', '#f2efe8'], price: 2200, rate: 20, up: ['Machines de 18 kilos', 'Ouvrir la nuit'], tale: 'Des chaussettes seules, des secrets, et une machine numéro 4 qui mange les pièces.' },
  { id: 'crepe', place: 'trocaPl', name: 'Crêperie du Trocadéro', sign: ['CRÊPES', '#7a4a16', '#fff3d6'], price: 3800, rate: 34, up: ['Deuxième plaque', 'La crêpe à 19 euros'], tale: 'Vue sur la tour, beurre demi-sel, prix en or massif.' },
  { id: 'lavauto', place: 'champerret', name: 'Lavage auto du périph', sign: ['LAVAGE AUTO', '#123a5a', '#ffe36e'], price: 5600, rate: 48, up: ['Cire à chaud', 'Aspirateur géant'], tale: 'Ici, on lave aussi les plaques. Surtout les plaques.' },
  { id: 'theatre', place: 'monceau', name: 'Théâtre de poche', sign: ['THÉÂTRE', '#5a1418', '#f1d9a0'], price: 9000, rate: 74, up: ['Des fauteuils qui ne grincent pas', 'Une vedette du petit écran'], tale: 'Quarante-huit places, dont douze derrière un poteau.' },
  { id: 'billard', place: 'legendre', name: 'Billard des Batignolles', sign: ['BILLARD', '#123524', '#f1d9a0'], price: 12500, rate: 98, up: ['Fléchettes', 'Tournoi du jeudi'], tale: 'Six tables, un juke-box, et un type qui dort sur la septième.' },
  { id: 'peniche', place: 'newYork', name: 'La péniche dansante', sign: ['PÉNICHE', '#2b2f63', '#ff9ad5'], price: 21000, rate: 155, up: ['Un vrai DJ', 'Le pont supérieur'], tale: 'Une boîte de nuit qui flotte. Les voisins sont des canards, ils ne se plaignent jamais.' },
  { id: 'palace', place: 'georgeV', name: 'Palace Bellerive', sign: ['PALACE BELLERIVE', '#14161a', '#d8b04a'], price: 48000, rate: 330, up: ['Le spa', 'La suite royale'], tale: 'Cent dix chambres, un portier qui te vouvoie, et un petit déjeuner au prix d’une moto.' },
];
export const CAP = 14;          // minutes of takings a till can hold
export const UPS = [0.7, 1.6];  // what the two improvements cost, as a share of the price; each adds 60 % to the takings

// Homes: sleep there, change, look after the bike, let the police forget you. { id, place, name, price, tale }
export const HOMES = [
  { id: 'chambre', place: 'ferdinand', name: 'Chambre de bonne', price: 1500, tale: 'Sixième sans ascenseur, neuf mètres carrés, une lucarne. À ce prix-là, la lucarne est en option.' },
  { id: 'loft', place: 'hoche', name: 'Loft de l’avenue Hoche', price: 16000, tale: 'Des poutres, un canapé plus long que ta moto, et un garage au rez-de-chaussée.' },
  { id: 'hotel', place: 'mandel', name: 'Hôtel particulier', price: 65000, tale: 'Douze pièces, un jardin, un majordome qui s’appelle Régis. Il ne fait pas la moto.' },
];

/* The yard that ships cars abroad: a list of models wanted, each worth its price in cash. A full list pays a bonus and a new one is drawn. */
export const EXPORT = { place: 'levallois', name: 'Le Hangar', bonus: 4500, price: { city: 300, hatch: 340, saloon: 460, estate: 420, suv: 620, ev: 780, coupe: 980, kangoo: 380, van: 520, taxi: 640, police: 1900, sport: 2600, cabrio: 1150, retro: 1500, micro: 280, limo: 2100, pickup: 760, truck: 1250, ambul: 1400, poste: 700, benne: 1700, bus: 2300 },
  names: { city: 'Citadine', hatch: 'Compacte', saloon: 'Berline', estate: 'Break', suv: 'SUV', ev: 'Électrique', coupe: 'Coupé', kangoo: 'Ludospace', van: 'Fourgon', taxi: 'Taxi', police: 'Voiture de police', sport: 'Supercar', cabrio: 'Cabriolet', retro: 'Voiture ancienne', micro: 'Sans permis', limo: 'Grande limousine', pickup: 'Pick-up', truck: 'Camion', ambul: 'Ambulance', poste: 'Voiture de la poste', benne: 'Camion-benne', bus: 'Bus' } };

// Where one can go up (game/sky.js). Heights in metres.
export const TOWER = { x: -41, z: 1704, y: 281, fee: 18, half: 6.7 }, ARC = { y: 50, fee: 12, x: 0, z: 0 }, HELIPORT = { fee: 160, name: 'Héliport du Champ-de-Mars', near: [250, 1890] }, HELIPORT2 = { fee: 160, name: 'Héliport de la porte Dauphine', near: [-1150, 180] };
// the rings painted on the ground that a parachutist aims at: { id, name, x, z }
export const DROPS = [{ id: 'mars', name: 'Champ-de-Mars', x: 215, z: 1960 }, { id: 'troca', name: 'Jardins du Trocadéro', x: -330, z: 1400 }, { id: 'iena', name: 'Pont d’Iéna', x: -120, z: 1580 }];

// The radio of the cars and of the helmet: stations are moods of the synthesiser (audio/music.js), news are read between two pieces.
export const STATIONS = [{ id: null, name: 'Radio coupée' }, { id: 'house', name: 'Périph FM', tag: 'électro' }, { id: 'jazz', name: 'Radio Comptoir', tag: 'jazz' }, { id: 'lofi', name: 'Onde nocturne', tag: 'lo-fi' }, { id: 'rock', name: 'Selle Rock', tag: 'rock' }, { id: 'disco', name: 'Boule à facettes', tag: 'disco' }];
export const FLASH = ['Périph FM : bouchon porte Maillot. Rien de neuf, donc.', 'Radio Comptoir : le café passe à trois euros. Émotion au zinc.', 'Onde nocturne : un homme cherche son scooter depuis mardi. On pense à lui.', 'Selle Rock : la mairie annonce une piste cyclable sur la piste cyclable.', 'Boule à facettes : météo du week-end, averses de pigeons.', 'Flash : une moto aurait été vue sur la roue arrière. Témoins ravis.', 'Trafic : un camion de fromage renversé avenue Foch. Évitez, ou venez avec du pain.'];

// Where one wakes up after an arrest or a bad fall
export const STATION = 'pershing', HOSPITAL = 'wagramPl';
