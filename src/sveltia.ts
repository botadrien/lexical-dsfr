import type { Klass, LexicalEditor, LexicalNode } from "lexical";
import type { Transformer } from "@lexical/markdown";
import MarkdownIt from "markdown-it";

import { $createAlertNode, AlertNode } from "./nodes/AlertNode";
import {
  $createAccordionNode,
  $createCalloutNode,
  $createHighlightNode,
  $createQuoteNode,
  AccordionNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
} from "./nodes/DsfrContainerNode";
import {
  ACCORDION_TRANSFORMER,
  ALERT_TRANSFORMER,
  CALLOUT_TRANSFORMER,
  HIGHLIGHT_TRANSFORMER,
  QUOTE_TRANSFORMER,
} from "./transformers/dsfrTransformers";
import { BlockToolsOverlay } from "./ui/blockToolsOverlay";
import { registerContainerNavigation } from "./ui/containerNavigation";
import { $createFilledContainer } from "./utils/container";

/**
 * Sous-chemin optionnel `lexical-dsfr/sveltia` : adapter pour un CMS Sveltia (fork).
 * L'entrée racine `lexical-dsfr` reste 100 % Lexical et n'importe rien de Sveltia.
 *
 * Contrat minimal du CMS exposé par `CMS.registerLexicalNode()`.
 * Voir la branche `feat/register-lexical-node` de sveltia-cms.
 */
export interface LexicalNodeRegistration {
  id: string;
  label?: string;
  icon?: string;
  trigger?: "menuitem" | "button";
  /** Classe du nœud Lexical, enregistrée telle quelle dans l'éditeur. */
  node: Klass<LexicalNode>;
  /** Instance créée à l'insertion (menu Insérer / mode texte). Défaut : `new node()`. */
  createNode?: (props?: Record<string, unknown>) => LexicalNode;
  /** Transformer markdown du nœud (import, export, collage, raccourcis clavier). */
  transformer: Transformer;
  /** Markdown inséré en mode texte brut. Défaut : export d'un nouveau nœud. */
  createMarkdown?: () => string;
  /** Regex du bloc markdown, utilisée pour l'aperçu (avec `toPreview`). */
  pattern?: RegExp;
  /** Aperçu du composant dans le panneau de prévisualisation. */
  toPreview?: (props: Record<string, any>) => string;
  /**
   * Hook appelé avec l'instance Lexical de chaque champ rich text où le nœud
   * est activé. Peut retourner une fonction de nettoyage.
   */
  register?: (editor: LexicalEditor) => void | (() => void);
}

export interface SveltiaCMSLike {
  registerLexicalNode: (definition: LexicalNodeRegistration) => void;
}

// markdown-it pur (markdown-it-dsfr est CJS → casse les bundles Vite)
const md = new MarkdownIt({ html: false, linkify: true });

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Titre du conteneur = 1ʳᵉ ligne, rendue en gras comme dans l'éditeur. */
function previewTitle(title: string | undefined, cls?: string): string {
  if (!title) return "";
  const inner = `<strong>${escapeHtml(title)}</strong>`;
  return cls ? `<p class="${cls}">${inner}</p>` : `<p>${inner}</p>`;
}

function previewBody(body: string | undefined): string {
  return md.render(body ?? "");
}

/**
 * Les 5 composants DSFR enregistrés par {@link registerLexicalDsfr}, dans l'ordre du menu
 * « Insérer ». Le titre éventuel d'un conteneur est sa 1ʳᵉ ligne, entièrement en gras.
 */
