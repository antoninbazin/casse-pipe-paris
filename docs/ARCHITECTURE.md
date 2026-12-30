# Casse-Pipe Paris — architecture

Jeu de moto en monde ouvert dans le navigateur (ordinateur et téléphone). Rendu three.js (WebGPU, repli WebGL 2), carte réelle
OpenStreetMap autour de l'Étoile (carré de 1,4 km), tout le son est synthétisé. Aucune dépendance serveur : un dossier statique.

## Construire et tester
```
./build.sh                 # régénère public/paris.bin (carte) puis public/app.js (esbuild, un seul fichier)
node test/career.mjs       # joue les 37 missions de la carrière avec un joueur scripté
node test/missions.mjs     # petits boulots et chronos
node test/crash.mjs        # collisions, chutes, passants, police
node test/steal.mjs        # véhicules volés : prise, conduite, police, amende, retour de la moto
node test/finish.mjs       # boîte, figures, tremplins, style, casse, radars, étoiles, activités, imprévus, véhicules prêtés, téléphone, motos, nuit et pluie
node test/ride.mjs  /  node test/traffic.mjs  /  ./test/audio.sh
node test/net.mjs          # multijoueur, contre un relais local (test/broker.mjs)
node test/talkie.mjs       # talkie-walkie et choix du pilote : ordinateur + téléphone, micro simulé, micro refusé
node test/voice.mjs        # le codec de la voix seul (sans navigateur)
node test/peers.mjs /tmp/x.png    # image de deux autres joueurs vus dans la rue
node test/ui.mjs /tmp/x title "mission@390x844t" shop:bar      # captures d'écran (t = téléphone)
```
Paramètres d'URL : `?gl` (force WebGL 2), `?q=fine|fast`, `?salon=CODE` (multijoueur), `?peer=local` (relais de test), `?badge` (simule l'étiquette de l'hébergeur), `?oldmic` (force l'ancien enregistreur du micro), `?t` (temps de démarrage en console).

## Les dossiers
| Dossier | Rôle | À toucher pour… |
|---|---|---|
| `src/content/` | **Le contenu, en données** : chapitres, missions, lieux, boutiques, textes | ajouter du scénario (cas le plus courant) |
| `src/game/` | Les règles du jeu : missions, vie de quartier, joueur à pied, écrans, multijoueur | ajouter une mécanique |
| `src/engine/` | Le monde : ville, circulation, physique de la moto, navigation, chargement par cellules | toucher au rendu ou à la physique |
| `src/audio/` | Son synthétisé : moteur, ambiance, bruitages, musique | ajouter un son ou une boucle |
| `src/net/` | Multijoueur par relais publics MQTT (WebSocket sécurisé), sans bibliothèque | changer la liste `RELAYS` |
| `src/core/` | Bus d'événements, sauvegarde versionnée | — |
| `tools/` | Fabrication de la carte depuis OpenStreetMap | agrandir la carte (`MAP_R`) |
| `test/` | Tests automatiques dans Chrome sans écran | — |

`src/main.js` assemble le moteur, crée le jeu et fait tourner la boucle (caméras, qualité adaptative, heures du jour).

## Comment les systèmes se parlent
`src/game/game.js` construit un **contexte partagé `X`** (monde, moto, joueur à pied, interface, sauvegarde `X.G`, outils) passé à
chaque système. Les systèmes ne s'appellent pas entre eux : ils publient sur le **bus** (`X.bus.emit`) et s'abonnent (`X.bus.on`).

| Événement | Émis quand | Écouté par |
|---|---|---|
| `mission:start` / `mission:step` / `mission:end` / `mission:won` | vie d'une mission | musique, multijoueur |
| `foot` `{on}` | le joueur descend ou remonte | caméra, verrou de la moto |
| `drive` `{on,kind}` | le joueur prend ou quitte un véhicule volé | son du moteur, caméra |
| `punch` `{x,z}` | un coup part | étapes `smash`/`fight`, passants, alarmes |
| `ped:talk` `{ped}` | on parle à un passant | étape `canvass`, répliques |
| `shop` `{on,shop}` / `shop:buy` / `sit` | boutiques et terrasses | musique, étapes `buy`/`sit` |
| `fall` / `up` / `carhorn` / `alarm` / `chase` | chutes, klaxons, alarmes, poursuite | son |
| `tod` `{to}` / `time:skip` | une mission impose une heure, le temps passe en terrasse | éclairage (main.js) |

## Ajouter une mission (aucun code)
Dans `src/content/story-2.js` (ou un nouveau `story-3.js` ajouté dans `game.js`), une mission est un objet :
```js
m('c10_exemple', 9, 'Titre', 'anto', 400, 'Texte du brief.', 'Phrase de victoire.', () => [
  { to: 'ternes', text: 'Rouler avenue des Ternes', hold: 1 },
  { to: 'ternes', foot: true, canvass: 3, text: 'À pied : parler à 3 passants', lines: ['Réplique 1', 'Réplique 2'] },
  { to: 'qg', text: 'Rentrer au bar', timed: 1.1, hold: 1 }], { tod: 'dusk' }),
```
Le 2e argument est le numéro du chapitre (à partir de 0). Un nouveau chapitre = une entrée dans `content/chapters.js`
(`need` = nombre de missions du chapitre). Tous les champs d'étape sont documentés en tête de `src/game/steps.js` :
objectifs (rejoindre, passer, klaxonner, ramasser, filer, semer, rattraper, photographier, acheter, s'asseoir, suivre à pied,
démarcher, renverser, se battre) et contraintes (chrono, vitesse max/min, passager, fragile, au pas, porter, escorte, guide, course).

## Ajouter un lieu, une boutique, une terrasse, un chrono
- **Lieu** : une ligne dans `content/places.js` — `cle: ['Nom de rue', 'mid' | 'far' | x, z]`. Le point est accroché à la vraie rue.
- **Boutique** : une entrée dans `SHOPS` (`content/world.js`) : lieu, type d'intérieur (`bar`, `bakery`, `garage`, `gear`, `kiosk`,
  `station`), enseigne, carte. Effets d'un article : `forme`, `item`, `set`, `play`, `talk`, `open`, `news`, `wear`, `mission`.
