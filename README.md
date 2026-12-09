# Lexical × DSFR

Composants DSFR (alerte, encadré, mise en relief, citation, accordéon) embarqués
comme **vrais nœuds Lexical custom** (WYSIWYG), prêts à être enregistrés dans
[Sveltia CMS](https://sveltiacms.app) via `registerLexicalDsfr(CMS)`.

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
├── index.ts                            point d'entrée lib (exports publics)
├── sveltia.ts                          adapter CMS Sveltia : registerLexicalDsfr(CMS)
├── nodes/AlertNode.ts                  nœud dsfr-alert (sévérité typée)
├── nodes/DsfrContainerNode.ts          base + callout, highlight, quote, accordion
├── transformers/dsfrTransformers.ts    factory MultilineElementTransformer × 5
├── ui/blockToolsOverlay.ts             overlay externe (sévérité, image, repli accordéon)
├── ui/slashCommandMenu.ts              menu slash "/" vanilla (sans React)
├── ui/containerNavigation.ts           sortie clavier des conteneurs (Entrée, ↓)
├── utils/container.ts                  $createFilledContainer (titre en gras + paragraphe)
├── utils/bold.ts                       $isAllBoldParagraph (reconnaissance du titre)
└── main.ts                             éditeur de démo (npm run dev)
tests/                                  tests vitest (smoke, slash, composants, sveltia, navigation)
```

## Intégration dans Sveltia CMS (fork)

Un **fork minimal de sveltia-cms** (branche `feat/register-lexical-node`)
expose une nouvelle API publique. L'adapter prête à l'emploi vit dans le
sous-chemin **`lexical-dsfr/sveltia`** (`registerLexicalDsfr(CMS)`), qui
enregistre les 5 composants d'un coup ; l'entrée racine `lexical-dsfr` ne
dépend pas de Sveltia. L'API elle-même :

```js
CMS.registerLexicalNode({
  id: "dsfr-alert",            // préfixé en x-dsfr-alert dans les champs
  label: "Alerte",             // menu « Insérer » de la barre d'outils
  icon: "notification_important",
  node: AlertNode,             // classe de nœud Lexical, enregistrée telle quelle
  createNode: () => ...,       // insertion (défaut : () => new node())
  transformer: ALERT_TRANSFORMER, // import/export/collage/raccourcis markdown
  createMarkdown: () => "…",   // insertion en mode texte brut
  pattern: /…/gm,              // + toPreview(props) pour le panneau d'aperçu
  register: (editor) => cleanup, // hook : listeners, overlay, commandes clavier
});
```

**Pourquoi ce fork est minimal** : le `TextEditor` de `@sveltia/ui` accepte
déjà n'importe quelle classe de nœud + transformer via sa prop `components`
(`{ id, label, icon, trigger, node, createNode, transformer, createMarkdown }`)
— les nœuds sont enregistrés dans l'éditeur et les transformers sont placés
**avant** ceux de l'éditeur (import au chargement, export de la valeur,
collage, raccourcis clavier `:::…:::`). Aucun changement n'est donc requis
dans `@sveltia/ui` : le fork tient dans sveltia-cms, qui jusqu'ici ne pouvait
passer que des composants « formulaire » (`registerEditorComponent` exige
`fields` + `toBlock` et génère un `DecoratorNode`). Le fork ajoute juste le
chemin « nœud natif » dans ce pipeline existant, plus le hook
`register(editor)` appelé pour chaque champ où le nœud est activé.

### Utilisation depuis un projet Sveltia

```js
// admin/index.js (bundle du projet, avec le fork de @sveltia/cms)
import CMS from "@sveltia/cms";
import { registerLexicalDsfr } from "lexical-dsfr/sveltia"; // sous-chemin optionnel
import "lexical-dsfr/style.css"; // overlay d'outils + overrides WYSIWYG

registerLexicalDsfr(CMS); // avant CMS.init()
CMS.init();
```

```html
<!-- admin/index.html : le CSS DSFR est requis, les createDOM() rendent
     les vrais composants DSFR dans l'éditeur -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@gouvfr/dsfr@1.14.0/dist/dsfr.min.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@gouvfr/dsfr@1.14.0/dist/utility/utility.min.css" />
```

```yaml
# config.yml : activer les composants par champ (menu « Insérer »)
- name: body
  widget: markdown
  editor_components: [dsfr-alert, dsfr-callout, dsfr-highlight, dsfr-quote, dsfr-accordion]
```

Le stockage reste du markdown `:::…:::` / `???…???` (syntaxe
markdown-it-dsfr) : le rendu Eleventy existant est inchangé, et le panneau
d'aperçu du CMS affiche le composant DSFR via `pattern` + `toPreview`.

Le hook `register(editor)` branche automatiquement, par éditeur :
l'overlay d'outils (cycle de sévérité de l'alerte, image de la citation,
repli de l'accordéon) et la navigation clavier aux bords des conteneurs.

### Limites connues

- Champs `richtext` au format `html` : les nœuds natifs en sont exclus
  (pas de `htmlSelector`/`importDOM`) — markdown uniquement.
- Le menu slash `/` de la démo est inutile dans Sveltia : le menu
  « Insérer » de la barre d'outils fait la même chose.
- Un overlay est créé par éditeur de champ ; seul celui de l'éditeur focalisé
  est visible.
