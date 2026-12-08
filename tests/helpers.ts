import { createEditor, LexicalEditor } from "lexical";
import { registerRichText } from "@lexical/rich-text";
import { ListItemNode, ListNode, registerList } from "@lexical/list";

import { AlertNode } from "../src/nodes/AlertNode";
import {
  AccordionNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
} from "../src/nodes/DsfrContainerNode";

/** Tous les nœuds custom DSFR + les nœuds liste (contenu des conteneurs). */
export const ALL_NODES = [
  AlertNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
  AccordionNode,
  ListNode,
  ListItemNode,
];

/** Éditeur de test : rich-text + listes + root element DOM (happy-dom). */
export function makeEditor(namespace = "test"): LexicalEditor {
  const editor = createEditor({
    namespace,
    nodes: ALL_NODES,
    onError: (e) => {
      throw e;
    },
  });
  registerRichText(editor);
  registerList(editor);
  editor.setRootElement(document.createElement("div"));
  return editor;
}
