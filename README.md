# Lexical × DSFR — POC

Composants DSFR (alerte, etc.) embarqués comme **vrais nœuds Lexical custom**
(WYSIWYG) dans un éditeur Lexical vanilla + Vite + TypeScript.

Voir `lexical-dsfr-spec.md` pour le spec de conception complet.

## Prérequis

- Node.js 22+
- npm 10+ (le lockfile est au format `lockfileVersion: 3`)

## Installation — importante, même marche sur macOS et Linux

Le projet dépend de bindings natifs (rollup, esbuild) qui existent en une
variante par plateforme. Le `package-lock.json` commité contient **toutes** les
variantes (darwin-arm64, darwin-x64, linux-arm64, linux-x64, win32…) avec leurs
champs `os`/`cpu` : à l'installation, npm n'installe que celle de la plateforme
courante et ignore proprement les autres.

👉 **Utiliser impérativement `npm ci`** (et non `npm install`) des deux côtés :

```sh
npm ci
```

`npm ci` respecte le lock à la lettre et garantit que le bon binding natif
est installé. Un `npm install` sur une machine dont le lock a été généré
ailleurs peut, à cause du bug npm
[npm/cli#4828](https://github.com/npm/cli/issues/4828), omettre les optional
deps d'autres plateformes et laisser un binding manquant (erreur
`Cannot find module '@rollup/rollup-…'`).

Si un jour le lock semble incomplet, le régénérer proprement avec npm 10+ :
`rm -rf node_modules package-lock.json && npm install`, puis re-vérifier que
`node_modules/@rollup/rollup-*` et `node_modules/@esbuild/*` apparaissent pour
plusieurs `os` dans le lock.

## Commandes

```sh
npm run dev    # démo sur http://localhost:5173 (taper / pour insérer une alerte)
npm run build  # tsc --noEmit + vite build
npm test       # vitest (happy-dom)
```

## Structure

```
src/
├── nodes/AlertNode.ts               nœud Lexical custom dsfr-alert
├── transformers/alertTransformer.ts  stockage markdown :::severity Titre …:::
├── ui/alertSeverityOverlay.ts       overlay : clic picto → cycle de sévérité
├── ui/slashCommandMenu.ts           menu slash "/" vanilla (sans React)
└── main.ts                          éditeur de démo
tests/                               tests vitest (smoke + slash command)
```
