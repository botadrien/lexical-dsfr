import { $getNodeByKey, $getSelection, $isRangeSelection, LexicalEditor } from "lexical";

import { $isAlertNode, SEVERITIES, SEVERITY_LABEL } from "../nodes/AlertNode";
import {
  $isAccordionNode,
  $isDsfrContainerNode,
  $isQuoteNode,
} from "../nodes/DsfrContainerNode";

/**
 * Overlay externe positionné sur le bord gauche du conteneur DSFR actif.
 *
 * Jamais d'UI custom dans le DOM du nœud (createDOM) : ça casserait le
 * reconcile Lexical. Selon le type de conteneur, affiche :
 * - alerte  → bouton ⇄ qui cycle la sévérité info → success → warning → error
 * - citation → bouton 🖼 pour éditer l'URL de l'image (attribut du nœud)
 */
export class BlockToolsOverlay {
  private editor: LexicalEditor;
  private bar: HTMLDivElement;
  private currentKey: string | null = null;
  private removeListener: () => void;

  constructor(editor: LexicalEditor) {
    this.editor = editor;

    this.bar = document.createElement("div");
    this.bar.className = "dsfr-block-tools";
    this.bar.style.display = "none";
    document.body.append(this.bar);

    this.removeListener = this.editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        let node = selection && $isRangeSelection(selection) ? selection.anchor.getNode() : null;
        let container = null;
        while (node) {
          if ($isDsfrContainerNode(node) || $isAlertNode(node)) {
            container = node;
            break;
          }
          node = node.getParent();
        }
        this.currentKey = container ? container.getKey() : null;
      });
      this.render();
    });

    window.addEventListener("scroll", this.position, true);
    window.addEventListener("resize", this.position);
  }

  private makeButton(label: string, title: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dsfr-block-tools__btn";
    btn.textContent = label;
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  private render(): void {
    const key = this.currentKey;
    this.bar.innerHTML = "";
    if (!key) {
      this.bar.style.display = "none";
      return;
    }
    this.editor.read(() => {
      const node = $getNodeByKey(key);
      if ($isAlertNode(node)) {
        const severity = node.getSeverity();
        this.bar.append(
          this.makeButton(
            "⇄",
            `Type : ${SEVERITY_LABEL[severity]} — cliquer pour changer (${SEVERITIES.join(" → ")})`,
            () =>
              this.editor.update(() => {
                const n = $getNodeByKey(key);
                if ($isAlertNode(n)) n.cycleSeverity();
              }),
          ),
        );
      }
      if ($isAccordionNode(node)) {
        const collapsed = node.isCollapsed();
        this.bar.append(
          this.makeButton(collapsed ? "⯈" : "⯆", collapsed ? "Déplier l'accordéon" : "Replier l'accordéon", () =>
            this.editor.update(() => {
              const n = $getNodeByKey(key);
              if ($isAccordionNode(n)) n.toggleCollapsed();
            }),
          ),
        );
      }
      if ($isQuoteNode(node)) {
        this.bar.append(
          this.makeButton("🖼", "URL de l'image de la citation", () => {
            const current = this.editor.read(() => {
              const n = $getNodeByKey(key);
              return $isQuoteNode(n) ? n.getArg() : "";
            });
            const url = window.prompt("URL de l'image (laisser vide pour retirer) :", current);
            if (url !== null) {
              this.editor.update(() => {
                const n = $getNodeByKey(key);
                if ($isQuoteNode(n)) n.setArg(url.trim());
              });
            }
          }),
        );
      }
    });
    if (this.bar.children.length === 0) {
      this.bar.style.display = "none";
      return;
    }
    this.bar.style.display = "flex";
    this.position();
  }

  private position = (): void => {
    const key = this.currentKey;
    if (!key || this.bar.style.display === "none") return;
    const rect = this.editor.read(() => {
      const el = this.editor.getElementByKey(key);
      return el ? el.getBoundingClientRect() : null;
    });
    if (!rect) {
      this.bar.style.display = "none";
      return;
    }
    this.bar.style.top = `${rect.top + window.scrollY}px`;
    this.bar.style.left = `${rect.left + window.scrollX - 2.25}rem`;
    this.bar.style.height = `${rect.height}px`;
  };

  dispose(): void {
    this.removeListener();
    window.removeEventListener("scroll", this.position, true);
    window.removeEventListener("resize", this.position);
    this.bar.remove();
  }
}
