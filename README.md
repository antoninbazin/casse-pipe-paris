# Casse-Pipe Paris

Jeu de moto en monde ouvert dans Paris, qui tourne dans le navigateur (ordinateur et téléphone) : une carrière, une histoire en trois actes (« Les nuits de Valmont »), des chocs et des dégâts sur tout ce qui roule, une ville ouverte (métiers, affaires à acheter, avis de recherche, hélicoptère, parachute), des compétences et une écurie de voitures, des chronos, et un salon pour rouler à plusieurs.

- En ligne : https://casse-pipe-paris.netlify.app/v2/ (la toute première version du jeu est à la racine du site)
- Quel commit est en ligne : https://casse-pipe-paris.netlify.app/version.json
- Autre hébergeur prêt : Vercel (`vercel.json`), même build ; voir NOTES.md, « Vercel ».

## Ce qu'il y a dans le dépôt

| Dossier | Contenu |
| --- | --- |
| `src/` | Le jeu : `engine/` (ville, moto, trafic, GPS), `game/` (missions, écrans, salon), `content/` (histoire, lieux, activités), `audio/`, `net/`, `core/` |
| `public/` | La page, les icônes, les textures (`tex/*.webp`), le mobilier photographié (`props.glb`), les personnages (`people/`). `app.js`, `worker.js` et `paris.bin` y sont fabriqués par le build et ne sont pas suivis |
| `data/paris-wide.json.gz` | La carte d'OpenStreetMap dont `tools/build-data.js` tire `public/paris.bin` |
| `tools/` | Fabrication de la carte, assemblage du site, mise en ligne |
| `test/` | Les tests (Chrome sans écran) |
| `v1/` | La première version du jeu, telle quelle |
| `docs/ARCHITECTURE.md`, `NOTES.md` | Comment c'est fait, et le journal du projet |

## Construire

```sh
npm ci
sh build.sh         # public/paris.bin (la carte), public/app.js (le jeu), public/worker.js (les ateliers)
sh tools/site.sh    # dist/ : ce qui est publié (v1 à la racine, le jeu dans v2/)
```

Pour essayer en local : `node test/serve.mjs public 8080`, puis http://127.0.0.1:8080/.

## Tester

Un test = `node test/<nom>.mjs` (par exemple `bigmap`, `interface`, `career`, `grand`, `moves`, `garage`, `feel`, `retry`, `street`, `gta`, `chocs`, `affaire`, `touch`, `save`, `coop`) ; le son : `sh test/audio.sh`.
`test/bot.mjs` est le joueur automatique partagé par les tests qui jouent des missions jusqu'au bout.
Ils pilotent Chrome sans écran avec Playwright ; son chemin est en tête de chaque fichier (`/opt/npm-tools/node_modules/playwright/index.mjs`), à adapter à la machine.

## Mettre en ligne

Rien n'est envoyé à la main chez l'hébergeur. Netlify est relié à ce dépôt : chaque commit poussé sur `main` est construit (`netlify.toml`) et publié sur la même adresse.

```sh
sh tools/release.sh "ce qui change"
```

Le script construit, enregistre le commit, le pousse, attend que Netlify l'ait publié, puis vérifie que les fichiers en ligne sont exactement ceux de ce commit (`tools/check-live.sh`). Si le build de Netlify échoue, l'ancienne version reste en ligne.

Pour que ce soit une règle et pas seulement une habitude : dans Netlify, « Enforce deployment methods » (Project configuration → Continuous deployment) refuse toute mise en production qui ne vient pas d'un push sur `main`.

## Agrandir la carte

Télécharger d'autres tuiles d'OpenStreetMap dans `data/osm2/`, puis `node tools/merge-osm.js` et `MAP_R=<demi-côté en mètres> sh build.sh`. Détails dans `docs/ARCHITECTURE.md` (phase 8).

## Crédits

Carte © les contributeurs d'OpenStreetMap (licence ODbL). Sols, écorce et mobilier de rue : Poly Haven ; feuillage : ambientCG (domaine public, CC0). Passants et pilotes : tirés des ressources de base de MakeHuman (CC0), retouchées (`tools/people/`). Moteur 3D : three.js (licence MIT). Aucune licence n'a été choisie pour le code du jeu lui-même.
