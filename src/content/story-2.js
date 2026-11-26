// The career, part two: chapters 6 to 9, across the wider quarter. Uses the newer kinds of steps
// (buy in a shop, sit on a terrace, shadow someone on foot, canvass passers-by, tip scooters over, a fist fight, races with several rivals).
const BAR = 'Bar Le Casse-Pipe', GAR = 'Garage de Lélé', ANNEXE = 'Annexe de la mairie';
const m = (id, chap, title, from, reward, brief, win, steps, more) => Object.assign({ id, chap, title, from, reward, brief, win, story: 1, build: () => steps() }, more);
export const STORY2 = [
  // ---------- 6. Un vrai surnom ----------
  m('c6_blouson', 5, 'Le baptême', 'anto', 260, 'Tu as ouvert la Ronde : tu ne peux plus rouler habillé en touriste. File chez Motard & Cie, avenue de la Grande Armée, prends le blouson du club sur l’ardoise du bar. Puis reviens : on t’a trouvé un nom.', 'Voilà. Maintenant, quand on crie ton nom dans la rue, c’est bien toi qui te retournes.', () => [
    { to: 'gear', name: 'Motard & Cie', text: 'Rouler avenue de la Grande Armée', hold: 1 },
    { to: 'gear', name: 'Motard & Cie', foot: true, door: true, buy: { shop: 'gear', item: 'blouson' }, text: 'À pied : entrer chez Motard & Cie et prendre le blouson du club' },
    { to: 'qg', name: BAR, text: 'Rentrer au bar, rue Vernet', hold: 1 },
    { to: 'qg', name: BAR, foot: true, door: true, text: 'À pied : rejoindre la bande pour le baptême', talk: { who: 'anto', say: ['Silence, tout le monde. On ne baptise pas un motard tous les jours.', 'Tu es arrivé Bleu. Tu as tenu la Ronde. Il te faut un nom qui tienne la route.'], rename: true } }]),
  m('c6_fairepart', 5, 'Les faire-part', 'mart', 280, 'On fête ton baptême samedi. J’ai imprimé cinq faire-part, à déposer chez les amis du bar : les Ternes, l’avenue Hoche, George V, l’avenue d’Iéna, Victor Hugo. Avant qu’ils aient autre chose de prévu.', 'Cinq sur cinq. Samedi, il y aura plus de monde que de chaises.', () => [
    { to: 'ternes', text: 'Premier faire-part : avenue des Ternes', pass: true, timed: 1.15 },
    { to: 'hoche', text: 'Deuxième : avenue Hoche', pass: true, timed: 1.05 },
    { to: 'georgeV', text: 'Troisième : avenue George V', pass: true, timed: 1.05 },
    { to: 'iena', text: 'Quatrième : avenue d’Iéna', pass: true, timed: 1.0 },
    { to: 'hugoW', text: 'Cinquième : au bout de l’avenue Victor Hugo', pass: true, timed: 1.0 },
    { to: 'qg', name: BAR, text: 'Klaxonner deux fois devant le bar', honk: 2 }]),
  m('c6_chromes', 5, 'Les Chromes des Ternes', 'tonio', 320, 'Alors c’est toi, la vedette de l’Étoile ? Ici, c’est les Ternes, et c’est chez les Chromes. Une course jusqu’à la porte Maillot. Tu gagnes, tu passes. Tu perds, tu fais le tour par la Seine.', 'Tu roules propre. Ça m’agace. Passe quand tu veux.', () => [
    { to: 'ternes', text: 'Rejoindre Tonio avenue des Ternes', hold: 1, actor: 'tonio' },
    { to: 'maillot', text: 'Course : battre Tonio jusqu’au bout de la Grande Armée', race: 1, hold: 1 },
    { to: 'maillot', foot: true, text: 'À pied : serrer la main de Tonio', talk: { who: 'tonio', say: ['Chez les Chromes, on ne serre pas la main. On la broie. Viens là.', 'Entre nous : méfie-toi de ceux qui sourient à la mairie. Je n’en dis pas plus.'] } }]),
  m('c6_planque', 5, 'Planque en terrasse', 'bri', 340, 'Tonio a parlé de la mairie. Un type en costume prend son café tous les jours au Café George et note tout dans un carnet. Assieds-toi en terrasse, l’air de rien. Quand il part, suis-le à pied.', 'Un carnet plein de numéros de plaques. Les nôtres. On garde ça au chaud.', () => [
    { to: 'georgeV', name: 'Café George', text: 'Rouler avenue George V', hold: 1 },
    { to: 'georgeV', name: 'Café George', foot: true, sit: 14, text: 'À pied : s’asseoir en terrasse et surveiller', done: 'Il se lève. Laisse-lui un peu d’avance.' },
    { to: 'georgeV', foot: true, shadow: { to: 'marbeuf' }, text: 'Le suivre à pied : ni trop près, ni trop loin' },
    { to: 'marbeuf', foot: true, search: 1, item: 'Carnet', text: 'Il a laissé tomber son carnet : ramasse-le' },
    { to: 'qg', name: BAR, text: 'Rapporter le carnet au bar', hold: 1 }]),

  // ---------- 7. L’avis de fermeture ----------
  m('c7_papier', 6, 'Le papier bleu', 'anto', 360, 'Viens au bar. Tout de suite. Et gare-toi en silence, pour une fois.', 'Il veut nous fermer ? Il va falloir qu’il se lève tôt. Et nous, on se couche tard.', () => [
    { to: 'qg', name: BAR, text: 'Foncer au bar', hold: 1, timed: 1.3 },
    { to: 'qg', name: BAR, foot: true, door: true, text: 'À pied : lire le papier collé sur la vitre', talk: { who: 'anto', say: ['« Nuisances sonores répétées. Fermeture administrative sous trente jours. » Signé Paturel, adjoint au maire.', 'Trente ans que ce bar existe. Trente ans que personne ne s’est plaint, à part Lélé pour les cacahuètes.', 'Va le voir à l’annexe, place des États-Unis. Poliment. Tu es le seul ici qui sache faire.'] } },
    { to: 'etatsUnis', name: ANNEXE, text: 'Rouler place des États-Unis', hold: 1, timed: 1.2 },
    { to: 'etatsUnis', name: ANNEXE, foot: true, door: true, text: 'À pied : demander des explications à l’adjoint', talk: { who: 'adj', say: ['Le Casse-Pipe ? Ah oui. Le dossier est très clair : quarante plaintes en un mois.', 'Je ne fais qu’appliquer la loi, cher monsieur. Le quartier a besoin de calme.'], ask: ['Tu réponds :', [['Je peux voir ces quarante plaintes ?', 1, 'Le dossier est… confidentiel. Bonne journée.'], ['On va vous faire un de ces bruits !', 0, 'Parfait, je note : quarante et une.'], ['Vous avez raison, on ferme', 0, 'Vous abandonnez déjà ? Décevant.']]] } }]),
  m('c7_voisins', 6, 'Enquête de voisinage', 'bri', 380, 'Quarante plaintes ? Je connais tous les voisins. Va demander autour du bar, à pied : parle à cinq passants. Puis file chez Gégé l’antiquaire, rue Galilée. Il sait toujours tout avant tout le monde.', 'Personne n’a porté plainte. Quarante signatures, et pas un seul voisin. Intéressant.', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre le bar', hold: 1 },
    { to: 'qg', name: BAR, foot: true, canvass: 5, text: 'À pied : interroger 5 passants', limit: 170, lines: ['Une plainte ? Moi ? J’habite Nanterre.', 'Le bar ? Il ne fait pas de bruit, c’est le chien du troisième.', 'Jamais signé quoi que ce soit. Sauf un recommandé, une fois.', 'On m’a proposé vingt euros pour signer un papier. J’ai dit non. Enfin, j’ai dit trente.', 'Les motards ? Ils m’ont réparé mon vélo. Je ne dirai rien contre eux.', 'Je ne parle pas aux gens casqués. Ah, vous l’avez enlevé.'] },
    { to: 'republique', name: 'Antiquaire', text: 'Rouler chez Gégé, rue Galilée', hold: 1 },
    { to: 'republique', name: 'Antiquaire', foot: true, door: true, text: 'À pied : faire parler Gégé', talk: { who: 'gege', say: ['Paturel ? Son cousin achète tout le pâté de maisons, rue Vernet. Tout, sauf un bar qui refuse de vendre.', 'Un bar fermé par la mairie, ça se rachète pour rien. Vous me suivez ?'], ask: ['Il veut quelque chose en échange :', [['Je vous dois un service', 1, 'J’y compte bien. J’ai un buffet à déplacer.'], ['Ça vaut combien, ce vase ?', 0, 'Plus que votre moto. Concentrez-vous.']]] } }]),
  m('c7_dossier', 6, 'Le dossier Paturel', 'yoni', 420, 'Les fausses plaintes sont dans son bureau, à l’annexe. Ce soir, la porte de service reste ouverte, j’ai « oublié » de la refermer en livrant du placo. Tu entres sans courir, tu prends les deux chemises, tu sors. Si ça sonne, tu roules.', 'Quarante plaintes, une seule écriture. Il a même signé « un voisin excédé » avec son stylo de la mairie.', () => [
    { to: 'etatsUnis', name: ANNEXE, text: 'Rouler jusqu’à l’annexe, place des États-Unis', hold: 1 },
    { to: 'etatsUnis', name: ANNEXE, foot: true, door: true, quiet: 2.6, quietFail: 'Tes bottes ont résonné dans tout le hall. Le gardien arrive.', text: 'À pied, sans courir : passer la porte de service', hold: 2 },
    { to: 'etatsUnis', foot: true, search: 2, item: 'Chemise', quiet: 2.6, quietFail: 'Tu as couru. L’alarme, les lumières, le gardien : tout y est.', text: 'Toujours au pas : trouver les deux chemises' },
    { to: 'etatsUnis', text: 'L’alarme ! Remonte en selle et sème la patrouille', chase: true },
    { to: 'boutique', name: GAR, text: 'Se planquer au garage de Lélé', hidden: true, hold: 2 }], { tod: 'dusk' }),
  m('c7_comtesse', 6, 'La Comtesse', 'comt', 440, 'Jeune homme, on me dit que vous conduisez convenablement. Mon chauffeur est souffrant et j’ai un thé avenue George V. Venez me prendre au bout de l’avenue Foch. Je ne supporte ni les secousses, ni les excès de vitesse.', 'J’ai eu une moto, à vingt ans. Ne le répétez pas. Votre bar m’est sympathique : comptez sur moi.', () => [
    { to: 'fochW', text: 'Aller chercher la Comtesse au bout de l’avenue Foch', hold: 1, actor: 'comt' },
    { to: 'georgeV', name: 'Café George', text: 'La conduire avenue George V, tout en douceur', pax: { who: 'La Comtesse', warn: 'Mon chapeau, jeune homme.', fail: 'La Comtesse est descendue au feu rouge. Dignement.' }, maxv: 14, maxvFail: 'Trop vite. La Comtesse a tapé sur ton casque avec son parapluie.', hold: 2 },
    { to: 'georgeV', name: 'Café George', foot: true, sit: 6, text: 'À pied : l’accompagner en terrasse', done: 'Elle commande deux thés et sort un carnet d’adresses épais comme un annuaire.' }]),
  m('c7_petition', 6, 'La pétition', 'mart', 460, 'Une pétition, mon grand ! Le marché de la rue Poncelet, un samedi : six signatures en moins de trois minutes, c’est faisable si tu souris. Ensuite tu portes les feuilles à l’annexe, à pied jusqu’à la porte, comme un citoyen.', 'Six signatures aujourd’hui, six cents demain. Paturel va adorer son courrier.', () => [
    { to: 'poncelet', text: 'Rouler rue Poncelet, au marché des Ternes', hold: 1 },
    { to: 'poncelet', foot: true, canvass: 6, text: 'À pied : obtenir 6 signatures', limit: 180, lines: ['Sauver un bar ? Donnez-moi ce stylo.', 'C’est contre la mairie ? Je signe deux fois.', 'Je signe, mais j’écris illisible, on ne sait jamais.', 'Mon mari y va tous les jeudis. Il dit que c’est son club de lecture. Je signe.', 'Pas le temps. Bon, vite alors.', 'Ah non, moi les pétitions… Il y a un bar en jeu ? Fallait le dire.'] },
    { to: 'etatsUnis', name: ANNEXE, text: 'Porter la pétition place des États-Unis', hold: 1, timed: 1.15 },
    { to: 'etatsUnis', name: ANNEXE, foot: true, door: true, carry: 'Pétition', text: 'À pied : déposer la pétition à l’accueil', hold: 1 }]),

  // ---------- 8. La caisse de soutien ----------
  m('c8_tombola', 7, 'La tombola', 'lele', 480, 'Premier lot : une vidange. Deuxième lot : deux vidanges. Va chercher le carnet de tickets à la Maison de la Presse, avenue des Ternes, puis vends-en sur les Champs. Cinq, ce sera déjà bien.', 'Cent euros de tickets. Et un monsieur qui veut vraiment la vidange.', () => [
    { to: 'ternes', name: 'Maison de la Presse', text: 'Rouler avenue des Ternes', hold: 1 },
    { to: 'ternes', name: 'Maison de la Presse', foot: true, door: true, buy: { shop: 'presse', item: 'tickets' }, text: 'À pied : prendre le carnet de tickets à la Presse' },
    { to: 'briN', text: 'Rouler sur les Champs-Élysées', hold: 1 },
    { to: 'briN', foot: true, canvass: 5, text: 'À pied : vendre 5 tickets aux passants', limit: 170, lines: ['Une tombola de motards ? Deux tickets.', 'C’est quoi le lot ? Une vidange ? … Mettez-m’en un.', 'Je n’ai pas de moto. J’en prends un pour mon gendre.', 'Si je gagne, je peux avoir un café à la place ?', 'Allez, c’est pour la bonne cause. Laquelle, déjà ?'] }]),
  m('c8_rush', 7, 'Le rush du samedi', 'bri', 500, 'Trois terrasses nous prennent des viennoiseries si on livre chaud. Les plateaux t’attendent Au Pain des Ternes, rue Poncelet. Ensuite Le Wagram, le Café George et notre bar. Rien d’écrasé, et le chrono tourne.', 'Trois livraisons, zéro miette. Le bocal se remplit.', () => [
    { to: 'poncelet', name: 'Au Pain des Ternes', text: 'Rouler rue Poncelet', hold: 1 },
    { to: 'poncelet', name: 'Au Pain des Ternes', foot: true, door: true, buy: { shop: 'boulange2', item: 'plateaux' }, text: 'À pied : charger les plateaux à la boulangerie' },
    { to: 'chantier', name: 'Le Wagram', text: 'Première livraison : Le Wagram', fragile: 2, fragName: 'Plateaux', fragFail: 'Les plateaux ont fait un vol plané. Très beau, très cher.', timed: 1.15, hold: 1 },
    { to: 'georgeV', name: 'Café George', text: 'Deuxième : le Café George', fragile: 1, fragName: 'Plateaux', fragFail: 'Compote de croissants. Personne n’en veut.', timed: 1.05, hold: 1 },
    { to: 'qg', name: BAR, text: 'Troisième : notre bar', fragile: 1, fragName: 'Plateaux', fragFail: 'Écrasés à cent mètres du but.', timed: 1.0, hold: 1 }]),
  m('c8_flipper', 7, 'Le tournoi de flipper', 'tonio', 520, 'Tournoi au profit de votre bocal. Finale ce soir : les Chromes contre le Casse-Pipe. C’est moi qui joue pour nous. Envoyez votre meilleur. Ou toi, si vous n’avez que ça.', 'Quarante millions de points. Je n’ai rien vu venir. Tiens, la mise, pour le bocal.', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre le bar', hold: 1 },
    { to: 'qg', name: BAR, foot: true, door: true, text: 'À pied : la finale contre Tonio', qte: { title: 'Finale de flipper', steps: ['Lancer la bille', 'Rampe gauche', 'Multibille !', 'Sauver la bille', 'Cible du milieu', 'Rampe droite', 'Le jackpot'] } }]),
  m('c8_blague', 7, 'Mauvaise blague', 'yoni', 560, 'Six scooters garés en travers devant la porte du bar. On ne peut plus sortir les fûts. Couche-les-moi tous, et si le Livreur vient réclamer, tu lui expliques. Avec les mains, s’il le faut.', 'Il a parlé : c’est Paturel qui les paie pour nous pourrir la vie. Et il le paie mal. Ça peut servir.', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre le bar', hold: 1 },
    { to: 'qg', name: BAR, foot: true, smash: 6, text: 'À pied : coucher les 6 scooters qui bloquent le bar' },
    { to: 'qg', name: BAR, foot: true, fight: { who: 'rival', hp: 5 }, text: 'Le Livreur arrive furieux : défends-toi', done: 'Il lève les mains : « C’est bon, c’est bon ! Je vais te dire qui nous paie. »' }]),
  m('c8_coffre', 7, 'Le coffre', 'anto', 600, 'Le bocal est plein, on le porte à la banque des Ternes. Yoni conduit la camionnette, toi tu colles derrière. Sans GPS. Si quelqu’un nous suit, tu l’emmènes se promener ailleurs.', 'L’argent est à la banque. Et les Scootards cherchent encore la camionnette du côté de l’avenue Foch.', () => [
    { to: 'qg', name: BAR, text: 'Rejoindre la camionnette devant le bar', hold: 1 },
    { to: 'ternesN', name: 'Banque des Ternes', text: 'Suivre la camionnette jusqu’à la banque', lead: 'van', via: ['nation', 'hoche', 'ternes'], hidden: true, wing: true, hold: 1 },
    { to: 'ternesN', text: 'Des scooters vous ont repérés : éloigne-les', chase: 'gang' },
    { to: 'qg', name: BAR, text: 'Rentrer au bar', hold: 1 }]),
  m('c8_treve', 7, 'La trêve', 'rival', 640, 'J’en ai marre de bosser pour un type en costume. Viens au Wagram, on parle. Et après, si t’es d’accord, on montre aux Chromes ce que ça donne, l’Étoile, quand elle roule ensemble.', 'On n’est pas amis. Mais on est du même trottoir.', () => [
    { to: 'chantier', name: 'Le Wagram', text: 'Rouler jusqu’au Wagram', hold: 1 },
    { to: 'chantier', name: 'Le Wagram', foot: true, sit: 5, text: 'À pied : s’asseoir en terrasse avec le Livreur' },
    { to: 'chantier', name: 'Le Wagram', foot: true, text: 'Écouter ce qu’il propose', talk: { who: 'rival', say: ['Paturel nous a promis des places de livraison. On n’a rien vu. Vous, au moins, vous payez vos cafés.', 'Les Chromes lancent un défi : eux trois contre nous. Toi et moi, même ligne. Ça te va ?'], ask: ['Tu réponds :', [['Même ligne. Mais tu coupes ton moteur au bar', 1, 'Jamais. Mais je le mettrai au ralenti.'], ['Je ne roule pas avec un scooter', 0, 'Alors roule tout seul contre trois Chromes. Bon courage.']]] } },
    { to: 'wagramN', text: 'Rejoindre la ligne de départ, en haut de l’avenue de Wagram', hold: 1 },
    { to: 'fochW', text: 'Course : battre les trois Chromes jusqu’au bout de l’avenue Foch', race: 3, hold: 1 }]),

  // ---------- 9. Le Grand Prix de l’Étoile ----------
  m('c9_qualif', 8, 'Les qualifs', 'ste', 700, 'Un tour chrono du circuit pour avoir sa place sur la grille : Foch, Victor Hugo, Kléber, George V, les Champs, et retour à l’Étoile. Chez moi on ferait ça les yeux fermés. Ici, garde-les ouverts.', 'Première ligne. Ne prends pas la grosse tête, on a les mêmes casques.', () => [
    { to: 'etoile', text: 'Départ lancé : place de l’Étoile', pass: true },
    { to: 'fochW', text: 'Bout de l’avenue Foch', pass: true, timed: 0.9 },
    { to: 'hugoW', text: 'Avenue Victor Hugo', pass: true, timed: 0.9 },
    { to: 'kleberS', text: 'Bas de l’avenue Kléber', pass: true, timed: 0.9 },
    { to: 'georgeVS', text: 'Bas de l’avenue George V', pass: true, timed: 0.9 },
    { to: 'champsE', text: 'Les Champs-Élysées', pass: true, timed: 0.9 },
    { to: 'etoile', text: 'Ligne d’arrivée : l’Étoile', pass: true, timed: 0.9 }]),
  m('c9_sabotage', 8, 'Sabotage', 'lele', 760, 'Quelqu’un traîne autour des motos de course, devant mon garage. Avec une clé de 17. Attrape-le avant qu’il file, et viens m’aider à tout resserrer. Paturel n’a pas dit son dernier mot.', 'Tout est serré, compté, recompté. Et le monsieur à la clé de 17 a un rendez-vous avec le brigadier.', () => [
    { to: 'boutique', name: GAR, text: 'Foncer au garage de Lélé', hold: 1, timed: 1.2 },
    { to: 'boutique', foot: true, runner: { to: 'pereire' }, text: 'À pied : rattraper le saboteur' },
    { to: 'boutique', name: GAR, text: 'Revenir au garage', hold: 1 },
    { to: 'boutique', name: GAR, foot: true, door: true, text: 'À pied : resserrer toutes les roues', qte: { title: 'Contrôle des motos', steps: ['Roue avant de Bri', 'Roue arrière de Bri', 'Étrier de Ste', 'Axe de Yoni', 'Chaîne d’Anto', 'Ta propre roue'] } }], { tod: 'dusk' }),
  m('c9_parade', 8, 'La parade', 'comt', 820, 'Je défile avec vous, jeune homme. Derrière vous, plus exactement. Venez me prendre avenue Foch, menez le cortège jusqu’à l’Étoile sans dépasser cinquante, et qu’on fasse une photo convenable devant l’Arc.', 'La photo sera dans le journal. J’ai gardé mon chapeau, vous avez gardé votre calme : bravo.', () => [
    { to: 'fochM', text: 'Aller chercher la Comtesse avenue Foch', hold: 1, actor: 'comt' },
    { to: 'etoile', text: 'Mener la parade jusqu’à l’Étoile', wing: true, pax: { who: 'La Comtesse', warn: 'On salue la foule, on ne la bouscule pas.', fail: 'La Comtesse a fini la parade à pied. La foule a adoré, elle non.' }, maxv: 14, maxvFail: 'Tu as semé la parade.', pass: true },
    { to: 'briN', text: 'Descendre sur les Champs pour la photo', pax: { who: 'La Comtesse', warn: 'Doucement, les pavés.', fail: 'Photo annulée : la Comtesse a perdu son chapeau.' }, hold: 1 },
    { to: 'briN', foot: true, photo: true, text: 'À pied : la photo officielle, l’Arc bien au centre' }]),
  m('c9_gp', 8, 'Le Grand Prix de l’Étoile', 'anto', 1500, 'Trois clubs, une ligne. Première manche jusqu’à la porte Maillot, liaison par les Ternes, deuxième manche jusqu’au bas des Champs. Puis tu rentres au bar et tu sonnes la cloche. Devant tout le monde. Y compris Paturel.', 'Tu as tout gagné, sauf le droit de payer ta tournée. Ça, c’est toujours pour toi.', () => [
    { to: 'etoile', text: 'Rejoindre la grille de départ, place de l’Étoile', pass: true },
    { to: 'maillot', text: 'Première manche : jusqu’à la porte Maillot', race: 3, hold: 1 },
    { to: 'ternesN', text: 'Liaison : rejoindre le haut des Ternes', pass: true, timed: 1.0 },
    { to: 'champsE', text: 'Deuxième manche : jusqu’au bas des Champs', race: 3, hold: 1 },
    { to: 'etoile', text: 'Tour d’honneur : repasser par l’Étoile', pass: true, timed: 1.0 },
    { to: 'qg', name: BAR, text: 'Rentrer au bar', timed: 1.0, hold: 1 },
    { to: 'qg', name: BAR, foot: true, door: true, text: 'À pied : sonner la cloche du bar', hold: 1, limit: 40 }]),
];
