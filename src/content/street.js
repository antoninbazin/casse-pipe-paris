// The life of the streets outside the missions: odd people to talk to (some of them crooks), phones that ring, pianos, photo booths,
// crates to break open. Everything here is data: game/street.js stands it on the pavements and plays it. All of it is invented.
//
// An odd person: { id, name, at: [x, z] (the nearest pavement is taken), look: [jacket, trousers], prop (a small model beside them, see
// PROPS in game/street.js), night: true (only there at night) / day: true, hail (what they call out when the player walks past),
// talk(c) }. talk() answers through c:
//   c.tell(text)              they say it, the card closes          c.ask(text, [[label, fn or null], …])   a card with choices
//   c.pay(n) → false if the player cannot      c.earn(n)   c.xp(n)   c.heat(n)   c.again()  (their first card again)
//   c.f(k) / c.set(k)         a mark kept in the save                c.n(k) → a counter kept in the save, one more each call
//   c.inv(k) / c.give(k) / c.take(k)   small things carried (kept in the save)
//   c.foil() / c.fooled()     a swindle seen through / fallen for    c.leave(seconds)   they go away for a while
//   c.hint()                  a true hint about something not found yet        c.skip()   the hour moves on
//   c.job({ title, brief, reward, win, steps })   a short mission starts (same steps as everywhere: game/steps.js)
//   c.move(x, z)              they will be found elsewhere from now on (with a waypoint)   c.night  c.r()  c.close()
const no = null;

