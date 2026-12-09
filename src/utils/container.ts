import {
  $applyNodeReplacement,
  $createParagraphNode,
  $createTextNode,
  type ElementNode,
} from "lexical";

/**
 * Nœud conteneur pré-rempli à l'insertion (menu Insérer / commande slash / mode texte) :
 * un titre en gras (1ʳᵉ ligne du contenu, ré-exporté sur la ligne d'ouverture à l'export
 * markdown) + un paragraphe vide. Doit être appelé dans un `editor.update()`.
 */
export function $createFilledContainer<N extends ElementNode>(node: N, title: string): N {
  const titleParagraph = $createParagraphNode();
  const strong = $createTextNode(title);
  strong.setFormat("bold");
  titleParagraph.append(strong);
  node.append(titleParagraph, $createParagraphNode());
  return $applyNodeReplacement(node);
}
