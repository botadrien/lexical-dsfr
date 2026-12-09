import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  MultilineElementTransformer,
  TRANSFORMERS,
} from "@lexical/markdown";
import { $generateNodesFromDOM } from "@lexical/html";
import {
  $applyNodeReplacement,
  $createParagraphNode,
  $createTextNode,
  ElementNode,
  $getEditor,
  Klass,
} from "lexical";
import MarkdownIt from "markdown-it";

import { $isAllBoldParagraph } from "../utils/bold";
import { AlertNode, $createAlertNode, Severity } from "../nodes/AlertNode";
import {
  AccordionNode,
  CalloutNode,
  DsfrContainerNode,
  HighlightNode,
  QuoteNode,
} from "../nodes/DsfrContainerNode";

// markdown-it pur côté éditeur (markdown-it-dsfr est CJS → casse le bundle Vite)
const md = new MarkdownIt({ html: false, linkify: true });

type Group = 0 | 1 | 2;

type ContainerTransformerOptions<N extends ElementNode> = {
  nodeClass: Klass<N>;
  /** Construit le nœud à partir de l'arg de la ligne d'ouverture. */
  createNode: (arg: string) => N;
  /** Attribut du nœud exposé sur la ligne d'ouverture (sévérité, image…). */
  getArg: (node: N) => string;
  regExpStart: RegExp;
  /**
   * Fin du bloc. Forme objet `{ regExp, optional: true }` requise pour que le transformer se
   * déclenche aussi au clavier (Entrée) : `runMultilineElementTransformers` de @lexical/markdown
   * ignore les transformers dont le `regExpEnd` est une RegExp simple ou `optional: false`.
   */
  regExpEnd: RegExp | { regExp: RegExp; optional: true };
  /** Début de la ligne d'ouverture reconstruite à l'export (":::", "???"…). */
  startPrefix: string;
  /** Séparateur entre le préfixe et l'arg ("" pour :::warning, " " sinon). */
  argSeparator: string;
  endMarker: string;
  /** Groupe de regExpStart contenant l'arg attribut (0 = aucun). */
  argGroup: Group;
  /** Groupe de regExpStart contenant le titre (0 = aucun). */
  titleGroup: Group;
  /** À l'export, le titre est ré-extrait du 1ʳᵉ paragraphe tout en gras. */
  titleFromContent: boolean;
};

/**
 * Fabrique un MultilineElementTransformer pour un conteneur DSFR stocké en
 * markdown (`:::marqueur arg…`, `??? titre…`). Lexical importe le markdown
 * ligne par ligne : un ElementTransformer classique (flag `m`) ne matche PAS,
 * d'où le MultilineElementTransformer obligatoire.
 *
 * Syntaxe émise (identique à markdown-it-dsfr / editor-components de
 * doc-rdv-service-public) :
 *   :::callout Titre optionnel\n…\n:::
 *   :::highlight\n…\n:::
 *   :::quote /url/image.png optionnel\n…\n:::
 *   :::info|success|warning|error Titre optionnel\n…\n:::
 *   ??? Titre de l'accordéon\n…\n???
 */
export function createDsfrContainerTransformer<N extends ElementNode>(
  opts: ContainerTransformerOptions<N>,
): MultilineElementTransformer {
  return {
    dependencies: [opts.nodeClass],
    regExpStart: opts.regExpStart,
    regExpEnd: opts.regExpEnd,
    type: "multiline-element",

    replace: (rootNode, children, startMatch, _endMatch, linesInBetween) => {
      const arg = opts.argGroup ? (startMatch[opts.argGroup] ?? "") : "";
      const title = opts.titleGroup ? (startMatch[opts.titleGroup] ?? "").trim() : "";
      const node = $applyNodeReplacement(opts.createNode(arg));
      if (title) {
        // Le titre = 1ʳᵉ ligne du contenu, en gras, éditable inline
        const p = $createParagraphNode();
        const strong = $createTextNode(title);
        strong.setFormat("bold");
        p.append(strong);
        node.append(p);
      }
      if (children && children.length > 0) {
        node.append(...children);
      } else if (linesInBetween?.length) {
        // $generateNodesFromDOM exige un vrai élément, pas un DocumentFragment
        const container = document.createElement("div");
        container.innerHTML = md.render(linesInBetween.join("\n"));
        for (const n of $generateNodesFromDOM($getEditor(), container)) {
          node.append(n);
        }
      }
      if (node.getChildrenSize() === 0) {
        node.append($createParagraphNode());
      }
      if (children) {
        // Raccourci clavier (Entrée sur la ligne d'ouverture) : `rootNode` est le paragraphe de
        // cette ligne, on le remplace par le conteneur (comme `createBlockNode` de Lexical)
        rootNode.replace(node);
        node.select(0, 0);
      } else {
        // Import markdown : `rootNode` est le conteneur racine, on y ajoute le nœud
        rootNode.append(node);
      }
    },

    export: (node, exportChildren, _selection, traverseBlocks) => {
      if (!(node instanceof opts.nodeClass)) return null;
      const container = node as N;
      const arg = opts.getArg(container);
      // Le conteneur contient des blocs : traverseBlocks les exporte séparés
      // par \n\n ; exportChildren n'aplatit que le contenu inline.
      let content = traverseBlocks
        ? traverseBlocks(container)
        : exportChildren(container);
      let title = "";
      if (opts.titleFromContent) {
        // Export en read-only : on retire le 1ᵉʳ bloc de la string exportée
        // si c'est le titre (paragraphe tout en gras).
        const first = container.getFirstChild();
        if (first && $isAllBoldParagraph(first)) {
          title = first.getTextContent().trim();
          const blocks = content.split("\n\n");
          if (blocks.length > 0 && blocks[0].includes(title)) blocks.shift();
          content = blocks.join("\n\n");
        }
      }
      const startLine =
        opts.startPrefix +
        (arg ? opts.argSeparator + arg : "") +
        (title ? ` ${title}` : "");
      return `${startLine}\n${content}\n${opts.endMarker}`;
    },
  };
}