export const ODD = [
  // ---------- swindles ----------
  { id: 'bonneteau', name: 'Le joueur de bonneteau', at: [150, 120], look: [0x3a2c22, 0x16171a], prop: 'cups', hail: 'Elle est où, la bille ? Elle est où ?',
    talk: c => (c.f('bonneteau') ? c.tell('(Il replie son carton dès qu’il te reconnaît.)') : c.ask('Trois gobelets, une bille. Tu mises 20 €, tu doubles si tu la trouves. Le gars à côté vient de gagner trois fois de suite.', [
      ['Miser 20 €', () => { if (!c.pay(20)) return; const n = c.n('bonneteau'); c.fooled(); c.ask(n < 2 ? 'Tu montres le gobelet du milieu. Vide. « Pas de chance, chef. On remet ça ? »' : 'Vide, encore. Et le « gagnant » de tout à l’heure te regarde en souriant.', [
        ['Remiser 20 €', () => c.again()], ['Soulever les trois gobelets d’un coup', () => { c.earn(20 * n + 30); c.xp(25); c.foil(); c.set('bonneteau'); c.leave(900); c.tell('Aucune bille nulle part. Le compère détale ; le joueur te rend tes mises, et 30 € pour que tu te taises.'); }], ['Laisser tomber', no]]); }],
      ['Observer le « gagnant » d’à côté', () => c.ask('Lui et le joueur échangent un regard. La bille n’est sous aucun gobelet : elle est dans la manche.', [['Le dire tout haut', () => { c.xp(30); c.foil(); c.set('bonneteau'); c.leave(900); c.tell('Les badauds éclatent de rire. Le carton est plié en trois secondes.'); }], ['Passer ton chemin', no]])],
      ['Passer ton chemin', no]])) },
  { id: 'petition', name: 'La dame à la pétition', at: [-560, 1290], look: [0x55683f, 0x3a3d42], prop: 'board', hail: 'Une signature pour les dauphins de la Seine ?',
    talk: c => c.ask('« C’est pour les dauphins de la Seine. Juste une signature. » Elle te tend la planchette très près, très haut. Quelqu’un se glisse derrière toi.', [
      ['Signer des deux mains', () => { const n = Math.min(c.G.money, 45); c.G.money -= n; c.fooled(); c.tell(n ? 'Tu signes. Elle demande ensuite « un petit don ». En repartant, ta poche pèse ' + n + ' € de moins.' : 'Tu signes. Tes poches étaient déjà vides : elle a l’air déçue.'); }],
      ['Signer d’une main, l’autre sur ta poche', () => { c.xp(25); c.foil(); c.leave(600); c.tell('Une main frôle ton blouson, trouve la tienne, et repart. Les deux s’éloignent sans demander de don.'); }],
      ['« Il n’y a pas de dauphins dans la Seine. »', () => { c.xp(10); c.tell('« Justement. C’est pour ça qu’il faut signer. »'); }], ['Passer ton chemin', no]]) },
  { id: 'bague', name: 'L’homme à la bague', at: [1880, 860], look: [0x6b6f75, 0x2b2f3a], prop: 'ring', hail: 'Hé ! Vous avez fait tomber ça !',
    talk: c => (c.inv('laiton') ? c.tell('« Elle vous va très bien. De l’or, je vous dis. »') : c.ask('Il ramasse une grosse bague « en or » à tes pieds. « Elle est à vous ? Non ? Moi, je ne porte jamais de bijoux. Donnez-moi 25 € et elle est à vous : elle en vaut 300. »', [
      ['L’acheter 25 €', () => { if (!c.pay(25)) return; c.give('laiton'); c.fooled(); c.tell('À la lumière, elle laisse une trace verte sur ton doigt. Du laiton. Quelqu’un, quelque part, en voudra peut-être.'); }],
      ['« Tu l’avais dans la main avant de te baisser. »', () => { c.xp(25); c.foil(); c.leave(600); c.tell('Il hausse les épaules, rempoche la bague et va la « trouver » aux pieds de quelqu’un d’autre.'); }], ['Passer ton chemin', no]])) },
  { id: 'placier', name: 'Le placier', at: [-60, 1700], look: [0xe9b90f, 0x2b2f3a], prop: 'cone', hail: 'Stationnement payant, par ici !',
    talk: c => c.ask('Gilet fluo, carnet à souches. « Zone touristique : c’est 15 € la moto. Sinon, fourrière. » Son carnet est un bloc de papier à lettres.', [
      ['Payer 15 €', () => { if (!c.pay(15)) return; c.fooled(); c.tell('Il te tend un reçu : une page arrachée, marquée « BON POUR 1 MOTO ». La mairie n’en saura rien.'); }],
      ['Demander sa carte', () => { c.xp(25); c.foil(); c.leave(600); c.tell('« Ma carte ? Elle est… dans l’autre gilet. » Il traverse sans regarder et disparaît.'); }], ['Passer ton chemin', no]]) },
  { id: 'montres', name: 'Le vendeur de montres', at: [2060, 440], look: [0x16171a, 0x16171a], prop: 'case', hail: 'Montres de luxe ! Tombées du camion !',
    talk: c => (c.inv('montre') ? c.tell('« Garantie ? Bien sûr. Jusqu’au coin de la rue. »') : c.ask('Il ouvre son manteau : vingt montres. « Suisses. Enfin, presque. 40 €. »', [
      ['En acheter une 40 €', () => { if (!c.pay(40)) return; c.give('montre'); c.fooled(); c.tell('Elle est très belle. Les aiguilles sont peintes sur le cadran : elle donne l’heure juste deux fois par jour.'); }],
      ['Marchander', () => c.ask('« 30. 20. Bon, 8 €, mais tu ne dis rien à personne. »', [['La prendre à 8 €', () => { if (!c.pay(8)) return; c.give('montre'); c.xp(10); c.tell('À ce prix-là, des aiguilles peintes, c’est honnête.'); }], ['Non merci', no]])], ['Passer ton chemin', no]])) },
  // ---------- odd people ----------
  { id: 'tours', name: 'Le vendeur de tours Eiffel', at: [20, 1600], look: [0x1b4fd6, 0x3a2c22], prop: 'ringOfKeys', hail: 'Un euro, un euro, un euro !',
    talk: c => c.ask('« Petite tour, 5 €. Grande tour qui clignote, 12 €. Très grande tour : elle est derrière moi, mais elle n’est pas à vendre. »', [
      ['La petite, 5 €', () => { if (!c.pay(5)) return; c.give('tour'); c.tell('Elle tient dans la poche. Il paraît que ça porte bonheur aux gens pressés.'); }],
      ['Celle qui clignote, 12 €', () => { if (!c.pay(12)) return; c.give('tourLed'); c.xp(5); c.tell('Elle clignote en bleu, blanc, rouge, puis seulement en rouge, puis plus du tout.'); }],
      ['« Tu en vends combien par jour ? »', () => c.tell('« Les jours de pluie, zéro. Les jours de soleil, zéro aussi, mais je bronze. » ' + c.hint())], ['Non merci', no]]) },
  { id: 'temps', name: 'Le voyageur du temps', at: [1320, 860], look: [0xb9bcc0, 0xb9bcc0], prop: 'antenna', hail: 'Excusez-moi : on est en quelle année ?',
    talk: c => c.ask('Combinaison argentée, une antenne sur le casque. « Quelle année, s’il vous plaît ? C’est important. »', [
      ['Lui dire la vraie', () => { c.xp(10); c.tell('« Déjà ? » Il compte sur ses doigts, pâlit, et note quelque chose sur son bras.'); }],
      ['« 1889. La tour est toute neuve. »', () => { c.earn(20); c.tell('« Parfait ! » Il te glisse un billet de 20 € « d’époque ». Il est daté de l’an prochain.'); }],
      ['« Avance-moi de quelques heures. »', () => { c.skip(); c.tell('Il tourne un bouton sur sa ceinture. La lumière glisse sur les façades : les heures passent sans toi.'); }], ['Reculer doucement', no]]) },
  { id: 'prophete', name: 'Le prophète', at: [-980, -340], look: [0xc9b79a, 0xc9b79a], prop: 'sign', hail: 'La fin est proche ! Jeudi, vers seize heures !',
    talk: c => c.ask('Sa pancarte dit « LA FIN EST PROCHE (JEUDI) ». « Je vois des choses, motard. Pour deux euros, je t’en dis une vraie. »', [
      ['Donner 2 €', () => { if (!c.pay(2)) return; c.tell('Il ferme les yeux. « ' + c.hint() + ' »'); }],
      ['« Et après jeudi ? »', () => c.tell('« Vendredi. Mais ce sera beaucoup moins bien. »')], ['Passer ton chemin', no]]) },
  { id: 'homard', name: 'L’homme au homard', at: [1000, -700], look: [0x0f2a6b, 0x4b4f55], prop: 'lobster', hail: 'Doucement près de lui, il dort.',
    talk: c => c.ask('Il promène un homard au bout d’un ruban bleu. « Il n’aboie pas, il connaît les secrets de la mer, et il ne mord que les imbéciles. »', [
      ['Tendre la main au homard', () => { if (c.r() < 0.5) { c.xp(15); c.tell('Le homard te serre l’index avec une grande délicatesse. « Il t’aime bien. C’est rare. »'); } else { c.tell('Clac. « Ah. Il a dû te prendre pour quelqu’un d’autre. »'); } }],
      ['« Il va où, comme ça ? »', () => c.tell('« Où il veut. Moi, je suis le ruban. » ' + c.hint())], ['Les laisser passer', no]]) },
  { id: 'mariee', name: 'La mariée', at: [1650, -60], look: [0xf1f1ee, 0xf1f1ee], prop: 'bouquet', hail: 'Vous, à moto ! Par pitié !',
    talk: c => c.ask('Robe blanche, baskets, bouquet de travers. « La voiture est tombée en panne et ils m’attendent à la Madeleine. Tous. Depuis vingt minutes. »', [
      ['« Montez. Tenez la robe. »', () => c.job({ title: 'La mariée en retard', from: 'La mariée', reward: 140, brief: 'À la Madeleine, vite, et sans me décoiffer plus que ça !', win: 'Elle remonte les marches en courant, la traîne sous le bras. Quelqu’un te tend une coupe et 140 € « pour l’essence ».', steps: () => [{ to: 'madeleine', pax: { who: 'La mariée', warn: '« Ma robe ! »', fail: 'Elle descend au feu, furieuse, et arrête un taxi.' }, timed: 1.35, text: 'Déposer la mariée à la Madeleine avant que les invités ne partent', hold: 1 }] })],
      ['« Désolé, pas de place. »', () => c.tell('« Je me souviendrai de vous. Pas en bien. »')]]) },
  { id: 'jumelles', name: 'Les jumelles', at: [-1080, 1190], look: [0xb3261e, 0x16171a], prop: 'twin', hail: 'Il nous regarde. — Il nous regarde.',
    talk: c => { const Q = [['Je roule sans jambes et je siffle sans bouche.', 'Le vent', ['Le vent', 'Un scooter', 'Le métro']], ['Plus on m’en prend, plus je grandis.', 'Un trou', ['Un trou', 'Une dette', 'Un embouteillage']], ['J’ai des dents et je ne mords pas.', 'Un peigne', ['Un pignon', 'Un peigne', 'Un homard']]], q = Q[c.n('jumelles') % Q.length];
      return c.ask('Même manteau rouge, même frange, même voix, en même temps : « Une devinette. ' + q[0] + ' »', q[2].map(a => [a, () => { if (a === q[1]) { c.earn(40); c.xp(15); c.tell('« Il a trouvé. — Il a trouvé. » L’une te donne 40 €, l’autre dit : « ' + c.hint() + ' »'); } else c.tell('« Faux. — Faux. » Elles se tournent le dos, puis te tournent le dos.'); }]).concat([['Reculer', no]])); } },
  { id: 'ballon', name: 'La fille au ballon rouge', at: [-240, 10], look: [0xeeeeea, 0x3f628f], prop: 'balloon', hail: '',
    talk: c => { const n = c.n('ballon'), spots = [[620, -1280, 'place de Wagram'], [-1680, 420, 'du côté de la porte Dauphine']];
      if (n <= spots.length) { const s = spots[n - 1]; c.xp(15); c.move(s[0], s[1]); return c.tell('Elle ne dit rien. Elle lâche son ballon, le regarde monter, puis montre une direction : ' + s[2] + '. Quand tu baisses les yeux, elle n’est plus là.'); }
      if (!c.f('ballonFin')) { c.set('ballonFin'); c.earn(300); c.xp(60); c.give('ballonRouge'); return c.tell('Cette fois elle te tend la ficelle. Au bout, le ballon rouge ; attachée à la ficelle, une enveloppe : 300 €. Tu relèves la tête. Personne.'); }
      return c.tell('(Le banc est vide. Un ballon rouge passe très haut au-dessus des toits.)'); } },
  { id: 'pigeons', name: 'La dame aux pigeons', at: [-30, 230], look: [0x4b4f55, 0x3a2c22], prop: 'birds', hail: 'Chut. Vous allez les vexer.',
    talk: c => c.ask('Elle en a sur les épaules, sur le chapeau, un sur la tête. « Ils savent tout ce qui se passe dans cette ville. Ils ne parlent qu’à ceux qui partagent. »', [
      ['Leur donner 3 € de graines', () => { if (!c.pay(3)) return; c.xp(5); c.tell('Un pigeon se pose sur ton casque. Elle écoute, hoche la tête : « Il dit : ' + c.hint() + ' »'); }],
      ['Taper dans les mains', () => { c.heat(0.3); c.leave(120); c.tell('Deux cents pigeons décollent d’un coup. Elle te fixe sans un mot. Tu sens que tu viens de te faire deux cents ennemis.'); }], ['Passer ton chemin', no]]) },
  { id: 'voyante', name: 'La voyante', at: [2080, -380], look: [0x5a2d6e, 0x2a1c12], prop: 'crystal', hail: 'Je vous attendais. Enfin, quelqu’un comme vous.',
    talk: c => c.ask('Une table pliante, une boule de cristal, un chat qui dort. « 10 € et je regarde ta route. »' + (c.inv('laiton') ? ' Son regard s’arrête sur ta bague en laiton.' : ''), [
      ['Payer 10 €', () => { if (!c.pay(10)) return; const k = Math.floor(c.r() * 3); if (k === 0) { c.calm(180); c.tell('« Je vois… du bleu qui clignote, et qui regarde ailleurs. » Pendant trois minutes, la police ne s’occupera pas de toi.'); } else if (k === 1) { c.lucky(2); c.tell('« Je vois du bois, et de l’or dedans. » Tes deux prochaines caisses mystère paieront double.'); } else c.tell('« Je vois… ' + c.hint() + ' »'); }],
      c.inv('laiton') ? ['Lui montrer la bague en laiton', () => { c.take('laiton'); c.earn(60); c.xp(20); c.tell('« Du laiton de la Concorde ! Il m’en manquait une pour mon pendule. » Elle t’en donne 60 €. Tu fais enfin une affaire.'); }] : null, ['Passer ton chemin', no]]) },
  { id: 'mime', name: 'Le mime', at: [1480, 520], look: [0x16171a, 0x16171a], prop: 'hat', hail: '',
    talk: c => c.ask('(Il ne dit rien. Il est enfermé dans une boîte invisible et il te regarde comme si tu avais la clé.)', [
      ['Ouvrir la porte invisible', () => { c.xp(15); c.tell('(Il sort, respire, te serre dans ses bras, puis mime une moto, un wheelie, une chute. Les gens applaudissent. Pas toi.)'); }],
      ['Mettre 2 € dans le chapeau', () => { if (!c.pay(2)) return; c.xp(10); c.clap(); c.tell('(Il mime un homme très riche. Puis un homme qui a tout perdu. Puis il te rend 1 €, par honnêteté.)'); c.earn(1); }],
      ['Fermer la boîte à double tour', () => c.tell('(Il te regarde partir, les mains à plat sur une vitre qui n’existe pas.)')]]) },
  { id: 'poulet', name: 'L’homme-poulet', at: [-1480, -480], look: [0xe9b90f, 0xd2560c], prop: 'flyers', hail: 'Cot cot ! Menu du jour à la rôtisserie !',
    talk: c => c.ask('Un costume de poulet, une pile de prospectus, une grande lassitude. « C’est un boulot d’étudiant. J’ai quarante-six ans. »', [
      ['Prendre un prospectus', () => { c.give('coupon'); c.tell('« Un demi-poulet offert pour un poulet acheté. » Il te remercie comme si tu venais de lui sauver la journée.'); }],
      ['« Courage. »', () => { c.xp(10); c.tell('« Merci. Hier on m’a klaxonné quarante fois. Aujourd’hui, trente-huit. Ça va mieux. »'); }],
      ['Klaxonner', () => c.tell('« Trente-neuf. »')]]) },
  { id: 'fantome', name: 'Le fantôme de l’Alma', at: [460, 1140], look: [0xdfe6ee, 0xdfe6ee], prop: 'lantern', night: true, hail: '',
    talk: c => (c.f('fantome') ? c.tell('(Il te salue de loin, d’un geste lent. Il fait froid, tout à coup.)') : c.ask('Une silhouette pâle, une lanterne éteinte. « Passeur… Tu traverses le fleuve tous les jours sans payer. »', [
      ['Lui donner une pièce', () => { if (!c.pay(1)) return; c.set('fantome'); c.earn(100); c.xp(40); c.tell('La pièce traverse sa main et tinte sur le pavé. Il rit sans bruit. À tes pieds, il y a maintenant un billet de 100 €, très vieux, très froid.'); }],
      ['« Les ponts sont gratuits. »', () => { c.leave(300); c.tell('« Rien n’est gratuit. » La lanterne s’allume une seconde, et il n’y a plus personne.'); }], ['Reculer', no]])) },
  { id: 'plongeur', name: 'Le plongeur', at: [120, 1430], look: [0x16171a, 0xd9a514], prop: 'fins', hail: 'Vous n’auriez pas vu une alliance ?',
    talk: c => (c.f('plongeur') ? c.tell('« Ma femme ne s’est aperçue de rien. Je vous dois mon mariage. »') : c.ask('Combinaison, palmes, masque sur le front. « Mon alliance est tombée du pont il y a trois semaines. Je plonge tous les jours. La Seine est grande. »' + (c.inv('alliance') ? ' Tu as une alliance dans la poche.' : ''), [
      c.inv('alliance') ? ['Lui montrer l’alliance du pêcheur', () => { c.take('alliance'); c.set('plongeur'); c.earn(250); c.xp(50); c.tell('Il lit la gravure à l’intérieur, s’assoit sur le quai, et pleure dans son masque. Puis il te donne 250 € et te serre la main avec ses palmes.'); }] : null,
      c.inv('laiton') ? ['Lui proposer la bague en laiton', () => c.tell('« Gentil. Mais la mienne ne verdit pas. »')] : null,
      ['« Demandez au pêcheur, plus bas sur le quai. »', () => c.tell('« Le pêcheur ? Il ne remonte que des bottes. » Il replonge quand même.')], ['Lui souhaiter bon courage', no]])) },
  { id: 'pecheur', name: 'Le pêcheur', at: [-480, 1930], look: [0x55683f, 0x4b4f55], prop: 'rod', hail: 'Ça mord pas. Ça mord jamais.',
    talk: c => c.ask('Une canne, un seau, une patience. « Trente ans que je pêche ici. J’ai sorti des bottes, un vélo, un coffre-fort vide. »' + (c.f('alliance') ? '' : ' Dans le seau, quelque chose brille.'), [
      c.f('alliance') ? null : ['Regarder dans le seau', () => c.ask('Une alliance, gravée à l’intérieur. « Remontée ce matin. 40 € et elle est à vous : moi, je suis veuf, ça me fait de la peine de la regarder. »', [['L’acheter 40 €', () => { if (!c.pay(40)) return; c.set('alliance'); c.give('alliance'); c.tell('Elle est lourde. Celle-là ne laisse pas de trace verte. Quelqu’un doit la chercher partout.'); }], ['La lui laisser', no]])],
      ['« Et les poissons ? »', () => c.tell('« Il y en a un. Je l’appelle Gérard. On se respecte. » ' + c.hint())], ['Le laisser pêcher', no]]) },
  { id: 'alien', name: 'Le touriste venu de loin', at: [260, 1880], look: [0x3fa34d, 0x3fa34d], prop: 'bubble', night: true, hail: 'Pardon. La grande antenne, c’est par où ?',
    talk: c => c.ask('Il est petit, vert, et il tient son plan à l’envers. « Je cherche la grande antenne en fer. Je dois appeler chez moi. C’est loin, chez moi. »', [
      ['Lui montrer la tour Eiffel', () => { c.give('caillou'); c.xp(30); c.tell('« Merci, grand deux-roues. » Il te donne un caillou tiède qui brille dans le noir, et s’en va en flottant un peu.'); }],
      ['L’envoyer vers la Défense', () => c.tell('« Ce n’est pas une antenne, ça. C’est un tabouret. » Il te regarde avec ses trois yeux, déçu.')], ['Faire comme si de rien n’était', no]]) },
  { id: 'statue', name: 'La statue vivante', at: [1440, 1220], look: [0xa8842c, 0xa8842c], prop: 'plinth', hail: '',
    talk: c => c.ask('(Dorée de la tête aux pieds, immobile sur sa caisse. Seuls les yeux te suivent.)', [
      ['Mettre 1 € dans la boîte', () => { if (!c.pay(1)) return; c.xp(8); c.tell('(Elle s’incline, très lentement, te fait un clin d’œil, et redevient statue. Un enfant derrière toi hurle de joie.)'); }],
      ['Attendre qu’elle cligne des yeux', () => { if (c.r() < 0.35) { c.earn(10); c.xp(15); c.tell('(Quatre minutes. Elle craque, éternue, et te lance 10 € en riant : « Vous êtes pire que les pigeons. »)'); } else c.tell('(Tu clignes le premier. Elle n’a pas bougé. Tu as perdu contre une statue.)'); }], ['La laisser tranquille', no]]) },
  { id: 'poete', name: 'Le poète', at: [-1040, 1790], look: [0x2a1c12, 0x6b6f75], prop: 'easel', hail: 'Un poème sur mesure ? Trois euros, rimes comprises.',
    talk: c => c.ask('Une machine à écrire sur un tabouret. « Donnez-moi un mot, je vous donne quatre vers. Trois euros. »', [
      ['« Moto. »', () => { if (!c.pay(3)) return; c.give('poeme'); c.xp(8); c.tell(['« Deux roues, un cœur, et pas de toit : / le vent connaît ton nom par cœur. / Tu doubles le monde par la droite / et le monde, lui, te double ailleurs. »', '« Elle tousse au matin, elle chante à midi, / elle boit plus que toi le samedi. / Si tu tombes, c’est elle qu’on relève en premier : / voilà ce que c’est que d’aimer. »'][Math.floor(c.r() * 2)]); }],
      ['« Radar. »', () => { if (!c.pay(3)) return; c.give('poeme'); c.xp(8); c.tell('« Il ne dort pas, il ne dit rien, / il t’aime à plus de cinquante. / Un éclair blanc, et dans ta main / une lettre très élégante. »'); }],
      ['Passer ton chemin', no]]) },
  { id: 'dormeur', name: 'Le dormeur', at: [-1880, 1060], look: [0x4a5a3a, 0x3a2c22], prop: 'zzz', hail: '',
    talk: c => c.ask('(Il dort à même le trottoir, un carton sur le ventre : « NE PAS RÉVEILLER AVANT 1998 ».)', [
      ['Le réveiller', () => c.tell('« On est en 98 ? » Tu lui dis l’année. Il te regarde longtemps. « Alors laissez-moi encore cinq minutes. »')],
      ['Glisser 5 € sous le carton', () => { if (!c.pay(5)) return; c.xp(20); c.tell('(Il sourit sans ouvrir les yeux. Tu ne sauras jamais s’il dormait.)'); }], ['Le laisser dormir', no]]) },
  { id: 'parieur', name: 'Le parieur', at: [-680, -880], look: [0x7a1420, 0x16171a], prop: 'stool', hail: 'Toi ! Tu sais lever la roue, ou tu fais juste du bruit ?',
    talk: c => c.ask('Un tabouret pliant, une liasse dans la main. « 50 € que tu ne tiens pas 60 mètres sur la roue arrière. Sans tomber. Là, maintenant. »', [
      ['Tenir le pari (50 €)', () => { if (!c.pay(50)) return; c.job({ title: 'Le pari du trottoir', from: 'Le parieur', reward: 130, brief: 'Soixante mètres sur la roue arrière, en une fois ou en plusieurs. Je compte.', win: 'Il compte les mètres à voix haute, puis les billets, lentement, comme si ça lui faisait mal.', steps: () => [{ stunt: { wheelie: 60 }, limit: 75, text: 'Rouler 60 mètres sur la roue arrière' }] }); }],
      ['« Et si je gagne ? »', () => c.tell('« Tu repars avec 130. Si tu perds, je garde tes 50 et je raconte tout au quartier. »')], ['Passer ton chemin', no]]) },
  { id: 'blanche', name: 'La dame blanche', at: [-1890, 1150], look: [0xf4f6fa, 0xf4f6fa], prop: 'veil', night: true, hail: '',
    talk: c => c.ask('Une femme en blanc au bord du bois, immobile, une main levée. « Vous allez vers la porte Dauphine ? Je n’ai pas peur de la vitesse. »', [
      ['La prendre derrière toi', () => c.job({ title: 'La dame blanche', from: 'La dame blanche', reward: 100, brief: 'Roulez doucement dans le virage, après le lac. C’est là que c’est arrivé.', win: 'Tu te retournes à l’arrivée : la selle est vide. Coincé sous la sangle, un billet de 100 €, glacé.', steps: () => [{ to: 'dauphine', pax: { who: 'La dame blanche', warn: '« Doucement… »', fail: 'Tu te retournes : elle n’est plus là. Depuis combien de temps ?' }, maxv: 20, text: 'La conduire porte Dauphine sans dépasser 70 km/h', hold: 1 }] })],
      ['Refuser', () => { c.leave(240); c.tell('« Les autres aussi ont refusé. » Une voiture passe ; quand ses phares s’éloignent, le trottoir est vide.'); }]]) },
  { id: 'rose', name: 'La vendeuse de roses', at: [270, 190], look: [0x9c2228, 0x2a3550], prop: 'bouquet', hail: 'Une rose pour la personne qui vous attend ?',
    talk: c => c.ask('Un seau de roses, un sourire commerçant. « 4 € la rose. Il y a toujours quelqu’un à qui en offrir une, même quand on ne le sait pas encore. »', [
      ['Acheter une rose 4 €', () => { if (!c.pay(4)) return; c.give('rose'); c.tell('Elle l’enroule dans du papier journal. « Ne la gardez pas pour vous. Ça ne marche pas. »'); }],
      ['« Personne ne m’attend. »', () => c.tell('« Avec une moto pareille ? Alors c’est que vous arrivez toujours trop tôt. » ' + c.hint())], ['Passer ton chemin', no]]) },
];

