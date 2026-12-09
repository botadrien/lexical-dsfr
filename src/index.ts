/**
 * lexical-dsfr — composants DSFR (alerte, encadré, mise en relief, citation,
 * accordéon) comme vrais nœuds Lexical custom (WYSIWYG), avec round-trip
 * markdown `:::…:::` / `???…???` compatible markdown-it-dsfr.
 *
 * Extension Lexical 100 % pure : {@link DSFR_EXTENSION} suit l'interface officielle
 * `LexicalExtension` (nœuds + phase register), consommable par n'importe quel hôte.
 * Le câblage spécifique à un CMS (ex. Sveltia) appartient au projet hôte, pas à cette lib.
 */

export { AlertNode, $createAlertNode, $isAlertNode, SEVERITIES, SEVERITY_LABEL } from "./nodes/AlertNode";
export type { Severity } from "./nodes/AlertNode";
export {
  AccordionNode,
  $createAccordionNode,
  $isAccordionNode,
  CalloutNode,
  $createCalloutNode,
  $isCalloutNode,
  DsfrContainerNode,
  $isDsfrContainerNode,
  HighlightNode,
  $createHighlightNode,
  $isHighlightNode,
  QuoteNode,
  $createQuoteNode,
  $isQuoteNode,
} from "./nodes/DsfrContainerNode";
export {
  ACCORDION_TRANSFORMER,
  ALERT_TRANSFORMER,
  ALL_TRANSFORMERS,
  CALLOUT_TRANSFORMER,
  convertFromMarkdown,
  convertToMarkdown,
  createDsfrContainerTransformer,
  HIGHLIGHT_TRANSFORMER,
  QUOTE_TRANSFORMER,
} from "./transformers/dsfrTransformers";
export { DSFR_EXTENSION, DSFR_NODES, registerDsfrEditor } from "./extension";
export { BlockToolsOverlay } from "./ui/blockToolsOverlay";
export { registerContainerNavigation } from "./ui/containerNavigation";
export { $createFilledContainer } from "./utils/container";
