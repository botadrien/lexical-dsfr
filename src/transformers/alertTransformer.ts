import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  MultilineElementTransformer,
  TRANSFORMERS,
} from "@lexical/markdown";
import { $generateNodesFromDOM } from "@lexical/html";
import {
  $createParagraphNode,
  $createTextNode,
  ElementNode,
  $getEditor,
  $isParagraphNode,
  LexicalNode,
} from "lexical";
import MarkdownIt from "markdown-it";

import { $createAlertNode, $isAlertNode, AlertNode, Severity } from "../nodes/AlertNode";

// markdown-it pur côté éditeur (markdown-it-dsfr est CJS → casse le bundle Vite)
const md = new MarkdownIt({ html: false, linkify: true });

function $isAllBoldParagraph(node: LexicalNode): boolean {
  if (!$isParagraphNode(node)) return false;
  const texts = node.getAllTextNodes();
  return texts.length > 0 && texts.every((t) => t.hasFormat("bold"));
}

/**
 * Stockage markdown en conteneur `:::severity Titre … :::` — syntaxe identique
 * à `markdown-it-dsfr`, donc compatible avec le rendu Eleventy existant.
 *
 * Lexical importe le markdown ligne par ligne : un ElementTransformer classique
 * (flag `m`) ne matche pas → MultilineElementTransformer obligatoire.
 */
export const ALERT_TRANSFORMER: MultilineElementTransformer = {
  dependencies: [AlertNode],
  regExpStart: /^:::(info|success|warning|error)(?: ([^\n]*))?$/,
  regExpEnd: /^:::$/,
  type: "multiline-element",

  replace: (
    rootNode: ElementNode,
    children: LexicalNode[] | null,
    startMatch: string[],
    _endMatch: string[] | null,
    linesInBetween: string[] | null,
  ): void => {
    const alertNode = $createAlertNode(startMatch[1] as Severity);
    const title = (startMatch[2] ?? "").trim();
    if (title) {
      // Le titre = 1ʳᵉ ligne du contenu, en gras, éditable inline
      const p = $createParagraphNode();
      const strong = $createTextNode(title);
      strong.setFormat("bold");
      p.append(strong);
      alertNode.append(p);
    }
    if (children && children.length > 0) {
      alertNode.append(...children);
    } else if (linesInBetween?.length) {
      // $generateNodesFromDOM exige un vrai élément, pas un DocumentFragment
      const container = document.createElement("div");
      container.innerHTML = md.render(linesInBetween.join("\n"));
      for (const n of $generateNodesFromDOM($getEditor(), container)) {
        alertNode.append(n);
      }
    }
    if (alertNode.getChildrenSize() === 0) {
      alertNode.append($createParagraphNode());
    }
    rootNode.append(alertNode);
  },

  export: (
    node: LexicalNode,
    exportChildren: (node: ElementNode) => string,
    _selection?: unknown,
    traverseBlocks?: (node: ElementNode) => string,
  ) => {
    if (!$isAlertNode(node)) return null;
    const severity = node.getSeverity();
    // L'alerte contient des blocs (paragraphes) : traverseBlocks les exporte
    // séparés par \n\n ; exportChildren n'aplatit que le contenu inline.
    const content = traverseBlocks ? traverseBlocks(node) : exportChildren(node);
    // Export en read-only : on ne peut pas créer de nœuds → on retire le 1ᵉʳ
    // bloc de la string exportée si c'est le titre (paragraphe tout en gras).
    const first = node.getFirstChild();
    let title = "";
    let body = content;
    if (first && $isAllBoldParagraph(first)) {
      title = first.getTextContent().trim();
      const blocks = body.split("\n\n");
      if (blocks.length > 0 && blocks[0].includes(title)) blocks.shift();
      body = blocks.join("\n\n");
    }
    return `:::${severity}${title ? ` ${title}` : ""}\n${body}\n:::`;
  },
};

export const ALL_TRANSFORMERS = [...TRANSFORMERS, ALERT_TRANSFORMER];

export function convertFromMarkdown(markdown: string): void {
  $convertFromMarkdownString(markdown, ALL_TRANSFORMERS);
}

export function convertToMarkdown(): string {
  return $convertToMarkdownString(ALL_TRANSFORMERS);
}