// ---------- phones that ring: an unknown voice sets a challenge (a short mission) ----------
export const BOOTHS = [[60, -200], [-200, 170], [1700, 300], [-900, 1500], [-1300, -700], [900, -1500], [600, 1300]];
export const DARES = [
  f => ({ title: 'L’appel : le sprint', reward: 120, brief: 'Tu as l’air rapide. Prouve-le : ' + f.name + ', avant que je raccroche.', steps: () => [{ to: f.key, timed: 0.88, text: 'Arriver ' + f.name + ' avant la fin du compte à rebours' }] }),
  () => ({ title: 'L’appel : la photo', reward: 130, brief: 'Je collectionne les photos de radar. Il m’en faut une de toi, à plus de 100. L’amende est pour moi.', steps: () => [{ flash: { kmh: 100, n: 1 }, limit: 170, noFine: true, text: 'Te faire flasher à plus de 100 km/h' }] }),
  () => ({ title: 'L’appel : la roue arrière', reward: 100, brief: 'Quatre-vingts mètres sur une roue. Je regarde depuis une fenêtre. Laquelle ? Devine.', steps: () => [{ stunt: { wheelie: 80 }, limit: 110, text: 'Rouler 80 mètres sur la roue arrière' }] }),
  () => ({ title: 'L’appel : les frôlements', reward: 110, brief: 'Cinq voitures frôlées, sans en toucher une. J’aime le travail soigné.', steps: () => [{ stunt: { near: 5 }, limit: 120, text: 'Frôler 5 véhicules sans les toucher' }] }),
  f => ({ title: 'L’appel : le paquet', reward: 140, brief: 'Il y a un paquet sous la tablette. Il ne doit pas être secoué. Porte-le ' + f.name + '. Ne l’ouvre pas.', steps: () => [{ to: f.key, fragile: 1, fragName: 'Le paquet', timed: 1.25, text: 'Porter le paquet ' + f.name + ' sans le cogner', hold: 1 }] }),
  () => ({ title: 'L’appel : le saut', reward: 130, brief: 'Il y a des tremplins dans cette ville. Je veux te voir voler dix mètres.', steps: () => [{ stunt: { air: 10 }, limit: 240, text: 'Sauter 10 mètres sur un tremplin' }] }),
];
export const DARE_TO = [['concorde', 'place de la Concorde'], ['tourEiffel', 'au pied de la tour Eiffel'], ['monceau', 'au parc Monceau'], ['dauphine', 'porte Dauphine'], ['trocaPl', 'au Trocadéro'], ['madeleine', 'à la Madeleine'], ['almaPl', 'place de l’Alma'], ['champerret', 'porte de Champerret']];