const COMPONENTS: LexicalNodeRegistration[] = [
  {
    id: "dsfr-alert",
    label: "Alerte",
    icon: "notification_important",
    node: AlertNode,
    createNode: () => $createFilledContainer($createAlertNode("info"), "Titre de l'alerte"),
    transformer: ALERT_TRANSFORMER,
    createMarkdown: () => ":::info Titre de l'alerte\n\nContenu de l'alerte\n:::",
    pattern:
      /^:::(?<severity>info|success|warning|error)(?: (?<title>[^\n]*))?\n(?<body>[\s\S]*?)\n:::$/gm,
    toPreview: ({ severity, title, body }) =>
      `<div class="fr-alert fr-alert--${escapeHtml(severity ?? "info")} fr-alert--sm">` +
      `${previewTitle(title)}${previewBody(body)}</div>`,
  },
  {
    id: "dsfr-callout",
    label: "Encadré",
    icon: "lightbulb",
    node: CalloutNode,
    createNode: () => $createFilledContainer($createCalloutNode(), "Titre de l'encadré"),
    transformer: CALLOUT_TRANSFORMER,
    createMarkdown: () => ":::callout Titre de l'encadré\n\nContenu\n:::",
    pattern: /^:::callout(?: (?<title>[^\n]*))?\n(?<body>[\s\S]*?)\n:::$/gm,
    toPreview: ({ title, body }) =>
      `<div class="fr-callout">${previewTitle(title, "fr-callout__title")}${previewBody(body)}</div>`,
  },
  {
    id: "dsfr-highlight",
    label: "Mise en relief",
    icon: "ink_highlighter",
    node: HighlightNode,
    createNode: () => $createFilledContainer($createHighlightNode(), "Texte mis en relief"),
    transformer: HIGHLIGHT_TRANSFORMER,
    createMarkdown: () => ":::highlight\n\nTexte mis en relief\n:::",
    pattern: /^:::highlight\n(?<body>[\s\S]*?)\n:::$/gm,
    toPreview: ({ body }) => `<div class="fr-highlight">${previewBody(body)}</div>`,
  },
  {
    id: "dsfr-quote",
    label: "Citation",
    icon: "format_quote",
    node: QuoteNode,
    createNode: () => $createFilledContainer($createQuoteNode(), "« Citation »"),
    transformer: QUOTE_TRANSFORMER,
    createMarkdown: () => ":::quote\n\n« Citation »\n:::",
    pattern: /^:::quote(?: (?<image>[^\n]*))?\n(?<body>[\s\S]*?)\n:::$/gm,
    toPreview: ({ image, body }) =>
      `<figure class="fr-quote fr-quote--column">` +
      (image ? `<div class="fr-quote__image"><img src="${escapeHtml(image)}" alt=""></div>` : "") +
      `<blockquote>${previewBody(body)}</blockquote></figure>`,
  },
  {
    id: "dsfr-accordion",
    label: "Accordéon",
    icon: "menu_open",
    node: AccordionNode,
    createNode: () => $createFilledContainer($createAccordionNode(), "Titre de l'accordéon"),
    transformer: ACCORDION_TRANSFORMER,
    createMarkdown: () => "??? Titre de l'accordéon\n\nContenu\n???",
    pattern: /^\?\?\? (?<title>[^\n]*)\n(?<body>[\s\S]*?)\n\?\?\?$/gm,
    toPreview: ({ title, body }) =>
      `<section class="fr-accordion"><h3 class="fr-accordion__title">${escapeHtml(title ?? "")}</h3>` +
      `<div class="fr-collapse">${previewBody(body)}</div></section>`,
  },
];

/**
 * Enregistre les 5 composants DSFR comme nœuds Lexical natifs dans un CMS Sveltia (fork) :
 *
 * ```ts
 * import { registerLexicalDsfr } from "lexical-dsfr";
 *
 * registerLexicalDsfr(CMS); // avant CMS.init()
 * ```
 *
 * Chaque nœud apparaît dans le menu « Insérer » des champs `richtext` /
 * `markdown` où il est listé dans `editor_components`, est éditable inline
 * (WYSIWYG), et round-trip en markdown `:::…:::` / `???…???` (syntaxe
 * markdown-it-dsfr, compatible avec le rendu Eleventy existant).
 *
 * Le hook `register` branché sur chaque nœud appelle, par éditeur, l'overlay
 * d'outils (sévérité de l'alerte, image de la citation, repli de l'accordéon)
 * et la navigation clavier aux bords des conteneurs.
 *
 * Prérequis côté page admin : charger le CSS du DSFR (les `createDOM()`
 * rendent les vrais composants DSFR) et `lexical-dsfr/style.css`.
 */
export function registerLexicalDsfr(CMS: SveltiaCMSLike): void {
  // Hook commun : overlay externe (jamais d'UI dans le DOM du nœud) + navigation clavier
  const register = (editor: LexicalEditor): (() => void) => {
    const overlay = new BlockToolsOverlay(editor);
    const removeNavigation = registerContainerNavigation(editor);
    return () => {
      removeNavigation();
      overlay.dispose();
    };
  };

  for (const component of COMPONENTS) {
    CMS.registerLexicalNode({ ...component, register });
  }
}
