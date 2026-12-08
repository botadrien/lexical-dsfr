import {
  $applyNodeReplacement,
  EditorConfig,
  ElementNode,
  LexicalNode,
  NodeKey,
  SerializedElementNode,
  Spread,
} from "lexical";

export const SEVERITIES = ["info", "success", "warning", "error"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SEVERITY_LABEL: Record<Severity, string> = {
  info: "information",
  success: "succès",
  warning: "attention",
  error: "erreur",
};

type SerializedAlertNode = Spread<{ severity: Severity }, SerializedElementNode>;

/**
 * Nœud Lexical custom représentant un composant DSFR `<div class="fr-alert">`.
 *
 * Principe clé : `createDOM()` renvoie directement le rendu DSFR, sans aucun
 * enfant DOM ajouté à la main — sinon le reconcile Lexical casse
 * (Backspace/Enter). Toute interaction UI passe par un overlay externe.
 */
export class AlertNode extends ElementNode {
  __severity: Severity;

  static getType(): string {
    return "dsfr-alert";
  }

  static clone(node: AlertNode): AlertNode {
    return new AlertNode(node.__severity, node.__key);
  }

  constructor(severity: Severity = "info", key?: NodeKey) {
    super(key);
    this.__severity = severity;
  }

  getSeverity(): Severity {
    return this.getLatest().__severity;
  }

  setSeverity(severity: Severity): void {
    this.getWritable().__severity = severity;
  }

  cycleSeverity(): void {
    const next =
      SEVERITIES[(SEVERITIES.indexOf(this.getSeverity()) + 1) % SEVERITIES.length];
    this.setSeverity(next);
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const el = document.createElement("div");
    el.className = `fr-alert fr-alert--${this.__severity} fr-alert--sm`;
    // Accessibilité (alertes ajoutées dynamiquement) : role adapté à la sévérité
    el.setAttribute("role", this.__severity === "info" || this.__severity === "success" ? "status" : "alert");
    return el;
  }

  updateDOM(prevNode: AlertNode, dom: HTMLElement): boolean {
    if (prevNode.__severity !== this.__severity) {
      dom.className = `fr-alert fr-alert--${this.__severity} fr-alert--sm`;
      dom.setAttribute(
        "role",
        this.__severity === "info" || this.__severity === "success" ? "status" : "alert",
      );
    }
    return false;
  }

  static importJSON(serializedNode: SerializedAlertNode): AlertNode {
    return $createAlertNode(serializedNode.severity).updateFromJSON(serializedNode);
  }

  exportJSON(): SerializedAlertNode {
    return { ...super.exportJSON(), severity: this.getSeverity() };
  }
}

export function $createAlertNode(severity: Severity = "info"): AlertNode {
  return $applyNodeReplacement(new AlertNode(severity));
}

export function $isAlertNode(
  node: LexicalNode | null | undefined,
): node is AlertNode {
  return node instanceof AlertNode;
}
