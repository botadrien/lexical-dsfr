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

Si le dossier est partagé entre macOS et Linux (montage commun), `node_modules`
est écrasé à chaque `npm ci` de l'autre machine : **relancez `npm ci` après
chaque changement de machine** (les bindings natifs ne sont pas multi-OS).

## Commandes

```sh
npm run dev    # démo sur http://localhost:5173 (taper / pour insérer un composant)
npm run build  # tsc --noEmit + vite build
npm test       # vitest (happy-dom)
```

## Composants DSFR embarqués (conteneurs markdown-it-dsfr de doc-rdv-service-public)

| Nœud Lexical      | Syntaxe markdown                          | Rendu DSFR                                    |
| ----------------- | ----------------------------------------- | --------------------------------------------- |
| `AlertNode`       | `:::info\|success\|warning\|error Titre`  | `<div class="fr-alert fr-alert--… fr-alert--sm">` |
| `CalloutNode`     | `:::callout Titre optionnel`              | `<div class="fr-callout">`                    |
| `HighlightNode`   | `:::highlight`                            | `<div class="fr-highlight">`                  |
| `QuoteNode`       | `:::quote /url/image.png optionnel`       | `<figure class="fr-quote fr-quote--column">`  |
| `AccordionNode`   | `??? Titre de l'accordéon`                | `<section class="fr-accordion">`             |

Conventions : le titre est la 1ʳᵉ ligne du contenu, entièrement en gras,
éditable inline. `createDOM()` rend directement le composant DSFR sans enfant
DOM manuel (sinon le reconcile Lexical casse) ; les interactions (cycle de
sévérité de l'alerte, URL d'image de la citation) passent par un overlay
externe (`BlockToolsOverlay`). Le menu slash `/` insère chaque composant.

## Structure

```
src/
├── nodes/AlertNode.ts                  nœud dsfr-alert (sévérité typée)
├── nodes/DsfrContainerNode.ts          base + callout, highlight, quote, accordion
├── transformers/dsfrTransformers.ts    factory MultilineElementTransformer × 5
├── ui/blockToolsOverlay.ts             overlay externe (sévérité, image)
├── ui/slashCommandMenu.ts              menu slash "/" vanilla (sans React)
└── main.ts                             éditeur de démo
tests/                                  tests vitest (smoke, slash, composants)
```
