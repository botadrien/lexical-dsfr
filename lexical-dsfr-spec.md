# Lexical × DSFR — composants DSFR comme nœuds Lexical custom

Doc de handoff pour un repo dédié qui proposerait des composants DSFR
(alerte, callout, accordéon, etc.) sous forme de **vrais nœuds Lexical custom**
(WYSIWYG), et non des formulaires de bloc.

Contexte : spike réalisée dans ce repo
(`admin-src/demo-lexical.ts`, démo sur `http://localhost:5173/demo.html`),
pour remplacer l'édition "formulaire" des composants DSFR dans Sveltia CMS.
Sveltia 5.6.7 n'expose **aucune API** pour enregistrer un nœud Lexical custom
(son `registerEditorComponent` en mode bloc = formulaire repliable) → un fork
ou une PR upstream sera nécessaire pour brancher ces nœuds dans le vrai CMS.

---

## 1. Principes de conception retenus

1. **Le bloc EST le composant rendu** : `createDOM()` renvoie directement
   `<div class="fr-alert fr-alert--{severity} fr-alert--sm">`. Le contenu est
   éditable inline, pas de formulaire au-dessus.
2. **Pas de DOM manuel dans `createDOM`** : jamais d'enfant ajouté à la main
   (span, bouton…). Ça casse le reconcile Lexical → Backspace/Enter cassés.
   Toute interaction UI passe par un **overlay externe** positionné par-dessus
   (voir §4).
3. **Titre = première ligne entièrement en gras** du contenu du bloc.
   À l'export markdown, il est ré-extrait en `:::severity Titre` (syntaxe de
   stockage identique à [`markdown-it-dsfr`](https://github.com/botadrien/markdown-it-dsfr) (source de vérité de la syntaxe `syntax.js`), donc compatible avec le rendu
   Eleventy existant).
4. **Clic sur le picto à gauche = cycle de sévérité**
   info → success → warning → error (pas de popover/gear).
5. **Stockage markdown en conteneur** `:::… :::` (transformer multiligne).

## 2. Le nœud : `AlertNode`

```ts
import {
  $applyNodeReplacement, ElementNode,
  SerializedElementNode, Spread, EditorConfig, LexicalNode, NodeKey,
} from "lexical";

const SEVERITIES = ["info", "success", "warning", "error"] as const;
type Severity = (typeof SEVERITIES)[number];

type SerializedAlertNode = Spread<{ severity: Severity }, SerializedElementNode>;

export class AlertNode extends ElementNode {
  __severity: Severity;

  static getType(): string { return "dsfr-alert"; }
  static clone(node: AlertNode): AlertNode { return new AlertNode(node.__severity, node.__key); }

  constructor(severity: Severity = "info", key?: NodeKey) {
    super(key);
    this.__severity = severity;
  }

  getSeverity(): Severity { return this.getLatest().__severity; }
  setSeverity(severity: Severity): void { this.getWritable().__severity = severity; }

  cycleSeverity(): void {
    const next = SEVERITIES[(SEVERITIES.indexOf(this.getSeverity()) + 1) % SEVERITIES.length];
    this.setSeverity(next);
  }

  // ⚠️ PAS d'enfant DOM créé à la main ici (casse reconcile/Backspace/Enter)
  createDOM(_config: EditorConfig): HTMLElement {
    const el = document.createElement("div");
    el.className = `fr-alert fr-alert--${this.__severity} fr-alert--sm`;
    return el;
  }

  updateDOM(prev: AlertNode, dom: HTMLElement): boolean {
    if (prev.__severity !== this.__severity) {
      dom.className = `fr-alert fr-alert--${this.__severity} fr-alert--sm`;
    }
    return false;
  }

  static importJSON(s: SerializedAlertNode): AlertNode {
    return $createAlertNode(s.severity).updateFromJSON(s);
  }
  exportJSON(): SerializedAlertNode {
    return { ...super.exportJSON(), severity: this.getSeverity() };
  }
}

export function $createAlertNode(severity: Severity = "info"): AlertNode {
  return $applyNodeReplacement(new AlertNode(severity));
}
export function $isAlertNode(n: LexicalNode | null | undefined): n is AlertNode {
  return n instanceof AlertNode;
}
```

## 3. Sérialisation markdown : `:::severity Titre … :::`

Lexical 0.54 importe le markdown **ligne par ligne** : un `ElementTransformer`
classique avec flag `m` ne matche PAS. Il faut un **`MultilineElementTransformer`**.

