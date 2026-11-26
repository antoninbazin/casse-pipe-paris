// The career, part three: chapters 10 to 12, the road to the south. These missions use the newest kinds of steps:
// a vehicle lent for the job (veh: 'van' | 'car' | 'velo' | 'moto'), figures to pull off (stunt), speed cameras to trigger (flash),
// the hour and the weather (tod: 'night' | 'dusk' | 'gold', wx: rain from 0 to 1). See src/game/steps.js for every field.
const BAR = 'Bar Le Casse-Pipe', GAR = 'Garage de Lélé';
const m = (id, chap, title, from, reward, brief, win, steps, more) => Object.assign({ id, chap, title, from, reward, brief, win, story: 1, build: () => steps() }, more);
const PIANO = { who: 'Le piano', warn: 'Le piano glisse ! Doucement dans les virages et au freinage.', fail: 'Le piano a traversé la cloison de la camionnette. La Comtesse te regarde longtemps, sans rien dire.' };
export const STORY3 = [
  // ---------- 10. Cap au sud ----------
  m('c10_camion', 9, 'La camionnette de Gégé', 'lele', 420, 'Pour descendre à Perpignan, il nous faut une assistance. Gégé prête sa camionnette, garée aux Ternes depuis 2011. Va la chercher et ramène-la au garage. Elle n’a « presque » plus de freins : anticipe.', 'Elle roule. Elle freine, disons, par conviction. Je m’en occupe.', () => [
    { to: 'ternes', name: 'Chez Gégé, aux Ternes', text: 'Rejoindre Gégé place des Ternes', hold: 1, talk: { who: 'gege', say: ['Les clés sont sur le pneu avant. Enfin, elles y étaient en 2011.', 'Elle tire un peu à droite. Et à gauche. Tu verras, on s’y fait.'] } },
    { to: 'boutique', name: GAR, veh: 'van', fragile: 2, fragName: 'Camionnette', fragFail: 'Trois chocs : le pare-chocs est resté rue de Tilsitt. Gégé ne prête plus rien.', text: 'En camionnette : la ramener au garage de Lélé sans la cabosser', hold: 1 },
    { to: 'boutique', name: GAR, foot: true, door: true, text: 'À pied : rendre les clés à Lélé', talk: { who: 'lele', say: ['Tu l’as ramenée entière ? Entière-entière ?', 'Bon. Neuf cents kilomètres avec ça. On a fait pire. Je crois.'] } }]),
  m('c10_demenage', 9, 'Le piano de la Comtesse', 'comt', 520, 'Mon petit, puisque vous avez une camionnette : mon piano doit aller à l’annexe de la mairie pour le concert de soutien. C’est un demi-queue. Il a connu deux guerres, il ne connaîtra pas un dos-d’âne.', 'Pas une fausse note. Vous conduisez mieux que mon chauffeur, ce qui n’est pas difficile.', () => [
    { to: 'fochM', name: 'Chez la Comtesse, avenue Foch', text: 'Rejoindre l’hôtel de la Comtesse, avenue Foch', hold: 1 },
    { to: 'etatsUnis', name: 'Annexe de la mairie', veh: 'van', pax: PIANO, timed: 1.7, text: 'En camionnette : livrer le piano à l’annexe, tout en douceur', hold: 1.5 },
    { to: 'fochM', name: 'Chez la Comtesse', veh: 'van', timed: 1.4, text: 'Rapporter les sangles avenue Foch avant la fermeture de la grille', hold: 1 }]),
  m('c10_nuit', 9, 'Taxi de nuit', 'yoni', 480, 'La caisse du voyage est à sec. Cette nuit, on fait taxi-moto à la porte Maillot : trois courses, des clients pressés, des pourboires si tu ne les secoues pas. Phare allumé, et gaffe aux flaques de lumière : entre deux, on ne voit rien.', 'Trois courses, trois pourboires. Tu vois que tu peux rouler propre quand tu veux.', () => [
    { to: 'maillot', name: 'Station de la porte Maillot', text: 'De nuit : rejoindre la station de taxis, porte Maillot', hold: 1 },
    { to: 'georgeV', name: 'Café George', pax: { who: 'Le client', warn: '« Jeune homme, j’ai dîné ! »', fail: 'Il est descendu au feu, tout pâle. Pas de pourboire, pas de course.' }, timed: 1.35, text: 'Première course : avenue George V', hold: 1 },
    { to: 'champsE', name: 'Champs-Élysées', text: 'Une cliente attend en bas des Champs', hold: 1, timed: 1.3 },
    { to: 'pereire', name: 'Boulevard Pereire', pax: { who: 'La cliente', warn: '« Mon chignon ! »', fail: 'Elle a fini à pied, en notant ta plaque.' }, timed: 1.25, text: 'Deuxième course : boulevard Pereire', hold: 1 },
    { to: 'ternes', name: 'Place des Ternes', text: 'Dernier client aux Ternes', hold: 1, timed: 1.3 },
    { to: 'iena', name: 'Avenue d’Iéna', pax: { who: 'Le client', warn: '« Je vais être malade. »', fail: 'Il a été malade. Dans ton casque de rechange.' }, timed: 1.2, text: 'Troisième course : avenue d’Iéna, il a un train', hold: 1 }], { tod: 'night' }),
  m('c10_affiche', 9, 'La photo officielle', 'mart', 540, 'Il nous faut une affiche pour le voyage. J’ai eu une idée, écoute : la plus belle photo de moto, nette, en pleine vitesse, c’est le radar de l’avenue Foch qui la prend. Passe devant à plus de 110. L’amende, c’est le prix du tirage.', 'Regarde-moi ce cadrage. Et ils l’envoient à domicile ! Service public, mon gars.', () => [
    { to: 'qg', name: BAR, text: 'Passer au bar écouter l’idée de Mart', hold: 1, talk: { who: 'mart', say: ['Non, attends, celle-là elle est vraiment bien.', 'Tu passes devant le radar, tu souris. Enfin, sous le casque, mais tu souris quand même.'] } },
    { flash: { kmh: 110, radar: 0 }, text: 'Te faire flasher à plus de 110 km/h par le radar de l’avenue Foch' },
    { to: 'qg', name: BAR, text: 'Rentrer au bar : la photo arrive par courrier', hold: 1 }]),
  m('c10_velo', 9, 'Le pari du Livreur', 'rival', 460, 'Vous partez en vacances, les gros cubes ? Alors pendant ce temps le quartier est à moi. Sauf si tu me bats à ma manière : à vélo, deux paniers à livrer. Pas de moteur. On verra ce que tu as dans les jambes.', 'D’accord. Tu pédales. Je garde le quartier propre jusqu’à votre retour. Parole de livreur.', () => [
    { to: 'poncelet', name: 'Rue Poncelet', text: 'Rejoindre le Livreur rue Poncelet', hold: 1 },
    { to: 'hoche', name: 'Avenue Hoche', veh: 'velo', race: 1, pace: 5.5, rival: 'velo', text: 'À vélo : livrer avenue Hoche avant le Livreur' },
    { to: 'ternes', name: 'Place des Ternes', veh: 'velo', race: 1, pace: 5.9, rival: 'velo', text: 'Deuxième panier : place des Ternes, toujours avant lui' },
    { to: 'poncelet', name: 'Rue Poncelet', veh: 'velo', timed: 2.4, text: 'Rapporter le vélo rue Poncelet', hold: 1 }]),

  // ---------- 11. Coups durs ----------
  m('c11_pluie', 10, 'Premier jour de pluie', 'lele', 440, 'Il pleut, et la camionnette n’a toujours pas de freins. Mes plaquettes sont arrivées chez Motard & Cie. Va les chercher. Sous la pluie on freine tôt, droit, et on ne penche pas comme un sourd. Une chute et elles finissent dans le caniveau.', 'Sèches et entières. Toi, en revanche, tu goutteras dehors.', () => [
    { to: 'gear', name: 'Motard & Cie', text: 'Sous la pluie : rouler jusqu’à Motard & Cie, avenue de la Grande Armée', hold: 1 },
    { to: 'gear', name: 'Motard & Cie', foot: true, door: true, buy: { shop: 'gear', item: 'plaquettes' }, text: 'À pied : prendre les plaquettes au comptoir' },
    { to: 'boutique', name: GAR, timed: 1.35, fragile: 1, fragName: 'Plaquettes', fragFail: 'Le carton a fini dans le caniveau. Les plaquettes aussi.', text: 'Les rapporter au garage avant la fermeture, sans chute', hold: 1 }], { wx: 1 }),
  m('c11_filature', 10, 'La moto de Bri', 'bri', 620, 'On m’a volé ma moto. Devant le bar. CETTE NUIT. Quatre-vingt mille kilomètres ensemble ! Un voisin a vu une voiture tourner trois fois dans la rue. Retrouve-la, suis-la, et ramène-moi ma bécane.', 'Elle est rayée ? Montre. Non, ça, c’était déjà là. Merci. Je ne pleure pas, c’est la pluie.', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre Bri devant le bar', hold: 1, talk: { who: 'bri', say: ['Elle était LÀ. Juste là. Il reste la tache d’huile.', 'Le voisin dit : une voiture sombre, qui roule doucement. Ils repèrent, ces gens-là.'] } },
    { tail: 32, text: 'De nuit : filer la voiture des voleurs sans te faire repérer' },
    { to: 'lauristonS', name: 'Le box des voleurs', foot: true, hidden: true, quiet: 2.2, quietFail: 'Tes bottes ont résonné dans toute la cour. Ils ont baissé le rideau.', text: 'À pied et au pas : approcher du box, du côté de la rue Lauriston', hold: 1.2 },
    { veh: 'moto', chase: 'gang', text: 'Tu as la moto de Bri. Ils démarrent : sème-les !' },
    { to: 'qg', name: BAR, veh: 'moto', text: 'Ramener la moto de Bri au bar', hold: 1 }], { tod: 'night', wx: 0.5 }),
  m('c11_tonio', 10, 'Tonio lève la roue', 'tonio', 560, 'Alors comme ça, le Casse-Pipe part faire du tourisme ? Avant de jouer les voyageurs, montre que tu sais tenir une moto. Une roue arrière de quarante mètres devant ma terrasse. Après, on court.', 'Quarante mètres. J’ai compté trente-huit, mais je suis beau joueur. Bonne route, le touriste.', () => [
    { to: 'georgeV', name: 'Café George', text: 'Rejoindre Tonio en terrasse, avenue George V', hold: 1, talk: { who: 'tonio', say: ['Assieds-toi. Non, reste debout, ça ne durera pas.', 'Roue arrière : tu tires sur le guidon en gardant du gaz. Trop longtemps, tu te retournes. C’est tout l’art.'] } },
    { stunt: { wheelie: 40 }, limit: 120, text: 'Une roue arrière de 40 mètres' },
    { to: 'fochW', name: 'Bout de l’avenue Foch', race: 2, pace: 12.6, text: 'Course : le premier au bout de l’avenue Foch' }]),
  m('c11_radar', 10, 'Opération sourire', 'yoni', 600, 'Paturel a fait poser des radars partout « pour le calme ». En vrai, c’est pour financer sa zone piétonne. Lélé a vissé sur ta moto la plaque de sa voiture de fonction. Fais-toi flasher par trois radars, à plus de 90. Les amendes, c’est lui qui les reçoit.', 'Trois avis de contravention au nom de l’adjoint au calme. On les encadre au-dessus du flipper.', () => [
    { to: 'boutique', name: GAR, text: 'Passer au garage : Lélé change ta plaque', hold: 1.5 },
    { flash: { kmh: 90, n: 3 }, limit: 300, noFine: true, text: 'Te faire flasher par trois radars différents, à plus de 90 km/h' },
    { to: 'boutique', name: GAR, text: 'Rendre la plaque à Lélé avant qu’on la cherche', hold: 1, timed: 1.3 }]),
  m('c11_saut', 10, 'Les tremplins de Mart', 'mart', 580, 'Pour la fête de départ, je veux du spectacle. J’ai repéré des tremplins de chantier dans le quartier, ils sont sur ta carte. Saute de trois d’entre eux, puis fais-moi un vrai saut : treize mètres. Je filme.', 'Treize mètres ! Sur la vidéo on dirait vingt. On dira vingt.', () => [
    { to: 'carnot', name: 'Avenue Carnot', text: 'Rejoindre Mart avenue Carnot', hold: 1 },
    { stunt: { ramps: 3 }, limit: 360, text: 'Sauter de trois tremplins différents (les triangles de la carte)' },
    { stunt: { air: 13 }, limit: 200, text: 'Un saut d’au moins 13 mètres : prends de l’élan' },
    { to: 'qg', name: BAR, text: 'Rentrer au bar montrer la vidéo', hold: 1 }]),

  // ---------- 12. Le grand départ ----------
  m('c12_plein', 11, 'Le plein pour neuf', 'ste', 520, 'On part dimanche. Prends la camionnette et fais la tournée : les sandwichs à la boulangerie de Friedland, les bidons à la station Beaujon, les cartes à la Maison de la Presse. Et ne traîne pas, la boulangère ferme tôt.', 'Tout y est. À Perpignan on dira que c’est moi qui ai tout organisé. C’est presque vrai.', () => [
    { to: 'qg', name: BAR, text: 'Prendre la liste de Ste au bar', hold: 1 },
    { to: 'nation', name: 'Boulangerie de Friedland', veh: 'van', timed: 1.45, text: 'En camionnette : les sandwichs, boulangerie de Friedland', hold: 1.5 },
    { to: 'lavage', name: 'Station Beaujon', veh: 'van', timed: 1.4, text: 'Les bidons d’essence, station Beaujon', hold: 1.5 },
    { to: 'ternes', name: 'Maison de la Presse', veh: 'van', timed: 1.4, text: 'Les cartes routières, aux Ternes', hold: 1.5 },
    { to: 'qg', name: BAR, veh: 'van', timed: 1.5, pax: { who: 'Le chargement', warn: 'Les bidons se promènent à l’arrière !', fail: 'Un bidon s’est ouvert sur les sandwichs. Neuf jambon-essence.' }, text: 'Rentrer au bar sans rien renverser', hold: 1 }]),
  m('c12_show', 11, 'Le spectacle du samedi', 'mart', 640, 'Tout le quartier vient dire au revoir. Il leur faut du spectacle : frôle, lève la roue, glisse, saute, enchaîne. Mille deux cents points de style, puis un burn devant le bar pour le final. Frein et gaz en même temps, à l’arrêt.', 'Ils en redemandent. La Comtesse a crié « bis ». La Comtesse !', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre la foule devant le bar', hold: 1 },
    { stunt: { score: 1200 }, limit: 200, text: 'Faire le spectacle : 1 200 points de style' },
    { to: 'qg', name: BAR, text: 'Revenir devant le bar pour le final', pass: true },
    { stunt: { burn: 3 }, limit: 60, text: 'Le final : un burn de 3 secondes (frein + gaz à l’arrêt)' }]),
  m('c12_tonio', 11, 'La revanche de Tonio', 'tonio', 700, 'Dernière nuit à Paris, le touriste. Mes deux meilleurs pilotes et moi, contre toi : de la porte Maillot au bas des Champs. Si tu perds, tu me laisses ta place dans le cortège.', 'Bon. Tu pars devant, c’est mérité. Dis bonjour à la mer pour moi.', () => [
    { to: 'maillot', name: 'Porte Maillot', text: 'De nuit : rejoindre Tonio porte Maillot', hold: 1 },
    { to: 'champsE', name: 'Bas des Champs-Élysées', race: 3, pace: 13.8, text: 'Course : de la porte Maillot au bas des Champs, par l’Étoile' }], { tod: 'night' }),
  m('c12_depart', 11, 'Cap sur Perpignan', 'anto', 900, 'C’est l’heure. Neuf motos, une camionnette, et tout le quartier sur le trottoir. Tu ouvres le cortège : un dernier passage par les Champs, le tour de l’Étoile, la Grande Armée, et on sort par la porte Maillot. Pas de chute : ils nous regardent.', 'Regarde dans ton rétro. Ils sont tous là. Allez : plein sud.', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre la bande devant le bar', hold: 1, talk: { who: 'anto', say: ['Tu te souviens du soir où tu es arrivé ? Tu ne savais même pas où te garer.', 'Aujourd’hui c’est toi qui ouvres la route. Doucement en ville. Après… on verra.'] } },
    { to: 'briN', name: 'Champs-Élysées', wing: true, pass: true, maxv: 15, maxvFail: 'Trop vite : le cortège s’est coupé en deux au premier feu.', text: 'Ouvrir le cortège jusqu’aux Champs, à moins de 55 km/h' },
    { to: 'alesia', name: 'Avenue Foch', wing: true, pass: true, fragile: 1, fragName: 'Le cortège', fragFail: 'Une chute en tête de cortège, devant tout le quartier. On repart demain. Peut-être.', text: 'Le tour de l’Étoile, puis l’avenue Foch' },
    { to: 'opera', name: 'Avenue de la Grande Armée', wing: true, pass: true, fragile: 1, fragName: 'Le cortège', fragFail: 'Une chute en tête de cortège, devant tout le quartier.', text: 'Remonter vers la Grande Armée' },
    { to: 'maillot', name: 'Porte Maillot', wing: true, fragile: 1, fragName: 'Le cortège', fragFail: 'Si près du but. On repart demain.', text: 'Porte Maillot : la route du sud commence là', hold: 1 }], { tod: 'gold' }),
];