// ---------- things standing on the pavements ----------
export const PIANOS = [[1300, 940], [-600, 1210], [1040, -620]];
export const PHOTOS = [[230, -470], [2090, 360], [-1060, 1720]];
export const TUNES = [[0, 0, 4, 4, 5, 5, 4], [4, 2, 0, 2, 4, 4, 4], [0, 2, 4, 5, 7, 5, 4, 2, 0], [7, 5, 4, 2, 0, 2, 4]];
// what a mystery crate holds: [weight, kind, low, high, line]
export const LOOT = [
  [30, 'cash', 15, 45, 'Des billets roulés dans une chaussette.'], [10, 'cash', 80, 160, 'Une enveloppe épaisse. Quelqu’un va la chercher longtemps.'], [12, 'xp', 20, 30, 'Un manuel de pilotage annoté. Tu apprends deux ou trois choses.'],
  [12, 'none', 0, 0, 'Un vieux pneu, et une odeur.'], [10, 'party', 5, 5, 'Des confettis. Et 5 €, au fond.'], [8, 'boost', 0, 0, 'Une petite bonbonne bleue : ta moto pousse plus fort pendant un moment.'],
  [8, 'birds', 0, 0, 'Trois pigeons, très contrariés, qui partent sans dire merci.'], [6, 'play', 0, 0, 'Des billets… de jeu de société. 20 000 en fausse monnaie.'], [4, 'cash', 200, 300, 'Un lingot en chocolat. Sous le papier doré : de vrais billets.'],
];
export const COUNT = { bills: 60, balloons: 30, crates: 16 };
