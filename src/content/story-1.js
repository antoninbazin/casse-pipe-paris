// The career, part one: five chapters around the Étoile. Missions mix riding with things done on foot.
// The fields a step can carry are documented in src/game/steps.js.
const BAR = 'Bar Le Casse-Pipe', GAR = 'Garage de Lélé';
const m = (id, chap, title, from, reward, brief, win, steps) => ({ id, chap, title, from, reward, brief, win, story: 1, build: () => steps() });
export const STORY1 = [
  m('c1_qg', 0, 'Premier soir au QG', 'anto', 60, 'Le bar s’appelle Le Casse-Pipe, rue Vernet. Gare-toi devant, descends de moto et viens te présenter. On ne mord pas. Enfin, pas Yoni le lundi.', 'Bienvenue chez les casse-pipe. Demain, on te trouve un vrai boulot.', () => [
    { to: 'qg', name: BAR, text: 'Rouler jusqu’au bar, rue Vernet', hold: 1, done: 'Béquille. Maintenant, descends de moto (touche F ou bouton À pied).' },
    { to: 'qg', name: BAR, foot: true, door: true, text: 'À pied : rejoindre Anto devant le bar', talk: { who: 'anto', say: ['Alors c’est toi, le Bleu ? Belle machine. Trop propre, mais belle.', 'Ici on a une règle : le dernier arrivé paie sa tournée. Et une deuxième : on ne laisse jamais un pote en galère.'], ask: ['Tu roules pour quoi, toi ?', [['Pour les copains et la route', 1, 'Bonne réponse. Assieds-toi.'], ['Pour aller plus vite que les autres', 0, 'Mauvaise table. Réessaie.'], ['Pour la terrasse', 1, 'Honnête. Ça me va.']]] } }]),
  m('c1_cles', 0, 'Les clés de Lélé', 'lele', 80, 'J’ai perdu les clés du SUV avenue Kléber en sortant le chien. Trois trucs : le trousseau, le bip et le porte-clés du garage. Cherche à pied, moi j’ai mal au dos.', 'Si tu cherches un garagiste, tu en as un. Si tu cherches un SUV, non.', () => [
    { to: 'invalides', text: 'Rouler avenue Kléber', hold: 1 },
    { to: 'invalides', foot: true, search: 3, item: 'Trouvaille', text: 'À pied : fouiller le trottoir (3 objets)' },
    { to: 'boutique', name: GAR, text: 'Rapporter le tout au garage, rue de Tilsitt', hold: 2, actor: 'lele', done: 'Même le porte-clés ! Tu es un saint.' }]),
  m('c1_croissants', 0, 'La tournée du matin', 'bri', 90, 'Réunion au QG à 8 h. Sans croissants, Yoni devient ingérable. Boulangerie avenue de Friedland, puis retour au bar. Ils sont fragiles et le temps tourne.', 'Encore tièdes. Le Bleu est validé pour les missions de confiance.', () => [
    { to: 'nation', name: 'Boulangerie', text: 'Filer à la boulangerie, avenue de Friedland', hold: 1, timed: 1.5 },
    { to: 'nation', name: 'Boulangerie', foot: true, door: true, text: 'À pied : prendre la commande au comptoir', hold: 2, holdText: 'Douze croissants, six pains au chocolat. Tenez-les droit.' },
    { to: 'qg', name: BAR, text: 'Livrer au QG sans rien écraser', fragile: 3, fragName: 'Croissants', fragFail: 'De la chapelure. Tu livres de la chapelure.', timed: 1.4, hold: 1 },
    { to: 'qg', name: BAR, foot: true, door: true, npc: 'yoni', text: 'À pied : poser le sac devant Yoni', hold: 1 }]),
  m('c1_photo', 0, 'La photo de famille', 'ste', 100, 'Ma mère veut une photo de Paris pour le frigo. L’Arc de Triomphe, bien cadré, depuis les Champs. Tu descends de moto, tu vises l’Arc, tu déclenches.', 'Elle a pleuré. Puis elle a demandé pourquoi on ne te voit pas dessus.', () => [
    { to: 'briN', text: 'Rouler sur les Champs-Élysées', hold: 1 },
    { to: 'briN', foot: true, photo: true, text: 'À pied : viser l’Arc de Triomphe et prendre la photo' },
    { to: 'etoile', text: 'Faire un passage place de l’Étoile', pass: true },
    { to: 'qg', name: BAR, text: 'Klaxonner trois fois devant le bar', honk: 3 }]),

  m('c2_vase', 1, 'Le vase de la tante', 'ste', 130, 'Ma tante vend un vase à un antiquaire de la rue Galilée. Trois kilos de porcelaine sur ton top-case. Deux chocs maximum, et il ferme tôt.', 'Vendu. Ma tante t’invite à déjeuner, ce qui est une menace.', () => [
    { to: 'montparnasse', text: 'Récupérer le vase, avenue Victor Hugo', hold: 1 },
    { to: 'montparnasse', foot: true, door: true, text: 'À pied : monter chercher le carton', hold: 2 },
    { to: 'republique', name: 'Antiquaire', text: 'Livrer rue Galilée sans rien heurter', fragile: 2, fragName: 'Vase', fragFail: 'Le vase est devenu un puzzle.', timed: 1.25, hold: 1 },
    { to: 'republique', name: 'Antiquaire', foot: true, door: true, text: 'À pied : remettre le carton à l’antiquaire', talk: { who: 'gege', say: ['L’antiquaire soulève le papier bulle, regarde, repose.', '« Intact. Votre ami disait que vous conduisiez comme un livreur de pizzas. Il exagérait. »'] } }]),
  m('c2_mart', 1, 'Mart a trop dansé', 'mart', 140, 'Je suis au bar de la rue Troyon. Je ne conduis pas, j’ai dit que je ne conduisais pas. Viens me chercher et roule en douceur, j’ai l’estomac en travaux.', 'Tu es un prince. Je te revaudrai ça dès que le plafond arrête de tourner.', () => [
    { to: 'pigalle', text: 'Aller chercher Mart, rue Troyon', hold: 1 },
    { to: 'pigalle', foot: true, door: true, text: 'À pied : récupérer Mart devant le bar', talk: { who: 'mart', say: ['Le Bleu ! Mon chauffeur ! Tu es beau comme un camion.'], ask: ['Il veut conduire. Tu réponds :', [['Tu montes derrière et tu te tiens', 1, 'Oui chef.'], ['Vas-y, prends le guidon', 0, 'Non. Non, non, non.']]] } },
    { to: 'briS', text: 'Le ramener avenue Kléber, tout en douceur', pax: { who: 'Mart', warn: 'Doucement… ça remonte.', fail: 'Mart a redécoré ton blouson.' }, maxv: 13, maxvFail: 'Trop vite pour l’estomac de Mart.', hold: 2 }]),
  m('c2_filature', 1, 'La camionnette blanche', 'bri', 160, 'On m’a volé mon top-case. Un véhicule tourne dans le quartier depuis ce matin. Suis-le sans te faire voir, on verra où il dépose.', 'Mon top-case, et celui de trois voisins. Tu viens d’ouvrir une agence de détective.', () => [
    { to: 'etoile', text: 'Rejoindre la place de l’Étoile', pass: true },
    { to: 'etoile', text: 'Filer un véhicule sans te faire repérer', tail: 35 },
    { to: 'stSous', text: 'Ils ont déchargé rue Beaujon. Vas-y.', hold: 1 },
    { to: 'stSous', foot: true, search: 2, item: 'Top-case', text: 'À pied : retrouver les top-cases volés (2)' },
    { to: 'boutique', name: GAR, text: 'Tout rapporter au garage', hold: 2, actor: 'bri' }]),
  m('c2_essence', 1, 'Panne sèche', 'yoni', 170, 'Je suis en rade avenue de Wagram. Jauge cassée, orgueil intact. Passe à la station rue Beaujon, prends un jerrican et ne le renverse pas.', 'Elle redémarre. On ne parlera jamais de cette histoire. Jamais.', () => [
    { to: 'lavage', name: 'Station-service', text: 'Rouler jusqu’à la station, rue Beaujon', hold: 1, timed: 1.4 },
    { to: 'lavage', name: 'Station-service', foot: true, door: true, text: 'À pied : acheter un jerrican plein', hold: 2 },
    { to: 'chantier', text: 'Porter l’essence à Yoni sans choc', fragile: 1, fragName: 'Jerrican', fragFail: 'Vingt litres sur la chaussée. Bravo.', timed: 1.3, hold: 1, actor: 'yoni' },
    { to: 'chantier', foot: true, text: 'À pied : verser le jerrican', qte: { title: 'Remplir le réservoir', steps: ['Ouvrir le bouchon', 'Verser sans trembler', 'Refermer'] } }]),
  m('c2_pervenche', 1, 'Alerte pervenche', 'anto', 190, 'La pervenche remonte l’avenue Foch avec son carnet. Trois motos de la bande sont garées n’importe comment. Passe devant chacune avant elle, puis va lui parler. Poliment.', 'Zéro amende. Tu as un avenir dans la diplomatie.', () => [
    { to: 'chatelet', text: 'Première moto, avenue Foch', pass: true, timed: 1.05 },
    { to: 'bastille', text: 'Deuxième moto', pass: true, timed: 1.0 },
    { to: 'alesia', text: 'Troisième moto', hold: 1, timed: 1.0 },
    { to: 'alesia', foot: true, text: 'À pied : négocier avec la pervenche', talk: { who: 'perv', say: ['Trois motos sur le trottoir. Vous êtes le propriétaire ?'], ask: ['Tu tentes :', [['Elles partent dans la minute, promis', 1, 'Une minute. Je compte.'], ['C’est une exposition d’art', 0, 'J’ai aussi un carnet pour les artistes.'], ['Vous avez de beaux yeux', 0, 'Et vous, une belle amende.']]] } }]),

  m('c3_defi', 2, 'Le défi du Livreur', 'rival', 200, 'Toi, le nouveau. D’ici au bout de l’avenue Foch. Si tu perds, tu laves mon scooter avec ta brosse à dents.', 'Moteur tiède. On se reverra, le Bleu.', () => [
    { to: 'etoile', text: 'Rejoindre la ligne de départ, place de l’Étoile', pass: true },
    { to: 'bastille', text: 'Course : arriver avenue Foch avant le Livreur', race: true, hold: 1 }]),
  m('c3_bougie', 2, 'Le voleur de bougies', 'bri', 220, 'Quelqu’un a dévissé l’antiparasite de ma moto devant le garage. Il traîne encore rue de Tilsitt. À pied tu le rattrapes ; en moto, il t’entend venir.', 'Elle tourne comme une horloge. Et lui, il court encore.', () => [
    { to: 'javel', text: 'Rouler rue de Tilsitt', hold: 1 },
    { to: 'javel', foot: true, runner: { to: 'chatelet' }, text: 'À pied : rattraper le voleur' },
    { to: 'boutique', name: GAR, text: 'Rapporter la pièce à Bri', hold: 1, actor: 'bri' },
    { to: 'boutique', name: GAR, foot: true, text: 'À pied : remonter la pièce', qte: { title: 'Remontage', steps: ['Présenter l’antiparasite', 'Enfoncer jusqu’au clic', 'Tester l’allumage', 'Refermer le cache'] } }]),
  m('c3_patrouille', 2, 'Gyrophare', 'yoni', 240, 'Les Scootards nous ont balancés pour tapage. Une patrouille te colle. Sème-la, puis planque-toi au garage sans GPS : ils écoutent peut-être.', 'Personne ne t’a suivi. Le rideau du garage a une bosse, mais personne ne t’a suivi.', () => [
    { to: 'etoile', text: 'Rejoindre la place de l’Étoile', pass: true },
    { to: 'etoile', text: 'Semer la patrouille', chase: true },
    { to: 'boutique', name: GAR, text: 'Se planquer au garage de Lélé', hidden: true, hold: 2 }]),
  m('c3_affiches', 2, 'Guerre d’affiches', 'mart', 260, 'Ils ont recouvert le quartier d’affiches « Étoile = Scootards ». Arrache-les en roulant, puis colle les nôtres à pied. De l’art, mon Bleu.', 'Le quartier est redevenu lisible. Et un peu collant.', () => [
    { to: 'batignolles', text: 'Arracher les affiches des Scootards', collect: 6, item: 'Affiche', limit: 150 },
    { to: 'briE', text: 'Rouler avenue de Wagram', hold: 1 },
    { to: 'briE', foot: true, search: 3, item: 'Affiche collée', text: 'À pied : coller nos affiches (3 emplacements)', limit: 100 }]),
  m('c3_revanche', 2, 'La revanche', 'rival', 300, 'Deuxième manche. Jusqu’au bout de l’avenue Victor Hugo. Le gagnant garde le trophée du quartier.', 'Il court moins vite qu’il ne parle. Le trophée est au bar.', () => [
    { to: 'etoile', text: 'Rejoindre la ligne de départ, place de l’Étoile', pass: true },
    { to: 'pW', text: 'Course : battre le Livreur avenue Victor Hugo', race: true, hold: 1 },
    { to: 'pW', foot: true, runner: { to: 'peage' }, text: 'Mauvais perdant : il file avec le trophée. Rattrape-le à pied' }]),

  m('c4_convoi', 3, 'Le camion de la sono', 'yoni', 320, 'Je pars devant avec la sono, tu me suis de près avec les autres. Sans GPS : si tu me perds, la sono joue toute seule quelque part dans le 17e.', 'Branchée, testée, trop forte. Parfait.', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre le convoi devant le bar', hold: 1 },
    { to: 'pigalle', name: 'Entrepôt', text: 'Suivre la camionnette de Yoni jusqu’à l’entrepôt', lead: 'van', via: ['nation', 'belleville'], hidden: true, wing: true, hold: 1 },
    { to: 'pigalle', name: 'Entrepôt', foot: true, door: true, carry: 'Enceinte', text: 'À pied : porter l’enceinte jusqu’à la porte', hold: 1 }]),
  m('c4_infiltration', 3, 'Chez les Scootards', 'anto', 360, 'Leur repaire est rue Lauriston. Approche à pied sans courir et pose ce traceur sous le scooter du chef. S’ils t’entendent, cours.', 'On sait où ils seront le soir de la Ronde. Beau travail, le Bleu.', () => [
    { to: 'oberkampf', text: 'Rouler rue Lauriston', hold: 1 },
    { to: 'oberkampf', foot: true, door: true, quiet: 2.6, quietFail: 'Tu as couru. Quarante casques se sont retournés.', text: 'À pied, sans courir : poser le traceur', hold: 2 },
    { to: 'oberkampf', text: 'Ils t’ont vu repartir. Remonte et sème-les', chase: 'gang' },
    { to: 'qg', name: BAR, text: 'Rentrer au bar', hold: 1 }]),
  m('c4_reperage', 3, 'Le repérage', 'ste', 380, 'Pour le tracé de la Ronde, il me faut deux photos de l’Arc : une depuis la Grande Armée, une depuis l’avenue Kléber. Puis un tour chrono de la place.', 'Le tracé est validé. Tu as l’œil, et un bon chrono.', () => [
    { to: 'opera', text: 'Rouler avenue de la Grande Armée', hold: 1 },
    { to: 'opera', foot: true, photo: true, text: 'À pied : photographier l’Arc' },
    { to: 'invalides', text: 'Rouler avenue Kléber', hold: 1, timed: 1.2 },
    { to: 'invalides', foot: true, photo: true, text: 'À pied : photographier l’Arc' },
    { to: 'etoile', text: 'Tour chrono : passer place de l’Étoile', pass: true, timed: 1.0 },
    { to: 'qg', name: BAR, text: 'Rapporter les photos au bar', hold: 1, timed: 1.0 }]),

  m('c5_ronde', 4, 'La Ronde de l’Étoile', 'anto', 600, 'Tu ouvres la route. Le cortège te suit : pas plus de 50, pas un choc. À la place, le Livreur t’attend pour la belle. Et à la fin, c’est toi qui sonnes la cloche du bar.', 'La Ronde est passée. Le quartier s’en souviendra.', () => [
    { to: 'briN', text: 'Prendre la tête du cortège sur les Champs', hold: 1 },
    { to: 'etoile', text: 'Mener le cortège jusqu’à l’Étoile', wing: true, maxv: 14, maxvFail: 'Tu as semé ton propre cortège.', fragile: 1, fragName: 'Cortège', fragFail: 'Carambolage en tête de Ronde.', pass: true },
    { to: 'chatelet', text: 'La belle : battre le Livreur avenue Foch', race: true, hold: 1 },
    { to: 'etoile', text: 'Revenir à l’Étoile avant la patrouille', pass: true, timed: 1.05 },
    { to: 'qg', name: BAR, text: 'Foncer au bar', timed: 1.0, hold: 1 },
    { to: 'qg', name: BAR, foot: true, door: true, text: 'À pied : sonner la cloche du bar', hold: 1, limit: 30 }]),
];
