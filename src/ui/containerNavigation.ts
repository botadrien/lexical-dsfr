import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  COMMAND_PRIORITY_HIGH,
  INSERT_PARAGRAPH_COMMAND,
  KEY_ARROW_DOWN_COMMAND,
  LexicalEditor,
  LexicalNode,
} from "lexical";

import { $isAlertNode, AlertNode } from "../nodes/AlertNode";
import { $isDsfrContainerNode, DsfrContainerNode } from "../nodes/DsfrContainerNode";

type Container = AlertNode | DsfrContainerNode;

function $isContainer(node: LexicalNode | null | undefined): node is Container {
  return $isAlertNode(node) || $isDsfrContainerNode(node);
}

/** Vrai si le caret est à la toute fin du dernier bloc d'un conteneur DSFR. */
function $caretAtEndOfContainer(): Container | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return null;
  const anchorNode = selection.anchor.getNode();
  const top = anchorNode.getTopLevelElement();
  if (!top || !$isContainer(top)) return null;
  const last = top.getLastChild();
  if (!last) return null;
  const block = $isElementNode(anchorNode) ? anchorNode : anchorNode.getParent();
  if (block !== last) return null;
  const anchor = selection.anchor;
  const atEnd = $isTextNode(anchorNode)
    ? anchor.offset === anchorNode.getTextContentSize()
    : $isElementNode(anchorNode) && anchor.offset === anchorNode.getChildrenSize();
  return atEnd ? top : null;
}

/**
 * Navigation clavier aux bords des conteneurs DSFR :
 * - Entrée à la fin du dernier bloc d'un conteneur → paragraphe vide créé
 *   APRÈS le conteneur (permet d'insérer du texte entre deux composants) ;
 * - Flèche bas à la fin du dernier bloc → sélection déplacée après le
 *   conteneur (vers le bloc suivant, ou un nouveau paragraphe).
 *
 * Ailleurs dans le conteneur, Enter/↓ gardent le comportement natif Lexical.
 */
export function registerContainerNavigation(editor: LexicalEditor): () => void {
  const removeEnter = editor.registerCommand(
    INSERT_PARAGRAPH_COMMAND,
    () => {
      const container = $caretAtEndOfContainer();
      if (!container) return false;
      const p = $createParagraphNode();
      container.insertAfter(p);
      p.selectStart();
      return true;
    },
    COMMAND_PRIORITY_HIGH,
  );

  const removeArrowDown = editor.registerCommand(
    KEY_ARROW_DOWN_COMMAND,
    () => {
      const container = $caretAtEndOfContainer();
      if (!container) return false;
      const next = container.getNextSibling();
      if (next && $isElementNode(next)) {
        next.selectStart();
        return true;
      }
      const p = $createParagraphNode();
      container.insertAfter(p);
      p.selectStart();
      return true;
    },
    COMMAND_PRIORITY_HIGH,
  );

  // Évite un import root circulaire : $getRoot est déjà importé.
  void $getRoot;
  return () => {
    removeEnter();
    removeArrowDown();
  };
}
