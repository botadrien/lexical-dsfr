import { $getNodeByKey, $getSelection, $isRangeSelection, LexicalEditor } from "lexical";

import { $isAlertNode, SEVERITIES, SEVERITY_LABEL } from "../nodes/AlertNode";

/**
 * Overlay externe positionné sur le picto (::before) du bloc fr-alert.
 *
 * Jamais d'UI custom dans le DOM du nœud (createDOM) : ça casserait le
 * reconcile Lexical. Le clic sur le picto cycle la sévérité.
 */
export class AlertSeverityOverlay {
  private editor: LexicalEditor;
  private toggle: HTMLButtonElement;
  private currentAlertKey: string | null = null;
  private removeListener: () => void;

  constructor(editor: LexicalEditor) {
    this.editor = editor;

    this.toggle = document.createElement("button");
    this.toggle.type = "button";
    this.toggle.className = "dsfr-alert-type-toggle";
    this.toggle.setAttribute("aria-label", "Changer le type d'alerte");
    this.toggle.textContent = "⇄";
    this.toggle.style.cssText = [
      "position: absolute",
      "z-index: 10",
      "width: 2rem",
      "border: none",
      "background: transparent",
      "cursor: pointer",
      "opacity: 0.35",
      "font-size: 1rem",
      "line-height: 1",
      "color: inherit",
    ].join(";");
    this.toggle.addEventListener("mouseenter", () => (this.toggle.style.opacity = "1"));
    this.toggle.addEventListener("mouseleave", () => (this.toggle.style.opacity = "0.35"));
    document.body.append(this.toggle);

    this.toggle.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const key = this.currentAlertKey;
      if (!key) return;
      this.editor.update(() => {
        const node = $getNodeByKey(key);
        if ($isAlertNode(node)) node.cycleSeverity();
      });
    });

    this.removeListener = this.editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        let node = selection && $isRangeSelection(selection) ? selection.anchor.getNode() : null;
        let alert = null;
        while (node) {
          if ($isAlertNode(node)) {
            alert = node;
            break;
          }
          node = node.getParent();
        }
        this.currentAlertKey = alert ? alert.getKey() : null;
      });
      this.positionToggle();
    });

    // Repositionner aussi au scroll/resize
    window.addEventListener("scroll", this.positionToggle, true);
    window.addEventListener("resize", this.positionToggle);
  }

  private positionToggle = (): void => {
    const key = this.currentAlertKey;
    if (!key) {
      this.toggle.style.display = "none";
      return;
    }
    const rect = this.editor.read(() => {
      const node = $getNodeByKey(key);
      if (!$isAlertNode(node)) return null;
      const el = this.editor.getElementByKey(key);
      return el ? el.getBoundingClientRect() : null;
    });
    if (!rect) {
      this.toggle.style.display = "none";
      return;
    }
    const severity = this.editor.read(() => {
      const node = $getNodeByKey(key);
      return $isAlertNode(node) ? node.getSeverity() : "info";
    });
    this.toggle.style.display = "block";
    this.toggle.title = `Type : ${SEVERITY_LABEL[severity]} — cliquer pour changer (${SEVERITIES.join(" → ")})`;
    this.toggle.style.top = `${rect.top + window.scrollY}px`;
    this.toggle.style.left = `${rect.left + window.scrollX + 4}px`;
    this.toggle.style.height = `${rect.height}px`;
  };

  dispose(): void {
    this.removeListener();
    window.removeEventListener("scroll", this.positionToggle, true);
    window.removeEventListener("resize", this.positionToggle);
    this.toggle.remove();
  }
}