- **Terrasse** : une entrée dans `TERRACES`. **Chrono** : une entrée dans `TRIALS` (points de passage et allure pour l'or).
- **Répliques** des passants, potins, titres de journaux : tableaux en bas de `content/world.js`.

## Ajouter un type d'étape (un peu de code)
Dans `src/game/steps.js` : ajouter un objet dans `GOALS` (`enter`, `tick` qui renvoie `true` quand c'est fait ou une phrase
d'échec, `bits` pour l'affichage, `on` pour réagir à un événement), déclarer son champ dans `goalOf`, puis l'utiliser dans une
mission. Une contrainte se déclare de la même façon dans `MODS`. Le test `test/career.mjs` doit ensuite savoir la jouer.

## Performance et taille de carte
- Les immeubles sont construits **par cellules de 150 m** autour de la caméra et libérés au loin (`engine/stream.js`) ; au-delà,
  un volume simplifié texturé les remplace. Agrandir la carte ne grossit donc ni la scène ni le temps de chargement des façades.
- Mobilier et arbres sont masqués avec la distance ; la résolution s'adapte au débit d'images ; ombres sur 200 m autour de la caméra.
- Circulation et piétons sont recyclés autour du joueur (nombre constant quelle que soit la taille de la carte).
- Pour agrandir encore : `MAP_R=900 ./build.sh` après avoir téléchargé un extrait plus large dans `data/` (voir `tools/build-data.js`).

## Sauvegarde
`localStorage`, clé `cp2-save2`, objet versionné (`core/save.js`) : les champs absents d'une ancienne sauvegarde prennent leur
valeur par défaut ; une migration peut être passée à `makeSave`. Si le stockage est refusé, le jeu tourne sans sauvegarder.

## Véhicules volés (`src/game/drive.js`)
Hors mission, à pied, la touche F (ou le bouton à l'écran) prend le véhicule le plus proche : voiture garée, ou voiture, deux-roues
ou vélo arrêté dans la circulation (`traffic.nearVehicle` puis `traffic.take`). La physique `ride` passe alors sur le profil du
véhicule (`PROFILE` dans `engine/ride.js` : accélération, vitesse maxi, braquage, gabarit, deux ou quatre roues) et la moto du
joueur attend à `drive.home`. Un vol rend le joueur recherché 150 s (`drive.wanted`) : `roam.js` envoie des patrouilles tant que
le véhicule est proche ; pris à l'arrêt, c'est l'amende (`WORDS` : 250, 150 ou 60 €) et le véhicule est repris. S'éloigner à pied
fait retomber l'alerte six fois plus vite. Ajouter un type de véhicule = une ligne dans `KIND`, `WORDS` et `PROFILE`.

## Barre d'actions (`ui.context`)
`game.js` (fonction `hud`) dresse à chaque image la liste des gestes possibles ici, avec leur touche : `add(touche, libellé, fn)`
pour un geste, `tip(touche, libellé)` pour un simple rappel. Sur ordinateur la barre montre les touches ; sur téléphone seuls les
gestes deviennent des boutons. Toute nouvelle interaction doit passer par là plutôt que par un bouton fixe.

## Multijoueur (`src/net/net.js`, `src/game/social.js`)
Chaque joueur ouvre un WebSocket sécurisé vers plusieurs relais MQTT publics et publie son état (7 fois par seconde) sur le sujet
`cassepipe2/v3/<CODE>/<id>` ; les doublons reçus par plusieurs relais sont écartés. Rien ne transite directement entre les
appareils, donc pas de problème de box ou de 4G. `net.relays` donne « joints/total », `net.checked` le nombre de relais dont
l'aller-retour est prouvé (le joueur reçoit son propre signal). Ces relais sont publics : n'y faire passer que pseudo et position.
L'aperçu dans Claude bloque les WebSocket : le multijoueur ne marche que sur le site hébergé.

## Écrans de téléphone
Deux blocs CSS dans `public/index.html` : portrait (`max-width:760px` et `min-height:481px`) et paysage (`max-height:480px`).
La classe `body.badge` (posée sur `*.netlify.app`) remonte les pédales au-dessus de l'étiquette de l'hébergeur, en bas à droite.

## Talkie-walkie (`src/net/voice.js`, `src/game/talkie.js`)
Dans un salon, un bouton rond (ou la touche R) se maintient pour parler ; au relâchement le message part à tout le salon.
- **Micro** : ouvert seulement pendant l'appui (`makeMic`), fermé ensuite, donc le témoin d'enregistrement du navigateur ne reste
  pas allumé. La capture se fait sur le fil audio (AudioWorklet), avec repli sur ScriptProcessorNode. `mic.start()` répond `ok` ou
  la raison de l'échec (`denied`, `nomic`, `inuse`, `unsupported`), traduite pour le joueur par `MIC_WHY`.
- **Codec** : pas de MediaRecorder (ses formats diffèrent entre Safari et les autres). Le son brut est ramené à 12 kHz mono, mis à
  niveau, puis compressé en ADPCM 4 bits (`pack` / `unpack`) : 6 ko par seconde, 8 s au plus, lisible par tout navigateur.
- **Transport** : `net.voice(octets)` découpe le message en morceaux de 12 000 caractères (base64), envoyés toutes les 80 ms par
  tous les relais ; à l'arrivée ils sont réassemblés et dédoublonnés, puis `net` émet l'événement `voice`.
- **Écoute** : `audio.voice()` joue le message avec un filtre « petit haut-parleur », un bip avant et un souffle après. Les messages
  se suivent sans se chevaucher, et attendent si le joueur est lui-même en train de parler.
- L'écran Multijoueur propose « Tester mon micro » : deux secondes enregistrées puis rejouées telles que les autres les recevront.
- La première fois, le navigateur demande l'autorisation : cet appui-là n'enregistre rien (le doigt a quitté le bouton pour répondre).

## Pilotes (`CHARS` et `TONES` dans `src/content/people.js`)
Un pilote = un blouson, un pantalon, un casque ; s'y ajoute un teint (visible à pied). Le choix se fait dans Multijoueur > pilote,
est gardé dans la sauvegarde (`G.char`, `G.tone`, `G.look`) et part aux autres dans chaque message d'état (`o`, quatre nombres).
Les autres joueurs sont dessinés avec le modèle de moto du jeu : le type `moto` de `engine/traffic.js` prend une couleur par
exemplaire pour la peinture, le blouson, le pantalon et le casque (`tints`). `motoP` est la même moto garée, sans personne dessus.
Ajouter un pilote = une ligne dans `CHARS`.

## Version « finie » (phase 5) : ce qui a été ajouté, et où

### Pilotage (`src/engine/ride.js`)
`makeRide` tient l'état `S` de ce que le joueur conduit. Entrées dans `S.in` : `thr`, `brk`, `steer`, `rear` (frein arrière ou frein
à main : l'arrière glisse), `pull` (avec les gaz : roue arrière ; avec le frein : stoppie). Ce que le reste du jeu lit : `gear`, `rpm`,
`wh`/`sto` (angle de la roue en l'air), `slide`, `air`, `burn`, et les événements de `S.ev` (`shift`, `jump`, `land`, `drop`, en plus de
`hit`, `fall`, `up`, `kerb`, `smash`). Une moto tourne en penchant : la commande demande un angle, la moto y bascule à sa vitesse
(`roll`), l'angle fait le virage. `S.dir` est la direction réelle du déplacement, distincte du cap `S.a` quand ça glisse.
`world.ramps` liste les tremplins ; `world.ramp(x, z)` donne la hauteur du plancher. Réglages par véhicule : `PROFILE`.

### Effets (`src/engine/fx.js`), ciel (`src/main.js`), horizon (`src/engine/skyline.js`)
- `fx.emit(kind, x, y, z, vx, vy, vz)` et `fx.burst(...)` : particules (`KINDS` : fumée, poussière, étincelles, pluie, confettis…).
  `fx.skid(id, x, y, z, largeur, force)` : traces de pneus. `fx.pool(...)` : flaque de lumière au sol (à rappeler à chaque image).
- `E.sky.set(heure, doucement, pluie)` : `day`, `gold`, `dusk`, `night` (`DAYS` dans main.js), pluie de 0 à 1. La nuit allume les
  fenêtres (nœud `emissiveNode` des façades, une fenêtre sur deux ou trois selon un hachage par travée et par étage), les flaques
  des lampadaires, le phare (un `SpotLight`) et les feux des véhicules. La pluie mouille la route (`ride.wet`), ajoute les gouttes.
- Une mission peut fixer l'heure et la météo : champs `tod` et `wx` de sa définition. Hors mission, `game.js` fait tourner les heures.

### Systèmes de jeu (`src/game/`)
| Fichier | Rôle | Pour ajouter du contenu |
|---|---|---|
| `style.js` | Figures et combo (frôlement, interfile, roue arrière, stoppie, glisse, burn, saut, pointe), compteurs `G.stat` | une figure = un appel `style.trick(k, texte, points, mesure)` |
| `wear.js` | État de la moto `G.hp`, réparation, moto en service | — |
| `spots.js` | Radars (`RADARS`) et tremplins (placés dans des places de stationnement libres) | un radar = une ligne `[lieu, nom]` |
| `events.js` | Imprévus de la rue (halo blanc) | une entrée dans `EVENTS` (`content/activities.js`) |
| `phone.js` | Téléphone : grande carte + repère GPS, activités, trophées, chiffres, Lélé ; pourcentage d'achèvement | — |
| `drive.js` | Véhicules volés **et prêtés** (`drive.job(kind)` / `drive.endJob()`) | — |

### Contenu (`src/content/`)
- `story-3.js` : chapitres 10 à 12. `activities.js` : `ACTS` (sept activités à cinq niveaux, `make(lv)` renvoie les étapes) et `EVENTS`.
- `bikes.js` : `BIKES` (comportement `prof`, carrosserie `look`). `trophies.js` : `TROPHIES` (`[id, titre, texte, test(G, S)]`).
- `items.js` : `DIFFS`, les trois difficultés (facteurs sur les chronos, les rivaux, la police, la casse, les amendes).
- Nouveaux champs d'étape (`game/steps.js`) : `veh: 'van' | 'car' | 'velo' | 'moto'` (étape au volant d'un véhicule prêté),
  `stunt: { wheelie, sto, air, near, ramps, slide, burn, score }`, `flash: { kmh, n, radar }`, `catch: { v }`, et `pace` / `rival` pour `race`.

### Sauvegarde
Champs ajoutés (valeurs par défaut dans `BLANK`, donc les anciennes parties se chargent telles quelles) : `diff`, `hp`, `bikes`, `bike`,
`act`, `stat`, `tro`, `radar`, `jumps`, `style`.


## Navigation (engine/nav.js) — corrigé le 25/11

- Graphe : un nœud par sommet de rue, une arête par tronçon **roulable** (`open(a, b)` : dans la carte, aucun point de l'axe dans un mur). Les données dépassent la limite jouable ; ces tronçons n'entrent pas dans le graphe.
- `route(ax, az, bx, bz)` : chaque extrémité est projetée sur le tronçon le plus proche (`onto`, grille de 120 m), Dijkstra part des deux bouts du premier tronçon et s'arrête aux deux bouts du dernier. Distances en `Float64Array` (en 32 bits, la valeur stockée était arrondie sous celle du tas et le nœud sautait).
- Tout ce qui suit une route en dépend : tracé du GPS, durée des chronos et des pars (`missions.js`), rivaux, filatures, fuyards (`steps.js`).

## Contacts de la moto (engine/ride.js) — ajouté le 25/11

- Un contact dont la moto s'éloigne ne la retient pas (elle est déjà contre l'obstacle, sa vitesse pointe du côté de la normale).
- Une moto dans la marge d'un mur ou d'un véhicule est repoussée le long de la normale (1,2 m/s), sauf par un piéton.
- Deux-roues, gaz tenus, arrêté contre un obstacle : le cap tourne vers la tangente jusqu'à pouvoir repartir le long.

## Tests ajoutés

- `test/nav.mjs` : tous les couples de lieux ont un trajet par les rues, aucun à travers un immeuble.
- `test/unstick.mjs` : la moto n'est jamais piégée contre un mur ou une voiture, et ne les traverse pas.
- `test/autopilot.mjs` : un pilote simple (suit le GPS, tient sa droite, contourne) joue des missions chronométrées avec la physique et la circulation. Résultat variable d'un lancement à l'autre : outil de mesure, pas un test strict.

## Phase 6 (26/11) — modèles, personnalisation, coups, salon à six

### Modèles 3D
- `engine/shape.js` : la boîte à outils. `loft(sections, opt)` (corps lissé passant par des sections `[z, y, largeur, hauteur, e, x, lift]` ; `arc` pour une coque ouverte, `range` pour n'en garder qu'une partie ; les faces regardent dehors quel que soit le sens des sections), `fender`, `rod`, `tube`, `lathe`, `ringX`, `box` / `boxLow`, et `makeBag()` qui fusionne tout ce qu'on y met en **un maillage par matériau et par groupe**.
- `engine/moto.js` : `MODELS` décrit sept machines en données (essieux, colonne de direction, position du pilote, carrosserie en sections, cadre, échappement, accessoires possibles). `buildBike(spec, lod)` assemble ; `set(spec)` reconstruit seulement si la forme change (modèle, accessoires, tenue), sinon ne touche qu'aux couleurs. `lod` : 0 = le joueur (écran et plaque dessinés sur canevas, membres du pilote animés), 2 = un autre joueur (pilote posé une fois, moins de matériaux, couleurs conservées), 1 = copie pour la circulation (cuite en instances). **Ajouter une moto** : une entrée dans `MODELS`, une ligne dans `content/bikes.js`, son identifiant dans `MODEL_IDS` (`content/custom.js`).
- `engine/human.js` : le pilote. Torse lissé, membres en deux segments placés par cinématique inverse (mains sur les poignées, pieds sur les repose-pieds, quel que soit le modèle), casques intégral / jet / cross, blouson cuir / textile / sweat / gilet, sac à dos ou sac de livraison, carrure et taille.
- `engine/cars.js` : `CARS` (dix carrosseries : citadine, compacte, berline, break, SUV, coupé, ludospace, fourgon, taxi, police) en deux lignes de données chacune (ligne de caisse, ligne de pavillon) ; `buildCar` fait la caisse et l'habitacle vitré par `loft`, le pavillon peint et les montants par `arc` / `range`. Le bus garde l'ancien constructeur de `traffic.js`.
- `traffic.js` : types deux-roues `moto`, `motoS`, `motoT`, `motoC`, `scoot`, `scootL` (livreur), garés `motoP`, `scootP` ; `TYPES[k].two` marque un deux-roues. Les patrouilles sont des `police` (gyrophare : `VM.flash` clignote), les poursuivants de bande des `scoot`.
- `tex.js` : `texRoadWear` (rapiéçages, fissures, taches, plaques d'égout), posé sur le bitume en coordonnées monde dans `main.js` (`materialColor × usure`).

### Personnalisation
- `content/custom.js` : palettes, finitions, accessoires, casques, hauts, sacs, carrures, prix. `game/custom.js` : `spec()` (la sauvegarde → la description de la moto), `apply()`, `buy()`, `pack()` / `unpack()` (l'apparence en 18 nombres pour les autres joueurs). Sauvegarde : `G.cust = { bikes: { [id]: { paint, paint2, finish, rim, seat, parts, own } }, own, plate, rider: { helmet, jacket, pack, build, height, visor, pack_c } }` ; les couleurs de tenue restent dans `G.look`, le teint dans `G.tone`.
- `screens.js` : `S.studio(tab, back)` (onglets Moto / Tenue / Pilote), `S.dealer` avec « La voir ». `main.js` : `E.show(on)` fait tourner la caméra autour de la moto derrière la carte et masque le HUD ; il se coupe seul si la carte se ferme autrement.

### Scénario
- `content/story-4.js` : les onze « coups ». Ordre de la carrière (dans `game.js`) : chaque chapitre se termine par son coup, la toute dernière mission reste le départ.
- Étapes nouvelles (`steps.js`, `missions.js`) : `scene: [[qui, réplique]…]` avec `ask: [question, [[réponse, drapeau, réplique, { money, debt }]…]]` ; `if` / `unless: 'drapeau'` ; `chaser: 'suv'` ; `veh: 'scoot'`. `X.flag`, `X.has`, `X.effect`. Drapeaux : `M.flags` (mission) et `G.flags` (gardés). `def.debt` baisse `G.debt` (l'ardoise, 12 000 € au départ) à la première réussite.
- Un coup d'un chapitre déjà fini (ancienne sauvegarde) reste proposé à côté de la mission d'histoire.

### Salon
- `net.js` : l'apparence part quand elle change et toutes les deux secondes, pas à chaque position. `social.js` : un joueur sur sa moto est dessiné par un vrai `buildBike(…, 2)` (table `rigs`) ; une entrée invisible reste dans `peersB` pour les collisions.
- `game/party.js` : courses entre potes (événements `race`, `fin`), rassemblement (`rally`), GPS qui suit un joueur (`follow`). Une course est une mission d'une étape fabriquée à la volée (`def.party`), que `missions.end` ne compte pas dans la carrière.

### Divers
- Écran titre : la caméra tourne lentement autour de la moto du joueur. `public/share.jpg`, `icon-*.png`, `manifest.json` : aperçu du lien et icônes, refaits par `node tools/share.mjs`.
- Tests ajoutés : `vehicles.mjs` (modèles, budget de triangles, circulation), `party.mjs` (six joueurs), `perf.mjs`, `models.mjs` et `look.mjs` (photos de contrôle, sans verdict).

## Phase 7 (26/11, après-midi) — commandes du téléphone, sauvegarde automatique, salon simplifié et missions à plusieurs

### Commandes tactiles (`public/index.html`, `engine/ride.js` → `bindInput`, `main.js`)
- Pouce gauche : `#dir`, UN seul pavé avec deux flèches (`#dirL`, `#dirR`, sans réception des appuis : c'est le pavé qui les reçoit). Le pouce glisse d'une flèche à l'autre sans se lever ; le bord intérieur d'une flèche tourne moins fort (0,55 → 1 sur les 40 premiers pour cent). Pouce droit : `#gas` en bas, `#brk` juste au-dessus (à la place de l'ancien klaxon), `#hornB` plus petit à côté, `#punchB` (à pied) au-dessus du klaxon, le talkie au-dessus du frein (en paysage : en bas, à gauche de l'étiquette de l'hébergeur).
- Le pavé ne déborde jamais sous l'étiquette de l'hébergeur (`body.badge` : largeur des flèches = `min(88px, 50vw − 107px)`). En portrait : compteur au-dessus des flèches, boutons de contexte au-dessus du compteur, carte d'action (`#act`) à gauche de la colonne FREIN/talkie.
- Trois façons de tourner, option « Direction » (`G.steer`, `E.steer(mode)`) : 0 flèches, 1 pouce glissé sur la moitié gauche (`body.slide` : l'ancienne zone `#steer`), 2 flèches + téléphone incliné (`deviceorientation`, roulis selon l'orientation de l'écran ; l'autorisation iOS est demandée sur un appui ; refus → retour aux flèches).
- `bindInput` renvoie `{ tilt(on), tilted }`. Entrées combinées : `S.in.steer = clavier || K.dir || K.drag || K.tilt`.
- Champ de vision : 90° vertical quand l'écran est plus haut que large de beaucoup (rapport < 0,7), 82° en portrait large, 64° sinon.

### Sauvegarde automatique (`game/game.js`, `game/missions.js`)
- Champs ajoutés à `BLANK` : `at` (`{ x, z, a, f }` : la moto, et `f = [x, z, a]` quand le joueur est à pied), `cp` (point de reprise d'une mission : `{ id, key, i, flags, t, cr, par }`), `named`, `steer`, `room`.
- `X.keep(montrer)` écrit la position et sauvegarde. Appelé : à chaque étape de mission (`missions.step`, avec `cp`), à la fin d'une mission (gagnée, ratée, abandonnée : `cp = null`), toutes les 8 s en balade si on a bougé de 10 m, au retour à l'écran titre, et quand la page est quittée ou masquée. Pendant une mission la position enregistrée reste celle du début de l'étape. Au volant d'un véhicule prêté ou volé, c'est la place du véhicule qui est notée.
- Reprise : `place()` remet la moto dès le chargement (l'écran titre tourne autour) ; `begin()` remet le pilote à pied s'il l'était (`afoot()`), puis, cartes fermées, `missions.resume(cp)` relance la même mission (`start(def, cp)` : même graine `key`, donc mêmes étapes ; réponses `flags`, temps écoulé, chutes et temps de référence repris) à l'étape `i`. `step()` se charge du reste (véhicule prêté, personnages, chrono de l'étape).
- `missions.savable(def)` : tout sauf course entre potes, chrono et imprévu de rue. Une sauvegarde qui pointe hors carte, dans un mur ou vers une mission inconnue est ignorée.
- Pseudo : champ `#pseudo` sur la première carte d'une partie (`screens.js` → `pseudoField`) ; pour une ancienne sauvegarde sans pseudo tapé, sur la carte « Le jeu a encore changé » (drapeau `guide8`). Le baptême du chapitre 6 propose de garder ce pseudo.
- Recommencer : `E.restart()` (`main.js`) = `game.reset()` + retour au départ + `play()` ; demandé deux fois sur l'écran titre (« Recommencer la carrière ») et depuis la carte Carrière (`S.restart`). Pseudo, tenue et réglages sont gardés.
- `ui.saved()` : l'étiquette « ✓ Partie enregistrée » (`#saved`) à chaque point de reprise.

### Salon (`game/social.js`, `game/party.js`, `net/net.js`)
- Carte unique. Hors salon : pseudo, « Créer un salon » (code de cinq lettres prononçable), « Retrouver le salon X » (`G.room`), ou un code à saisir. En salon : « Inviter » (`navigator.share`, sinon copie du lien), une ligne par pote (`.peer` : distance, mission en cours ; « Faire sa mission », « Le rejoindre », « GPS »), messages tout faits (`chat`), course, rassemblement, tournée (`round`), puis pilote, talkie (carte à part), quitter. L'adresse de la page suit le salon (`?salon=`), pour le rechargement et l'écran d'accueil.
- HUD : bouton `#bCrew` (👥 + nombre de pilotes ; touche P). Écran titre : le bouton Multijoueur dit le salon et le nombre en ligne ; « Jouer » sur la carte lance la partie.
- Cartes : `social.dots` (mini-carte : pastille bleue avec l'initiale, repoussée au bord quand le pote est loin), `social.map()` (téléphone : pastille et nom). Étiquettes 3D grossies avec la distance (jusqu'à 420 m), avec la distance écrite, dorées pour l'équipe d'une mission ; un message tout fait s'y affiche six secondes.
- `party.join(id)` : à côté d'un pote d'un coup (dernière position reçue, place libre cherchée autour de lui) ; refusé en mission, au volant d'autre chose, dans une boutique. Un rassemblement propose le bouton « Rejoindre X » (`party.chips`).
- État d'un joueur : deux champs de plus, `m` (les véhicules de sa mission : `[[type, x, z, cap, couleur]…]`, redessinés chez les autres par `social.actors`) et `j` (de qui il fait la mission). `net.id`.

### Missions à plusieurs (`game/coop.js`)
- Celui qui lance une mission la mène ; elle ne tourne que chez lui. Événements du salon : `m1` (la mission et son étape : à chaque étape et toutes les 2,5 s), `m2` (fin), `mj` / `ml` (entrer dans l'équipe / en sortir), `mh` (un équipier a fait quelque chose : `reach`, `pick`, `honk`).
- Un pote à moins de 60 m au lancement entre d'office dans l'équipe ; les autres ont un bouton pendant 25 s (touche Y), puis la ligne du pote sur la carte du salon.
- Équipier : objectif, GPS et halo (bleu) du meneur ; `coop.objective()`, `coop.target()` (le meneur lui-même quand l'étape n'a pas de cible), `coop.dots()`. Il valide une étape « rouler jusqu'à » simple (`kind(st) === 'reach'` : ni à pied, ni véhicule prêté, ni dialogue, ni contrainte de conduite), ramasse les objets d'une étape `collect`, et son klaxon compte pour une étape `honk`.
- Fin : `missions.credit(id, médaille)` chez l'équipier présent (à moins de 400 m, ou qui a aidé) : prime de base, XP, mission comptée dans sa carrière (chapitre suivant s'il y a lieu ; une activité n'avance que si c'était son niveau). Trop loin : rien, et on le lui dit.
- Rouler groupés (à moins de 35 m d'un pote qui roule) : 5 € toutes les 45 s.
- Pour rendre un autre type d'étape jouable à plusieurs : l'ajouter à `kind()`, l'envoyer dans `pack()`, le traiter dans `help()` (meneur) et dans `C.tick` (équipier).

### Tests ajoutés
- `test/save.mjs` (28) : pseudo, sauvegarde en balade, point de reprise à chaque étape, reprise après rechargement (même mission, même étape, mêmes réponses, à pied ou au volant du véhicule prêté), fin de mission, sauvegarde abîmée, recommencer la carrière.
- `test/coop.mjs` (40) : trois joueurs sur un relais local : salon créé en un appui et ouvert par son lien, cartes, mission à plusieurs (étape validée par un équipier, objets, klaxon, prime et carrière, joueur trop loin), véhicules de mission vus par les autres, messages, tournée, rejoindre un pote, rassemblement, meneur qui se déconnecte.
- `test/soak.mjs` (9) : la boucle du jeu tourne seule (seul le dessin est sauté), vrais appuis tactiles sur GAZ, flèches et FREIN, sauvegarde toute seule, rechargement et « Continuer ».
- `test/touch.mjs` (62) : flèches, glisser d'une flèche à l'autre, deux pouces, FREIN au-dessus de GAZ, rien ne se chevauche, les deux autres modes de direction.

### Cartes (`game/ui.js`) — ajouté le 26/11 après un retour sur l'écran titre
- `ui.open(kind, (c, m) => …)` : une carte qu'on peut simplement quitter met dans `m.x` ce que « quitter » fait (fermer, revenir à la carte d'avant, remettre la caméra…). Elle reçoit alors une croix (`.xw > .x`, collée en haut à droite pendant le défilement), Échap l'appelle, et un clic à côté aussi quand la carte assombrit le jeu (`#modal` hors disposition `shop`).
- Écran titre : un clic sur la couche au-dessus d'un bouton du menu appelle `m.x()` puis clique ce bouton ; le menu n'est donc jamais mort sous une carte. Seul un appui commencé sur la couche compte (l'appui qui ouvre une carte peut s'y terminer).
- Sans `m.x` (chapitre, dialogue, quiz, mini-jeu, résultat, comptoir de boutique) : pas de croix, la carte attend sa réponse.
- `test/title.mjs` : l'écran titre avec de vrais clics et de vrais appuis.

## Phase 8 (26/11, fin d'après-midi) — la grande carte

### Données (`tools/merge-osm.js`, `tools/build-data.js`)
- `data/osm2/tXY.json` : 36 tuiles de l'API OpenStreetMap (`/api/0.6/map.json?bbox=…`), 6 × 6, 767 m chacune. `tools/merge-osm.js` n'en garde que ce qui sert (bâtiments, rues, eau, verdure, ponts, relations multipolygones, arbres, lampadaires, passages) → `data/paris-wide.json`.
- `tools/build-data.js` (`MAP_R`, 2200 par défaut) → `public/paris.json` `{ c, R, w, b, r, s, g, t, l, x, f }`, en mètres depuis l'Arc (x vers l'est, z vers le sud). Nouveau : `w` = eau, morceaux `{ p: contour, o: trous, d: 1 si c'est la Seine }` (union de l'eau, moins les îles et les tabliers de pont) ; `br` sur les rues qui sont des ponts ; bois plantés d'arbres sur une grille ; relations (`stitch`) pour les bâtiments à cour et les plans d'eau.
- Pour agrandir encore : télécharger d'autres tuiles, relancer merge-osm puis `MAP_R=… ./build.sh`. Rien d'autre n'est lié à la taille.

### Ce qui permet au moteur de tenir la taille
- `segIndex(segs, cell, pad)` et `pointIndex(flat, step, cell)` (`engine/city.js`) : tout ce qui demandait « quelles rues près d'ici ? » passe par une grille au lieu de parcourir la carte.
- `engine/stream.js` : par case de 150 m, la silhouette des immeubles (`stand`, un quadrilatère par façade, la texture se répète en hauteur) est fabriquée quand le joueur est à moins de `see` (820 m téléphone, 1 050 m ordinateur) et libérée à `see + 250` ; le détail (`make`) à moins de 330 m, lâché à 520 m. `update(x, z, all, range)` : `all` après un saut (reprise, « rejoindre un pote »).
- **Libérer un objet** : `free(o)` dans stream.js appelle `geometry.dispose()` **et** `o.dispatchEvent({ type: 'dispose' })`. Le second est indispensable avec three/webgpu quand le matériau est partagé (sinon l'objet reste référencé par le matériau).
- `buildFurniture` : `inst(geo, mat, list, cast, r, R)` fait un lot par case de 150 m ; `main.js` les montre à moins de `r` (en roulant) ou `R` (à l'arrêt). Arbres : même principe.
- `engine/traffic.js` : `pickRoad(f)` tire une rue parmi celles des 5 × 5 cases de 150 m autour du joueur ; la règle d'apparition (95 à 300 m, jamais devant la caméra) n'a pas changé, la densité non plus.
- `engine/nav.js` : `CORE` (672 m) borne les lieux de l'histoire ; `spare` (44 emplacements du premier quartier), `far` (90 emplacements ailleurs), `core(x, z)`, `linked` (nœuds reliés au réseau principal : les autres sont ignorés).
- `engine/skyline.js` : `TOWER(D)` (position réelle de la tour d'après le centre de la carte), `towerSolids(D)` (ses quatre pieds), `buildSkyline(scene, D)`.
- `buildGround` : la Seine est un trou dans le sol (`cap` avec trous), eau à `DEPTH`, murs de quai ; `ground.waters` est ajouté aux obstacles dans `main.js`.

### Contenu qui utilise la carte
- `content/places.js` : dernier bloc = lieux réels avec leurs coordonnées ; `FAR` = leurs clés. Ajouter un lieu : une ligne, et sa clé dans `FAR` s'il peut servir de destination lointaine.
- `content/world.js` : `TRIALS` (les quatre derniers sont les grands chronos), `SIGHTS` (lieux à découvrir : identifiant, nom, position, rayon, nom court pour la carte).
- `content/activities.js` : `longCourse(def, h)` transforme un petit boulot de livraison sur deux en longue course (content/v1.js est généré et n'est pas modifié) ; le taxi prend son dernier client dans `FAR`.
- `game/roam.js` : `roam.sights`, `G.sights` (sauvegarde) ; `game/phone.js` : `frame()` (cadre de la carte), `plan()` (fond gardé tant que le cadre ne bouge pas), `P.px(x, z)`.
- `test/bigmap.mjs` (27) : données, GPS par les ponts, eau, tour, immeubles et trafic loin du centre, mémoire après huit traversées, découvertes, grands chronos, longues courses, reprise d'une sauvegarde aux Batignolles.

## Interface (CSS de `public/index.html`)
Le `<style>` suit dix parties numérotées (jetons `:root`, base, HUD, commandes tactiles, cartes, titre et chargement, effets, portrait, paysage, mouvement réduit). Couleurs, ombres, courbes et icônes viennent des variables de `:root` : changer l'allure du jeu se fait là.
Règles : animer avec `translate` / `scale` / `rotate` (les éléments centrés utilisent `transform`) ; remplissage `backwards` et non `both` (sinon `:hover` / `:active` sont écrasés) ; survol seulement sous `@media (hover:hover)` ; les décors sont des pseudo-éléments (`::before` / `::after`) pour que le JS puisse remplacer le texte des boutons sans les perdre. Le JS ne pose que des classes et des textes ; les scripts de la page (bas de `index.html`) règlent `--s` de `#fx` selon `#kmh`, rejouent `.bump` quand `#comboP` ou `#gear` changent, et donnent à `#combo` le bas de `#obj` et des touches d'aide (`--obj-b`, `--ctx-b`) pour que le score ne soit jamais recouvert. Un message qui part passe par `.toast.out` / `#sub.out` (`ui.js`, `leave` et `showSub`) : jamais de `remove()` sec.
Sur ordinateur les touches d'aide (`#ctx`) forment une colonne au-dessus de la petite carte (`body:not(.touch) #ctx`, qui l'emporte sur les blocs téléphone) ; la petite carte (`nav.draw`) change de rayon avec la vitesse (`zoom(v)` dans `engine/nav.js`, 110 m à l'arrêt, 340 m au-delà de 144 km/h, amorti).
`ui.alert(étiquette, titre, texte, montant)` affiche un grand bandeau centré (`#alert`) pour les moments importants (amende, saisie du véhicule par la police : `roam.js`, `end()`) ; il se fond tout seul et reste dans le journal. Le compteur `#speed` est visible en vue pilote aussi (en bas à droite sur ordinateur) : il n'est caché qu'à pied.
La moto du joueur, quand il n'est pas dessus, est marquée sur les deux cartes par `nav.motoMark` (pastille bleue avec une moto ; collée au bord de la petite carte quand elle est hors portée ; étiquette « Ma moto » sur la grande).
Pendant qu'on tient GAZ sur la moto, `#gas` porte les classes `hold` et `lift` (posées par `hold()` dans `ride.js`) : trois chevrons (`#gas::before`) rappellent que glisser le pouce vers le haut lève la roue avant ; sur FREIN (au-dessus de 6 m/s) les mêmes chevrons, retournés et placés SOUS la pastille, rappellent qu'un glissé vers le BAS lève la roue arrière (stoppie : `hold()` lit `clientY - y0` pour FREIN et `y0 - clientY` pour GAZ, seuil de 26 px) ; pendant ce geste l'autre pastille s'estompe. La pastille du score (`#combo`) tremble quand le multiplicateur monte, brûle selon `data-heat` et part en fumée en disparaissant (`.pouf`, `data-end` = `bank` ou `lose`, marqué par `style.js`) : tout cela est dans le script de `index.html` et le CSS, le jeu n'écrit toujours que le texte et l'attribut `hidden`.
La caméra casque (`main.js`, vue `ride`) suit la vraie tête du pilote pendant une roue arrière (`bike.rider.matrixWorld`) : la moto bascule dans le groupe `tilt`, pas dans la racine `bike.group`.

Note de fusion (phase 10) : cette section vient du cousin d'Anto, qui a refait l'interface sur la version d'avant la grande carte. Sur la carte du téléphone à deux échelles (`game/phone.js`), la pastille « Ma moto » est ramenée sur le bord du cadre quand la moto est hors du cadre. Tests : `test/interface.mjs`.

## Phase 11 (26/11, soir) — métro, taxi, glisse, motos rares, grandes virées, patrouille de vingt secondes

### Se déplacer sans la moto (`content/moves.js`, `game/moves.js`, `game/gear.js`)
- `content/moves.js` : `STATIONS` (26 vraies stations : identifiant, nom, latitude, longitude ; converties en mètres depuis l'Arc), `TICKET` (2 €), `TAXI` (`base` + `per100` par 100 m de route), `FETCH` (20 €, faire venir sa moto), `GEAR` (rollers, skate, trottinette : vitesse `v`, reprise `acc`, frein naturel `drag`, cachette `at`, indice `hint`). Ajouter une station ou un objet : une ligne.
- `game/moves.js` → `X.moves` : `pave(x, z, R, clear)` (un bout de trottoir libre près d'un point : sert aux bouches, au taxi, aux cachettes) ; `stations` (bouche posée sur le trottoir le plus proche, dessinée en `InstancedMesh`) ; `offer()` (pastille « Prendre le métro » à pied à moins de 4 m) ; `metro(s)` (carte des stations, la plus proche d'abord) ; `go(de, vers)` ; `fare(x, z)` et `taxi(x, z)` (vers le repère posé sur la carte du téléphone, refusé à moins de 150 m) ; `canFetch()` / `fetch()` (la moto amenée sur la chaussée à moins de 90 m). Règle commune `blocked()` : pas dans une boutique, pas au volant d'un véhicule pris, pas à terre, et pendant une mission seulement si l'étape en cours est `foot`.
- `game/gear.js` → `X.gear` : ce qui est trouvé est dans `G.wheels` (et non `G.gear`, qui est la liste des blousons et casques). `next()` (touche B ou pastille) passe de l'un à l'autre puis à la marche ; `cur()` rend l'objet chaussé, ou rien dès qu'on ne peut plus rouler (boutique, chaise, à terre, bras chargés). `game/foot.js` lit `cur()` : vitesse `v`, pas de fatigue, glisse (`foot.glide`), FREIN freine puis recule au pas.
- La marche n'est plus limitée à 400 m de la moto (`afoot()` dans `game.js`) : une partie reprise remet le joueur à pied là où le métro l'a laissé.
- Sur le trottoir, une moto rare à prendre ou une bouche de métro passent avant « Parler au passant » (`hud()` dans `game.js`), sauf pendant une étape où il faut démarcher les passants.

### Motos (`content/bikes.js`, `engine/moto.js`, `game/rares.js`, `game/screens.js`)
- `BIKES` : 7 motos de série, 5 pièces de collection (`rare: 1`, chacune son modèle dans `MODELS` : `retro`, `cafe`, `bobber`, `scrambler`, `endurance`, dérivés d'un modèle de série par `variant(base, {...})`), et les 20 motos rares des rues (table `STREET` : nom, modèle, peinture, finition, jantes, selle, accessoires, adresse → `{ street, where, look }`). `MODEL_IDS` (`content/custom.js`) ne fait que s'allonger : son rang part dans les messages du salon.
- `game/custom.js` : `spec(id)` prend la livrée `look` d'une moto des rues comme valeurs de départ ; le joueur peut la repeindre ensuite.
- `game/rares.js` → `X.rares` : `list` (garée sur le trottoir de la rue la plus proche de son adresse), modèle 3D fabriqué à moins de 240 m et libéré au-delà de 340 m (avec l'événement `dispose`), `offer()` (« Voler « nom » », à pied, hors mission), `steal(r)`, puis c'est la patrouille qui tranche : `busted()` (150 €, la moto retourne dans sa rue, le joueur retrouve la précédente) ou `cleared()` (gardée).
- `game/screens.js` : dans « Pilote & moto » (`studio('moto')`), « Ta moto · n au garage » change de moto et « Acheter une autre moto… » ouvre le catalogue (`dealer`), qui range les cinq pièces de collection sous leur titre ; les motos des rues n'y sont jamais.
- Garages et boutiques de moto (`SHOPS`, `content/world.js`) : Lélé, Étoile Motos, et quatre nouveaux (`garage2` à `garage5` : Batignolles, Passy, Neuilly, Champ-de-Mars). Entrée de carte `open: 'paint'` = le même atelier de personnalisation, avec retour au comptoir. `doorOf(p)` (`game/roam.js`) cherche la porte jusqu'à 40 m le long de la rue quand la façade d'en face n'en offre pas.

### Grandes virées (`content/grand.js`)
Dix missions de 8 à 11 étapes, écrites comme les autres (`build: () => [étapes]`), avec en plus `at` (le lieu de leur halo ✪), `grand: 1`, et pour l'une `walk: 1` (aucun véhicule : le pilote descend dès le début, remonter est refusé, métro et taxi restent ouverts). Proposées à partir du chapitre 2 tant qu'elles ne sont pas faites (`missions.js`, type 6) ; la carrière les liste (GPS vers le halo, ou rejouer). En ajouter une : une entrée dans `GRAND`.

### La patrouille abandonne (`game/roam.js`, `game/steps.js`)
`CHASE = 20` dans les deux fichiers. En balade : au bout de vingt secondes sans avoir rattrapé le joueur, la patrouille disparaît, les étoiles tombent à zéro et l'avis de recherche d'un véhicule volé est levé (`roam.chaseLeft()` alimente le compte à rebours de l'objectif). En mission : une étape `chase: true` (police) est gagnée de la même façon ; `chase: 'gang'` et `chaser` (les bandes, les hommes de main) ne lâchent pas.

### Divers
- `X.side(p, false)` (`game.js`) : sur un trottoir étroit, le point à pied se rapproche de la bordure au lieu de finir dans le mur.
- Tests : `test/bot.mjs` (le joueur automatique de `career.mjs`, partagé), `test/grand.mjs` (18), `test/moves.mjs` (44), `test/garage.mjs` (40).

## Phase 12 (27/11) — retours des joueurs : la poignée, les radars, les poursuites, les échecs, le ciel, la vie de rue

### La poignée de gaz (`engine/ride.js`)
- `S.eng` : le régime du moteur (compte-tours, son) ; `S.rpm` reste le régime que donne le rapport engagé. `S.flare` : la montée de régime à chaque ouverture des gaz (elle retombe en une fraction de seconde).
- À l'arrêt, les `BLIP` premières secondes de gaz (0,17 s) ne font que monter le régime (embrayage encore débrayé : un « coup de gaz ») ; au-delà l'embrayage patine (`slip`) et tient le moteur dans son couple en première.
- Courbe de couple `tq` : creuse en bas, pleine au milieu, plus faible à la zone rouge (les véhicules à un seul rapport gardent l'ancienne).
- `S.limit` (m/s, 0 = aucun) : vitesse que la moto ne dépasse pas ; au-dessus, elle ralentit toute seule. Posé par `game/spots.js`.

### Radars (`game/spots.js`)
`S.ahead` = le radar devant sur cette route à moins de `WARN` (200 m), avec sa distance : annoncé une fois par approche (fort au-dessus de `FAST`), affiché à côté de la vitesse (`#lim`, mis à jour dans `main.js`). Option « Limiteur radar » (`G.lim`, touche L, `X.limiter()`) : `ride.limit = LIMIT` tant que le radar est devant et jusqu'à 22 m après. Suspendu pendant une étape de mission qui demande de se faire flasher.

### Poursuites (`game/steps.js`, `game/roam.js`)
`SHAKE` = 70 m d'avance pendant 2,5 s pour semer ; abandon au bout de `CHASE` = 20 s (police) ou `GANG` = 30 s (bandes, hommes de main). Les poursuivants des missions ralentissent de 8 % par échec à la même étape (`M.ease`, trois fois au plus) et n'approchent pas un pilote à terre. La patrouille de balade part 45 m derrière, roule moins vite qu'avant, et son départ (semée ou lassée) lève aussi l'avis de recherche.

### Échec d'une étape (`game/missions.js`, `game/screens.js`)
- `lose(why)` (une étape a mal tourné) ≠ `fail(why)` (le joueur abandonne ; c'est aussi ce qu'appellent les tests).
- `lose` garde le point de reprise de l'étape (`G.cp`) et l'endroit où elle a commencé (`G.at`) dans la sauvegarde tant que la carte « Mission ratée » (`screens.failed`) est ouverte : « Reprendre à cette étape » → `X.putBack(at)` puis `start(def, cp)` ; « Passer cette étape » à partir du deuxième échec (`fails[id:étape]`, compté pour la session) ; « Abandonner » efface le point de reprise. Les missions non reprenables (course entre potes, chrono, imprévu de rue) gardent l'ancien comportement.

### Sauvegarde (`core/save.js`, `main.js`)
`store.ok` (faux si l'écriture a échoué : le jeu le dit), `store.backup()` avant toute remise à zéro (clé `.bak`), `game.spare` / `game.recover()` → bouton « Récupérer la partie effacée » de l'écran titre. « Recommencer la carrière » ouvre une carte de confirmation (« non » par défaut) au lieu du double appui. `navigator.storage.persist()` est demandé au premier démarrage.

### Ciel (`main.js`, `game/game.js`)
- `setDay(heure, lent, pluie)` : `lent` = `true` (glissement de `GLIDE` = 80 s) ou un nombre de secondes. Pendant un glissement, la lumière d'ambiance (PMREM) est redessinée toutes les `ENV_EVERY` = 5 s, en `ENV` = 128 px par face, dans la même texture (`envRT`) : plus d'allocation ni de gros recalcul au changement.
- Au démarrage, une image est rendue en nuit pluvieuse derrière l'écran de chargement : tout ce que la nuit et la pluie demandent au processeur graphique est prêt avant de jouer.
- `HOURS` (game.js) : un jour entier dure environ quarante minutes ; une averse toutes les dix minutes au plus, annoncée par un glissement de 45 s. Une mission qui impose une heure l'amène en 8 s et la rend en 30 s.

### Vie de rue (`content/street.js`, `game/street.js`)
- `ODD` : 26 personnages. Chacun a un lieu (`at`), une tenue, un accessoire (`prop`, modèles dans `PROPS`), une phrase lancée au passage (`hail`) et une fonction `talk(c)` qui construit ses cartes avec le petit vocabulaire `c.ask / c.tell / c.pay / c.earn / c.give / c.foil / c.job / c.hint / c.move…` (liste en tête de `content/street.js`). En ajouter un : une entrée.
- `X.street` : `odd`, `bills` (60 billets cachés + ceux, éphémères, d'un sac perdu), `balloons` (30), `crates` (16, reviennent après 7 à 11 min), `booths` (7 cabines qui sonnent : `DARES`), `pianos`, `photos`. `offer()` donne l'action à pied (branchée dans `hud()` après les motos rares et le métro) ; `tick(dt, playing, free)` ramasse, éclate, fait sonner, et déclenche de temps en temps `happen('cash' | 'ufo' | 'fire')` ; `shots(x, z)` joue des coups de feu (appelé par l'imprévu « braquage » de `content/activities.js`) ; `people(out)` ajoute les personnages proches à ceux que `traffic` dessine ; `stats()` pour le téléphone ; `reset()` pour une nouvelle carrière.
- Placement : `stand(x, z)` = le bout de trottoir libre le plus proche, à l'écart des bouches de métro, motos rares, portes de boutiques et de ce qui est déjà posé. Billets, ballons et caisses sont tirés d'un générateur à graine fixe (les mêmes endroits pour tout le monde), quelques-uns par image après le démarrage (`settle()` pose tout d'un coup, pour les tests).
- Sauvegarde : `G.street` = `{ met, f, n, inv, cash, pop, at, foil, fooled, crates, ufo, dares }`.
- Tests : `test/feel.mjs` (29), `test/retry.mjs` (19), `test/street.mjs` (55).

## Phase 13 (30/12) — rendu : lumière, façades, véhicules, rue, poids

### Fichiers et poids
- `public/paris.bin` (`src/core/pack.js`, écrit par `tools/build-data.js`) remplace `paris.json` : coordonnées sur une grille de 5 cm, écarts en varints, le tout compressé dans le fichier. 1,2 Mo au lieu de 8,3 Mo (2,8 Mo compressé). `load(url, progress)` donne les octets reçus : la barre de l'écran de chargement avance pour de vrai.
- `public/tex/*.webp` (`tools/pictures.py`) et `public/props.glb` (`tools/props.mjs`) : mêmes sources libres, simplifiées et recompressées. Carte, objets et images sont demandés en même temps que `app.js` s'exécute.
- `build.sh` ne change pas. Les originaux des photos ne sont pas dans le dépôt : les deux outils disent où les prendre.

### Lumière (`engine/light.js`)
- `DAYS` : les heures (jour, or, crépuscule, nuit). `L.set(nom, glisse, pluie)`, `L.tick(dt)`, `L.aim(x, z)` à chaque image. `glowing` : les fonctions appelées quand l'heure change (vitrines, lampes, phares, affiches).
- `cityLight(D)` peint la ville vue d'en haut : ciel visible (les rues étroites sont plus sombres), réverbères, chaussées éclairées, vitrines. `StreetLight` est une lumière hémisphérique qui lit cette image : des milliers de lampes pour le prix d'une.
- Deux cartes d'ombre : une fine autour du joueur (chaque image), une large (toutes les 4 à 6 images) où ne sont dessinés que les objets de la couche 1 (`mesh.layers.enable(1)`).
- Le ciel suit le joueur (`L.aim`) : sinon ses coins sortent du champ de la caméra aux bords de la carte et laissent un trou noir.

### Image (`engine/post.js`)
Quatre niveaux : 0 étalonnage seul ; 1 + halo et grain ; 2 + ombres de contact (GTAO à demi-résolution), flou de vitesse, rayons du soleil ; 3 + reflets sur la chaussée mouillée. `?lv=n` force un niveau. Automatique : téléphone 1, WebGPU 3, WebGL 2 ; `pace` (main.js) baisse le niveau puis la résolution quand les images viennent trop lentement.

### Façades (`engine/fronts.js`, `fronttex.js`, `frontmat.js`, `stream.js`)
- Une cellule de 150 m se construit par tranches de quelques millisecondes (`startCell(...).step(ms)`). Niveau 2 autour du joueur : fenêtres en retrait, appuis, balcons, lucarnes, cheminées, boutiques en bois avec une pièce derrière la vitre, plaques de rue. Niveau 1 au-delà. Plus loin, des volumes simples.
- Le style (`y` dans la carte : 0 haussmannien, 1 verre, 2 années 30 à 70) vient d'OpenStreetMap quand il le dit, de la hauteur et de l'emprise sinon. Les murs mitoyens ne sont pas dessinés.

### Rue (`engine/extras.js`, `props.js`, `trees.js`)
- `streetExtras` parcourt les avenues et pose kiosques, abribus, vélos en libre-service, fontaines, bouches de métro et armoires là où le trottoir est assez large ; tout sauf les armoires arrête la moto (`world.block`). La peinture au sol (flèches, BUS, vélo, 30), les plaques d'égout et les grilles sont des décalcomanies d'une seule image.
- Aucune marque ni aucun modèle d'exploitant : affiches, logos et mobilier sont inventés.

### Véhicules (`engine/cars.js`, `moto.js`, `human.js`, `traffic.js`)
- Une voiture = une carrosserie, une peau peinte (flancs, dessus, avant, arrière) et des roues. Ajouts : sportive, cabriolet, rétro, micro, électrique, limousine, pick-up, camion, ambulance, poste, benne. `sport` se conduit (`PROFILE.sport`).
- Motos ajoutées en boutique : maxi-scooter, électrique, aventure, bagger, roadster musclé ; collector : flat track. Les identifiants sont ajoutés à la fin de `MODEL_IDS` : l'ordre compte pour les sauvegardes et le salon.
- Les piétons ont un visage, une coiffure, des coudes et des genoux ; toujours des pièces instanciées.


## Phase 14 (30/12, après-midi) — moteur refait contre les saccades, personnages réalistes, ville ouverte

### Ce qui coûtait cher, et ce qui a changé
Une image prenait 36 ms de JavaScript sur la machine de mesure (WebGL 2, à 20 m/s) : plus de 1 100 appels de dessin à 35 µs chacun, 1 700 objets dont les matrices étaient recalculées, deux cartes d'ombre pleines de détails, et la ville construite dans la page. Elle en prend 7, avec 165 appels. Trois règles à garder :
1. **Un matériau par famille, un objet par lot** (`engine/uber.js`). Les images sont rangées dans des textures à couches ; chaque sommet porte le numéro de sa couche, sa rugosité, son métal, sa lampe. Tout ce qui se répète est un `Pool` : une géométrie, un appel, quelques nombres par exemplaire (`pool.a.iA`…, `pool.n`, `flush()`). WebGPU n'accepte que huit tampons de sommets : les champs d'un exemplaire partagent un seul tampon.
2. **Rien de long dans la page** (`src/worker.js`, `engine/town.js`). Deux ateliers peignent les images, lisent la carte, posent le sol, calculent la lumière de la ville et construisent les immeubles à la demande. La page n'envoie qu'une pièce finie par image à la carte graphique. `src/shim3.js` remplace three.js dans les ateliers (`build.sh` fait l'alias).
3. **Ce qui ne bouge pas n'est redessiné dans les ombres que si l'on s'est déplacé** (`engine/light.js`) : couche 1 = immobile (grande carte, à la demande, `L.stale`), couche 2 = mobile (petite carte, à chaque image, avec des volumes simples à la place des véhicules).

`post.at` était figé par `Object.assign` : la qualité ne baissait jamais. Elle part maintenant bas et monte par paliers tant que les images arrivent à l'heure (`pace` dans `main.js`), et le niveau tenu est retenu (`localStorage.cp2q`). `slim` réduit la distance des petits objets en dernier recours.

### Lumière
- `cityLight` garde aussi la hauteur des toits (4e canal, mètres × 4) ; `L.roof(x, z)` la rend au jeu (hélicoptère, parachute).
- Les surfaces lisses suivent leur rayon réfléchi au-dessus de cette carte (`StreetLightNode`) : une carrosserie reflète la rue où elle se trouve, avec les fenêtres allumées la nuit. Coupé au niveau 0 (`L.fine`).
- `L.eye` : l'œil s'habitue à l'ombre des rues étroites, et la brume s'éclaircit en altitude.

### Personnages (`engine/people.js`, `engine/human.js`, `tools/people/`)
- Dix passants et deux pilotes tirés des ressources de base de MakeHuman (domaine public) : corps, vêtements ajustés, visages, coiffures ; logos effacés, tissus rendus gris pour prendre une couleur. `tools/people/make.py` (Python, numpy, Pillow ; les données de MakeHuman ne sont pas dans le dépôt) puis `pack.mjs` → `public/people/people.bin` et une image par corps.
- Dix-neuf os. Toutes les poses (`CLIPS`) de tous les corps sont calculées au démarrage et rangées dans une texture ; chaque sommet lit ses os. Une personne coûte une ligne dans un `Pool`. Ajouter un geste : une entrée dans `CLIPS`, puis `personne.clip = 'nom'`.
- Le pilote du joueur est posé à chaque image (mains au guidon, pieds aux repose-pieds) ; ceux de la circulation sont posés une fois puis fondus dans leur machine. La moto du joueur est un seul objet (`makeKit` dans `moto.js`) : `bike.mats.paint.color` marche toujours.

### Ville ouverte (`content/gta.js` = les données)
- `game/law.js` : l'avis de recherche, de 3 à 5 étoiles (`X.law.crime(n, pourquoi)`). Voitures qui suivent les rues, barrages, hélicoptère. On en sort caché assez longtemps (`NEED`), repeint, chez soi, par l'avocat, ou interpellé. Les petits délits gardent la patrouille de vingt secondes de `roam.js`. Une mission en cours suspend tout.
- `game/jobs.js` : huit métiers, donnés par le véhicule conduit (`JOBS`). `game/biz.js` : affaires, logements, hangar, caisses. `game/sky.js` : hélicoptère, sommet de la tour, terrasse de l'Arc, parachute (`foot.fly`, `S.cam`). `game/radio.js` : stations = ambiances de `audio/music.js`.
- Feux tricolores : `traffic.light(0|1)` (deux sens qui alternent), `stops` par rue ; les voitures à l'arrêt au rouge portent `v.red`, pour que celles de derrière attendent aussi.
- Intérieurs des boutiques (`game/interiors.js`) : une matière par surface (attribut `aK` : bois, carrelage, enduit, métal, béton, cuir), et trois suspensions calculées dans le matériau lui-même. Ne pas y mettre de vraies lampes : une lumière de plus dans la scène ferait recompiler tous les matériaux de la ville au moment d'entrer.
- Sauvegarde : `G.biz`, `G.jobs`, `G.radio`, `G.best.drop`, compteurs dans `G.stat`.
- Test : `test/gta.mjs` (58).

### Outils
Un contrôle utile après un gros changement, esbuild ne signalant pas un nom jamais déclaré : compiler `src/` avec TypeScript (`checkJs`) et ne garder que les erreurs 2304.

## Phase 15 (30/12, soir) — les chocs, l'histoire de Valmont, ce que le joueur devient
### Les chocs (`engine/crash.js`)
Tout véhicule est une boîte orientée avec une masse (`MASS`). `solve` applique une impulsion au point de contact (rebond, frottement, rotation) : le plus léger part, le plus lourd continue. Le trafic roule sur des rails tant que rien ne le touche ; touché, il devient un corps libre (`o.phys` : vitesse, rotation, adhérence au sol), puis retrouve sa file (`rejoin`) ou reste une épave (`o.dead`).
- `C.drive` : les quatre roues du joueur (appelé par `ride.js`). `C.touch` : la moto. `C.move` : les véhicules qui se conduisent seuls (`game/pilot.js`). `C.rails()` : ceux qui suivent un chemin quoi qu'il arrive (on les sent, on ne les pousse pas).
- Dégâts : `o.dm = { hp, f, b, l, r, burnt }` — un état de 1 à 0 et l'enfoncement de chaque face ; `C.hurt(o, px, pz, dv)` : `dv` est la vitesse que le choc a prise au véhicule. Un seul choc ne prend jamais plus de 45 % à ce que conduit le joueur ; les cibles de mission (`o.foe`) cèdent 1,8 fois plus vite.
- Sous 2,2 m/s (`dv`), un contact raye sans rien coûter : rester appuyé contre un mur n'use pas la voiture. `o.tough` (véhicule prêté) et `C.plot` (0,5 dans les étapes où il faut percuter ou fuir) allègent ce que prend le joueur.
- Dessin : l'attribut par exemplaire `iD` (avant, arrière, gauche, droite) enfonce les sommets dans `uber.js`, froisse les normales, raye la peinture, fend les vitres et éteint les phares.
- Mobilier : la table `POST` (rayon, masse, résistance) et `BLOCK` (abribus, stations de vélos, kiosques). Ce qui cède est retiré de son lot (`scatter.js` : `broken`) et devient un débris qui vole (`C.loose`).
- Personnes : `C.throw` les lance (trajectoire, glissade), `traffic.js` les remet debout. Un pilote éjecté garde son casque (`p.helm`, `people.js`).
- Tout ce qui se passe est écrit dans `C.ev` et lu une fois par image par `game/wreck.js` : bruits, étincelles, éclats, blessures, constat, feu, explosion, réparation.

### L'histoire (`content/story-5.js`)
« Les nuits de Valmont » : trois actes, douze missions, à côté de la carrière. Mêmes champs que les autres missions, plus `act`, `n`, `at` (le halo rouge, fixe) et `gives` (`car`, `bonus`, `money`). `missions.nextAffair()` propose la suivante ; `ENDING5` choisit la dernière carte selon les réponses ; `S.credits` déroule le générique. Une réponse efface ses concurrentes (`X.unflag`), si bien qu'une mission rejouée suit le nouveau choix.
Étapes ajoutées (`game/steps.js`) : `wreck` (mettre des véhicules hors d'usage), `guard` (protéger un véhicule), `hunted` (semer n étoiles), `rush` (course où l'on se pousse), `steal`, `fly`, `drop`. Véhicules : `X.pilots.add(type, lieu, { mode, v, armor })`, modes `flee`, `ram`, `attack`, `go`, `race`, `wait`.
Ce qui rend les étapes jouables : le véhicule prêté attend sur la chaussée, dans sa file et dans le bon sens (`D.lane`) ; un fuyard ralentit quand il a pris de l'avance ; la police renonce au bout de 75 s ; `traffic.calm` vide à moitié les rues quand on n'a pas le droit de ralentir ; et `M.ease` (nombre d'échecs) rend chaque nouvel essai plus facile.

### Les scènes (`game/cine.js`)
Tout dialogue de rue est filmé : les personnages se placent sur le bout de trottoir libre le plus proche, la caméra choisit un plan sans rien devant l'objectif (murs, troncs, lampadaires). Dans une boutique ou en l'air, la carte de dialogue d'avant sert toujours.

### Ce que le joueur devient (`content/skills.js`, `game/progress.js`)
Six compétences sur cinq niveaux, un point par niveau d'expérience ; écurie de voitures (`G.cars`), préparation, papiers au Hangar ; ralenti (`X.focus`, touche C, coupé en salon). Vie : `G.vie`, `X.wreck.wound`. Tout est en données : une ligne par compétence, préparation ou prix.

### Tests ajoutés
`test/chocs.mjs` (chocs mesurés en jeu, mobilier, piétons, feu, garage, compétences) et `test/affaire.mjs` (les douze missions jouées jusqu'à la dernière carte ; `node test/affaire.mjs af6` n'en joue qu'une partie). `test/conduite.mjs` conduit vraiment les seize étapes au volant (GPS, trafic, freins, trois essais) : le conducteur est maladroit et le trafic change à chaque fois, donc un échec isolé n'est pas une panne ; il sert à voir qu'une étape reste gagnable. Un test qui fait avancer le jeu sans `c.frame` doit appeler aussi `c.crash.step(dt, joueur)`.
