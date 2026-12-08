import {
  EditorConfig,
  ElementNode,
  LexicalNode,
  NodeKey,
  SerializedElementNode,
  Spread,
} from "lexical";

export type SerializedDsfrContainerNode = Spread<{ arg: string }, SerializedElementNode>;

/**
 * Base des nœuds Lexical représentant un conteneur DSFR éditorial
 * (callout, highlight, quote, accordéon — et alerte via son propre nœud).
 *
 * Règles (cf. spec) :
 * - `createDOM()` renvoie directement le rendu DSFR, SANS enfant DOM ajouté
 *   à la main (sinon le reconcile Lexical casse : Backspace/Enter). Toute
 *   interaction UI passe par un overlay externe.
 * - `__arg` est l'attribut porté par la ligne d'ouverture du conteneur
 *   markdown (sévérité d'une alerte, URL d'image d'une citation…).
 * - Le titre éventuel est la 1ʳᵉ ligne du contenu, entièrement en gras.
 */
export abstract class DsfrContainerNode extends ElementNode {
  __arg: string;

  constructor(arg = "", key?: NodeKey) {
    super(key);
    this.__arg = arg;
  }

  getArg(): string {
    return this.getLatest().__arg;
  }

  setArg(arg: string): void {
    this.getWritable().__arg = arg;
  }

  /** Tag du conteneur rendu (div, figure, section…). */
  abstract domTag(): string;
  /** Classes DSFR du conteneur. */
  abstract domClass(): string;
  /** Applique __arg au DOM (ex. image d'une citation), si pertinent. */
  protected applyArgToDom(_el: HTMLElement): void {}

  createDOM(_config: EditorConfig): HTMLElement {
    const el = document.createElement(this.domTag());
    el.className = this.domClass();
    this.applyArgToDom(el);
    return el;
  }

  updateDOM(prevNode: DsfrContainerNode, dom: HTMLElement): boolean {
    if (prevNode.__arg !== this.__arg || prevNode.domClass() !== this.domClass()) {
      dom.className = this.domClass();
      this.applyArgToDom(dom);
    }
    return false;
  }

  // NB : Lexical 0.54 remplace `static importJSON` sur les sous-classes qui
  // n'en définissent pas elles-mêmes (schéma de sérialisation compilé, qui
  // ne connaît pas notre clé `arg`). Chaque sous-classe définit donc
  // explicitement son importJSON.
  static importJSON(serializedNode: SerializedDsfrContainerNode): DsfrContainerNode {
    const cls = this as unknown as new (arg: string, key?: NodeKey) => DsfrContainerNode;
    return new cls(serializedNode.arg ?? "").updateFromJSON(serializedNode);
  }

  exportJSON(): SerializedDsfrContainerNode {
    return { ...super.exportJSON(), arg: this.getArg() };
  }
}

export function $isDsfrContainerNode(
  node: LexicalNode | null | undefined,
): node is DsfrContainerNode {
  return node instanceof DsfrContainerNode;
}

/* ---------------------------------- */

/** `:::callout Titre optionnel\n…\n:::` → `<div class="fr-callout">` */
export class CalloutNode extends DsfrContainerNode {
  static getType(): string {
    return "dsfr-callout";
  }
  static clone(node: CalloutNode): CalloutNode {
    return new CalloutNode(node.__arg, node.__key);
  }
  static importJSON(s: SerializedDsfrContainerNode): CalloutNode {
    return new CalloutNode(s.arg ?? "").updateFromJSON(s);
  }
  domTag(): string {
    return "div";
  }
  domClass(): string {
    return "fr-callout";
  }
}
export function $createCalloutNode(arg = ""): CalloutNode {
  return new CalloutNode(arg);
}
export function $isCalloutNode(n: LexicalNode | null | undefined): n is CalloutNode {
  return n instanceof CalloutNode;
}

/* ---------------------------------- */

