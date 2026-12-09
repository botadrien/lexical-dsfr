# Lexical × DSFR

Composants DSFR (alerte, encadré, mise en relief, citation, accordéon) embarqués
comme **vrais nœuds Lexical custom** (WYSIWYG) — extension Lexical pure, sans
couplage à un éditeur ou CMS particulier.

Voir `lexical-dsfr-spec.md` pour le spec de conception complet.

## Prérequis et installation

- Node.js 22+, npm 10+

```sh
npm ci --ignore-scripts   # le lockfile contient tous les bindings natifs (rollup, esbuild)
```

Si un binding natif manque après un changement de machine/OS (dossier partagé
macOS/Linux), relancez simplement `npm ci`.

## Commandes

```sh
npm run dev    # démo sur http://localhost:5173 (taper / pour insérer un composant)
npm run build  # tsc --noEmit + vite build
npm test       # vitest (happy-dom)
```

## Composants DSFR embarqués (syntaxe [`markdown-it-dsfr`](https://github.com/botadrien/markdown-it-dsfr))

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
├── index.ts                            point d'entrée lib (exports publics)
├── extension.ts                        DSFR_EXTENSION (defineExtension) + registerDsfrEditor()
├── nodes/AlertNode.ts                  nœud dsfr-alert (sévérité typée)
├── nodes/DsfrContainerNode.ts          base + callout, highlight, quote, accordion
├── transformers/dsfrTransformers.ts    factory MultilineElementTransformer × 5
├── ui/blockToolsOverlay.ts             overlay externe (sévérité, image, repli accordéon)
├── ui/slashCommandMenu.ts              menu slash "/" vanilla (sans React)
├── ui/containerNavigation.ts           sortie clavier des conteneurs (Entrée, ↓)
├── utils/container.ts                  $createFilledContainer (titre en gras + paragraphe)
├── utils/bold.ts                       $isAllBoldParagraph (reconnaissance du titre)
└── main.ts                             éditeur de démo (npm run dev)
tests/                                  tests vitest (extension, smoke, slash, composants, navigation)
```

## Utilisation

### Extension Lexical officielle

`DSFR_EXTENSION` est un objet [`LexicalExtension`](https://lexical.dev/docs/extensions/defining-extensions)
conforme : un `name` scopé (`"lexical-dsfr"`), ses `nodes`, et sa phase `register`
(overlay d'outils + navigation clavier). Toute app basée sur le système d'extensions
de Lexical (`LexicalExtensionComposer`, `buildEditorFromExtensions`) la consomme telle quelle.

```ts
import { DSFR_EXTENSION } from "lexical-dsfr";
```

Les pièces détachées restent exportées pour un câblage manuel :
`DSFR_NODES`, `registerDsfrEditor(editor)`, les classes de nœuds, les transformers
(`ALL_TRANSFORMERS`, `convertFromMarkdown`/`convertToMarkdown`), `BlockToolsOverlay`,
`registerContainerNavigation`, `$createFilledContainer`.

### Éditeur Lexical vanilla (démo)

`npm run dev` ouvre `src/main.ts` : `createEditor({ nodes: [...DSFR_NODES, …] })`,
`registerDsfrEditor(editor)`, puis `convertFromMarkdown` / `convertToMarkdown` avec
`ALL_TRANSFORMERS`.

### Dans un CMS (ex. Sveltia)

Cette lib ne connaît **aucun CMS** : le câblage hôte — enregistrer chaque nœud et son
transformer auprès de l'éditeur du CMS — appartient au projet qui l'héberge. Pour
Sveltia CMS (fork `CMS.registerLexicalNode`), l'implémentation de référence est dans
le repo de démo :
[`botadrien/sveltia-lexical-dsfr-demo`](https://github.com/botadrien/sveltia-lexical-dsfr-demo)
(`admin/register-dsfr.js` + `admin/index.js`).