/* ------------------------------- Transformers ------------------------------ */

export const ALERT_TRANSFORMER = createDsfrContainerTransformer({
  nodeClass: AlertNode,
  createNode: (arg) => new AlertNode((arg || "info") as Severity),
  getArg: (n) => n.getSeverity(),
  regExpStart: /^:::(info|success|warning|error)(?: ([^\n]*\S))?$/,
  regExpEnd: { optional: true, regExp: /^:::$/ },
  startPrefix: ":::",
  argSeparator: "", // :::warning (collé, syntaxe markdown-it-dsfr)
  endMarker: ":::",
  argGroup: 1, // sévérité
  titleGroup: 2, // titre optionnel
  titleFromContent: true,
});

export const CALLOUT_TRANSFORMER = createDsfrContainerTransformer({
  nodeClass: CalloutNode,
  createNode: (arg) => new CalloutNode(arg),
  getArg: () => "",
  regExpStart: /^:::callout(?: ([^\n]*\S))?$/,
  regExpEnd: { optional: true, regExp: /^:::$/ },
  startPrefix: ":::callout",
  argSeparator: " ",
  endMarker: ":::",
  argGroup: 0,
  titleGroup: 1,
  titleFromContent: true,
});

export const HIGHLIGHT_TRANSFORMER = createDsfrContainerTransformer({
  nodeClass: HighlightNode,
  createNode: (arg) => new HighlightNode(arg),
  getArg: () => "",
  regExpStart: /^:::highlight$/,
  regExpEnd: { optional: true, regExp: /^:::$/ },
  startPrefix: ":::highlight",
  argSeparator: " ",
  endMarker: ":::",
  argGroup: 0,
  titleGroup: 0,
  titleFromContent: false,
});

export const QUOTE_TRANSFORMER = createDsfrContainerTransformer({
  nodeClass: QuoteNode,
  createNode: (arg) => new QuoteNode(arg),
  getArg: (n) => n.getArg(), // URL de l'image
  regExpStart: /^:::quote(?: ([^\n]*\S))?$/,
  regExpEnd: { optional: true, regExp: /^:::$/ },
  startPrefix: ":::quote",
  argSeparator: " ",
  endMarker: ":::",
  argGroup: 1,
  titleGroup: 0,
  titleFromContent: false,
});

export const ACCORDION_TRANSFORMER = createDsfrContainerTransformer({
  nodeClass: AccordionNode,
  createNode: (arg) => new AccordionNode(arg),
  getArg: () => "",
  regExpStart: /^\?\?\?(?: ([^\n]*\S))?$/,
  regExpEnd: { optional: true, regExp: /^\?\?\?$/ },
  startPrefix: "???",
  argSeparator: " ",
  endMarker: "???",
  argGroup: 0,
  titleGroup: 1,
  titleFromContent: true,
});

export const ALL_TRANSFORMERS = [
  ...TRANSFORMERS,
  ALERT_TRANSFORMER,
  CALLOUT_TRANSFORMER,
  HIGHLIGHT_TRANSFORMER,
  QUOTE_TRANSFORMER,
  ACCORDION_TRANSFORMER,
];

export function convertFromMarkdown(markdown: string): void {
  $convertFromMarkdownString(markdown, ALL_TRANSFORMERS);
}

export function convertToMarkdown(): string {
  return $convertToMarkdownString(ALL_TRANSFORMERS);
}

// Ré-export pour compatibilité avec le nœud alerte
export { $createAlertNode, DsfrContainerNode };
export type { Severity };