/** `:::highlight\n…\n:::` → `<div class="fr-highlight">` */
export class HighlightNode extends DsfrContainerNode {
  static getType(): string {
    return "dsfr-highlight";
  }
  static clone(node: HighlightNode): HighlightNode {
    return new HighlightNode(node.__arg, node.__key);
  }
  static importJSON(s: SerializedDsfrContainerNode): HighlightNode {
    return new HighlightNode(s.arg ?? "").updateFromJSON(s);
  }
  domTag(): string {
    return "div";
  }
  domClass(): string {
    return "fr-highlight";
  }
}
export function $createHighlightNode(arg = ""): HighlightNode {
  return new HighlightNode(arg);
}
export function $isHighlightNode(n: LexicalNode | null | undefined): n is HighlightNode {
  return n instanceof HighlightNode;
}

/* ---------------------------------- */

/**
 * `:::quote /url/image.png optionnel\n…\n:::` → `<figure class="fr-quote fr-quote--column">`
 *
 * L'URL de l'image est un attribut du nœud (`__arg`), PAS un enfant DOM créé
 * à la main (qui casserait le reconcile). Elle est affichée via une variable
 * CSS (`--dsfr-quote-img` sur un ::after) et éditée via l'overlay externe.
 * Le rendu front (Eleventy) génère le vrai `<div class="fr-quote__image"><img>`.
 */
export class QuoteNode extends DsfrContainerNode {
  static getType(): string {
    return "dsfr-quote";
  }
  static clone(node: QuoteNode): QuoteNode {
    return new QuoteNode(node.__arg, node.__key);
  }
  static importJSON(s: SerializedDsfrContainerNode): QuoteNode {
    return new QuoteNode(s.arg ?? "").updateFromJSON(s);
  }
  domTag(): string {
    return "figure";
  }
  domClass(): string {
    return "fr-quote fr-quote--column";
  }
  protected applyArgToDom(el: HTMLElement): void {
    if (this.__arg) {
      el.classList.add("dsfr-quote--has-image");
      el.style.setProperty("--dsfr-quote-img", `url("${this.__arg}")`);
    } else {
      el.classList.remove("dsfr-quote--has-image");
      el.style.removeProperty("--dsfr-quote-img");
    }
  }
}
export function $createQuoteNode(arg = ""): QuoteNode {
  return new QuoteNode(arg);
}
export function $isQuoteNode(n: LexicalNode | null | undefined): n is QuoteNode {
  return n instanceof QuoteNode;
}

/* ---------------------------------- */

type SerializedAccordionNode = Spread<
  { arg: string; collapsed: boolean },
  SerializedElementNode
>;

/**
 * `??? Titre de l'accordéon\n…\n???` → `<section class="fr-accordion">`
 *
 * En WYSIWYG le contenu reste éditable inline ; `collapsed` est un état
 * purement éditeur (classe `dsfr-accordion--collapsed` qui masque le contenu,
 * chevron retourné), non exporté en markdown — le repli reste du rendu front.
 */
export class AccordionNode extends DsfrContainerNode {
  __collapsed: boolean;

  constructor(arg = "", key?: NodeKey, collapsed = false) {
    super(arg, key);
    this.__collapsed = collapsed;
  }

  static getType(): string {
    return "dsfr-accordion";
  }
  static clone(node: AccordionNode): AccordionNode {
    return new AccordionNode(node.__arg, node.__key, node.__collapsed);
  }
  static importJSON(s: SerializedAccordionNode): AccordionNode {
    return new AccordionNode(s.arg ?? "", undefined, s.collapsed ?? false).updateFromJSON(s);
  }
  exportJSON(): SerializedAccordionNode {
    return { ...super.exportJSON(), collapsed: this.isCollapsed() };
  }

  isCollapsed(): boolean {
    return this.getLatest().__collapsed;
  }
  setCollapsed(collapsed: boolean): void {
    this.getWritable().__collapsed = collapsed;
  }
  toggleCollapsed(): void {
    this.setCollapsed(!this.isCollapsed());
  }

  domTag(): string {
    return "section";
  }
  domClass(): string {
    return this.__collapsed ? "fr-accordion dsfr-accordion--collapsed" : "fr-accordion";
  }
}
export function $createAccordionNode(arg = ""): AccordionNode {
  return new AccordionNode(arg);
}
export function $isAccordionNode(n: LexicalNode | null | undefined): n is AccordionNode {
  return n instanceof AccordionNode;
}
