import { defineExtension, type Klass, type LexicalEditor, type LexicalNode } from "lexical";

import { AlertNode } from "./nodes/AlertNode";
import {
  AccordionNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
} from "./nodes/DsfrContainerNode";
import { BlockToolsOverlay } from "./ui/blockToolsOverlay";
import { registerContainerNavigation } from "./ui/containerNavigation";

/** Tous les nœuds DSFR, prêts pour `createEditor({ nodes })` ou une extension Lexical. */
export const DSFR_NODES: Klass<LexicalNode>[] = [
  AlertNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
  AccordionNode,
];

/**
 * Branche les comportements transverses des composants DSFR sur un éditeur :
 * overlay d'outils externe (sévérité de l'alerte, image de la citation, repli de
 * l'accordéon — jamais d'UI dans le DOM des nœuds) + navigation clavier aux
 * bords des conteneurs. Retourne la fonction de nettoyage.
 */
export function registerDsfrEditor(editor: LexicalEditor): () => void {
  const overlay = new BlockToolsOverlay(editor);
  const removeNavigation = registerContainerNavigation(editor);
  return () => {
    removeNavigation();
    overlay.dispose();
  };
}

/**
 * Extension Lexical officielle (cf. https://lexical.dev/docs/extensions/defining-extensions) :
 * un objet `LexicalExtension` nommé, portant ses nœuds (`nodes`) et sa phase `register`,
 * consommable telle quelle par n'importe quel hôte basé sur les extensions
 * (`LexicalExtensionComposer`, `buildEditorFromExtensions`, ou le câblage d'un CMS).
 * Aucun couplage à un éditeur ou CMS particulier.
 */
export const DSFR_EXTENSION = defineExtension({
  name: "lexical-dsfr",
  nodes: DSFR_NODES,
  register: (editor) => registerDsfrEditor(editor),
});
