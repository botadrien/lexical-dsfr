/**
 * lexical-dsfr — composants DSFR (alerte, encadré, mise en relief, citation,
 * accordéon) comme vrais nœuds Lexical custom (WYSIWYG), avec round-trip
 * markdown `:::…:::` / `???…???` compatible markdown-it-dsfr.
 *
 * Point d'entrée pour un CMS Sveltia (fork) : {@link registerLexicalDsfr}.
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
export { BlockToolsOverlay } from "./ui/blockToolsOverlay";
export { registerContainerNavigation } from "./ui/containerNavigation";
export { registerLexicalDsfr } from "./sveltia";
export type { LexicalNodeRegistration, SveltiaCMSLike } from "./sveltia";