```ts
import { $convertFromMarkdownString, $convertToMarkdownString,
         MultilineElementTransformer, TRANSFORMERS } from "@lexical/markdown";
import { $generateNodesFromDOM } from "@lexical/html";
import { $createParagraphNode, $createTextNode, $getEditor, $isParagraphNode } from "lexical";
import MarkdownIt from "markdown-it";

const md = new MarkdownIt({ html: false, linkify: true });

function $isAllBoldParagraph(node) {
  if (!$isParagraphNode(node)) return false;
  const texts = node.getAllTextNodes();
  return texts.length > 0 && texts.every((t) => t.hasFormat("bold"));
}

const ALERT_TRANSFORMER: MultilineElementTransformer = {
  dependencies: [AlertNode],
  regExpStart: /^:::(info|success|warning|error)(?: ([^\n]*))?$/,
  regExpEnd: /^:::$/,
  type: "multiline-element",

  replace: (rootNode, children, startMatch, _end, linesInBetween) => {
    const alertNode = $createAlertNode(startMatch[1] as Severity);
    const title = (startMatch[2] ?? "").trim();
    if (title) { // le titre = 1ʳᵉ ligne du contenu, en gras, éditable inline
      const p = $createParagraphNode();
      const strong = $createTextNode(title);
      strong.setFormat("bold");
      p.append(strong);
      alertNode.append(p);
    }
    if (children && children.length > 0) {
      alertNode.append(...children);
    } else if (linesInBetween?.length) {
      // ⚠️ $generateNodesFromDOM exige un vrai élément, pas un DocumentFragment
      const container = document.createElement("div");
      container.innerHTML = md.render(linesInBetween.join("\n"));
      for (const n of $generateNodesFromDOM($getEditor(), container)) alertNode.append(n);
    }
    if (alertNode.getChildrenSize() === 0) alertNode.append($createParagraphNode());
    rootNode.append(alertNode);
  },

  export: (node, exportChildren) => {
    if (!$isAlertNode(node)) return null;
    const severity = node.getSeverity();
    // Export en read-only : on ne peut pas créer de nœuds → on retire le 1ᵉʳ
    // bloc de la string exportée si c'est le titre (paragraphe tout en gras).
    const first = node.getChildren()[0];
    let title = "";
    let content = exportChildren(node);
    if (first && $isAllBoldParagraph(first)) {
      title = first.getTextContent().trim();
      const blocks = content.split("\n\n");
      if (blocks.length && blocks[0].includes(title)) blocks.shift();
      content = blocks.join("\n\n");
    }
    return `:::${severity}${title ? ` ${title}` : ""}\n${content}\n:::`;
  },
};

const ALL_TRANSFORMERS = [...TRANSFORMERS, ALERT_TRANSFORMER];
// $convertFromMarkdownString(md, ALL_TRANSFORMERS) / $convertToMarkdownString(ALL_TRANSFORMERS)
```

## 4. Interaction : overlay externe pour le picto (jamais dans le DOM du nœud)

```ts
const iconToggle = document.createElement("span");
iconToggle.className = "dsfr-alert-type-toggle";
document.body.append(iconToggle);

let currentAlertKey: string | null = null;

editor.registerUpdateListener(({ editorState }) => {
  editorState.read(() => {
    const selection = $getSelection();
    let node = selection ? selection.anchor.getNode() : null;
    let alert = null;
    while (node) { if ($isAlertNode(node)) { alert = node; break; } node = node.getParent(); }
    currentAlertKey = alert ? alert.getKey() : null;
  });
  // positionner iconToggle sur le ::before (picto) du bloc : getBoundingClientRect()
  // + scrollX/scrollY, width ~2.5rem, height = hauteur du bloc
});

iconToggle.addEventListener("click", (e) => {
  e.preventDefault(); e.stopPropagation();
  const key = currentAlertKey; if (!key) return;
  editor.update(() => {
    const node = $getNodeByKey(key);
    if ($isAlertNode(node)) node.cycleSeverity();
  });
});
```

## 5. Pièges rencontrés (à documenter dans le nouveau repo)

- **`createDOM` ne doit créer aucun enfant DOM** → reconcile cassé, Backspace/Enter
  ne marchent plus. Toute UI custom = overlay externe.
- **Le root element doit avoir `contenteditable="true"`** côté HTML — sinon plus
  de caret ni de focus du tout.
- **`MultilineElementTransformer` obligatoire** pour `:::… :::` (import ligne à ligne).
- **`$generateNodesFromDOM` exige un vrai élément**, pas un DocumentFragment.
- **Ne PAS importer `markdown-it-dsfr` (CJS hors node_modules) dans un bundle Vite** :
  le plugin commonjs de Vite le saute → `require is not defined` → page blanche.
  Utiliser `markdown-it` pur côté admin ; `markdown-it-dsfr` reste pour le rendu Eleventy.
- **Ne PAS patcher localement `@sveltia/cms` dans `node_modules`** (abandonné :
  perdu au `npm ci`, non maintenable).
- **Test headless limité** : sans focus fenêtre, keydown/beforeinput n'atteignent
  pas la page → Enter/Backspace non validables en Playwright headless.
  À date, dans Firefox réel : caret OK, typing OK, cycle picto OK, **Enter/Backspace
  encore non résolus** (piste : fallback `KEY_DOWN_COMMAND` à `COMMAND_PRIORITY_LOW`
  qui re-dispatche `INSERT_PARAGRAPH_COMMAND` / `KEY_BACKSPACE_COMMAND` — code dans
  la spike, à valider).
- Lexical ~0.54.0 (`lexical`, `@lexical/rich-text`, `@lexical/markdown`,
  `@lexical/list`, `@lexical/link`, `@lexical/html`).

## 6. Éditeur de démo (référence complète)

`admin-src/demo-lexical.ts` dans ce repo (330 lignes) :
nœud + transformer + overlay + éditeur + boutons insérer/voir markdown/reset.
`admin-src/demo-lexical.smoke.test.ts` : tests vitest/happy-dom (rendu alerte,
titre en gras, round-trip markdown).

## 7. Feuille de route pour le repo dédié

Composants DSFR à embarquer comme nœuds (liste = ceux de
`admin-src/editor-components.ts`) : **alert**, **callout**, **accordion**,
**highlight**, **quote**. Même pattern : `createDOM` = rendu DSFR réel,
attributs en champs du nœud, transformer markdown conteneur, interactions
via overlay externe. Puis : packager en lib (style `@lexical/*`), et ouvrir
**fork ou PR upstream de Sveltia CMS** pour exposer une API
`registerLexicalNode()` (cf. ADR 0004 de ce repo : piste PR upstream
privilégiée). Issues upstream existantes : aucune ouverte sur le sujet
(#32 closed, discussion #560).
