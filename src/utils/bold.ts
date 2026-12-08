import { $isParagraphNode, LexicalNode } from "lexical";

/**
 * Vrai si le nœud est un paragraphe dont tous les nœuds texte sont en gras.
 * Sert à reconnaître la « ligne de titre » des conteneurs DSFR
 * (titre = 1ʳᵉ paragraphe entièrement en gras, éditable inline).
 */
export function $isAllBoldParagraph(node: LexicalNode): boolean {
  if (!$isParagraphNode(node)) return false;
  const texts = node.getAllTextNodes();
  return texts.length > 0 && texts.every((t) => t.hasFormat("bold"));
}
