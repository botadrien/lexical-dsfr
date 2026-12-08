import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  $isTextNode,
  COMMAND_PRIORITY_HIGH,
  KEY_DOWN_COMMAND,
  LexicalEditor,
} from "lexical";

import { $createAlertNode } from "../nodes/AlertNode";
import {
  $createAccordionNode,
  $createCalloutNode,
  $createHighlightNode,
  $createQuoteNode,
  DsfrContainerNode,
} from "../nodes/DsfrContainerNode";

export type SlashMenuOption = {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  onSelect: () => void;
};

/**
 * Insère un conteneur DSFR à la place de la commande slash.
 * Si le bloc courant est vide après suppression du "/…", il est remplacé
 * par le conteneur ; sinon le conteneur est inséré après le bloc courant.
 * `title` (optionnel) devient la 1ʳᵉ ligne du contenu, en gras.
 */
export function $insertDsfrContainer(
  node: DsfrContainerNode | ReturnType<typeof $createAlertNode>,
  opts: { title?: string } = {},
): void {
  if (opts.title) {
    const titleParagraph = $createParagraphNode();
    const title = $createTextNode(opts.title);
    title.setFormat("bold");
    titleParagraph.append(title);
    node.append(titleParagraph);
  }
  node.append($createParagraphNode());

  const selection = $getSelection();
  const anchorNode =
    selection && $isRangeSelection(selection) ? selection.anchor.getNode() : null;
  const topLevel = anchorNode ? anchorNode.getTopLevelElement() : null;

  if (topLevel && $isParagraphNode(topLevel) && topLevel.getTextContent().trim() === "") {
    topLevel.replace(node);
  } else if (topLevel) {
    topLevel.insertAfter(node);
  } else {
    $getRoot().append(node);
  }
  node.selectStart();
}

export const SLASH_OPTIONS: SlashMenuOption[] = [
  {
    id: "dsfr-alert",
    title: "Alerte",
    description: "Composant DSFR fr-alert (info, succès, attention, erreur)",
    keywords: ["alerte", "alert", "info", "success", "warning", "error"],
    onSelect: () => $insertDsfrContainer($createAlertNode("info"), { title: "Titre de l'alerte" }),
  },
  {
    id: "dsfr-callout",
    title: "Encadré",
    description: "Composant DSFR fr-callout",
    keywords: ["callout", "encadré", "encadre"],
    onSelect: () =>
      $insertDsfrContainer($createCalloutNode(), { title: "Titre de l'encadré" }),
  },
  {
    id: "dsfr-highlight",
    title: "Mise en relief",
    description: "Composant DSFR fr-highlight",
    keywords: ["highlight", "relief", "mise en relief"],
    onSelect: () => $insertDsfrContainer($createHighlightNode()),
  },
  {
    id: "dsfr-quote",
    title: "Citation",
    description: "Composant DSFR fr-quote (image optionnelle)",
    keywords: ["quote", "citation"],
    onSelect: () => $insertDsfrContainer($createQuoteNode()),
  },
  {
    id: "dsfr-accordion",
    title: "Accordéon",
    description: "Composant DSFR fr-accordion",
    keywords: ["accordion", "accordéon", "accordeon"],
    onSelect: () =>
      $insertDsfrContainer($createAccordionNode(), { title: "Titre de l'accordéon" }),
  },
];

/** Extrait la query d'une commande slash depuis le texte avant le caret. */
export function matchSlashQuery(beforeCaret: string): string | null {
  const match = beforeCaret.match(/\/([a-zA-Z0-9à-ü]*)$/);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Applique l'option choisie : supprime le texte "/query" saisi puis exécute
 * l'action. À appeler dans un editor.update().
 */
export function $applySlashOption(option: SlashMenuOption, query: string): void {
  const selection = $getSelection();
  if (selection && $isRangeSelection(selection)) {
    const anchor = selection.anchor;
    const node = anchor.getNode();
    if ($isTextNode(node)) {
      const start = anchor.offset - query.length - 1;
      if (start >= 0 && node.getTextContent().slice(start, anchor.offset) === `/${query}`) {
        node.spliceText(start, query.length + 1, "", true);
      }
    }
  }
  option.onSelect();
}

/**
 * Menu slash vanilla (équivalent du TypeaheadMenuPlugin de la démo Lexical,
 * sans dépendance React) : détecte "/" + query au caret, affiche un menu
 * filtré, navigation clavier (↑ ↓ Entrée Échap), clic pour choisir.
 */
export class SlashCommandMenu {
  private editor: LexicalEditor;
  private options: SlashMenuOption[];
  private menu: HTMLUListElement;
  private filtered: SlashMenuOption[] = [];
  private index = 0;
  private query: string | null = null;
  private open = false;
  private removeUpdate: () => void;
  private removeKey: () => void;
  private onDocMouseDown = (e: MouseEvent): void => {
    if (this.open && !this.menu.contains(e.target as Node)) this.hide();
  };

  constructor(editor: LexicalEditor, options: SlashMenuOption[] = SLASH_OPTIONS) {
    this.editor = editor;
    this.options = options;

    this.menu = document.createElement("ul");
    this.menu.className = "dsfr-slash-menu";
    this.menu.setAttribute("role", "listbox");
    this.menu.hidden = true;
    document.body.append(this.menu);

    this.removeUpdate = editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        let query: string | null = null;
        if (selection && $isRangeSelection(selection) && selection.isCollapsed()) {
          const node = selection.anchor.getNode();
          if ($isTextNode(node)) {
            query = matchSlashQuery(node.getTextContent().slice(0, selection.anchor.offset));
          }
        }
        if (query !== null) {
          this.query = query;
          this.show(query);
        } else {
          this.hide();
        }
      });
      if (this.open) this.position();
    });

    this.removeKey = editor.registerCommand(
      KEY_DOWN_COMMAND,
      (event: KeyboardEvent) => {
        if (!this.open) return false;
        if (event.key === "Escape") {
          this.hide();
          return true;
        }
        if (event.key === "ArrowDown") {
          this.move(1);
          return true;
        }
        if (event.key === "ArrowUp") {
          this.move(-1);
          return true;
        }
        if (event.key === "Enter" || event.key === "Tab") {
          event.preventDefault();
          this.choose(this.filtered[this.index]);
          return true;
        }
        return false;
      },
      COMMAND_PRIORITY_HIGH,
    );

    document.addEventListener("mousedown", this.onDocMouseDown);
  }

  private show(query: string): void {
    this.filtered = this.options.filter(
      (o) =>
        o.title.toLowerCase().includes(query) ||
        o.keywords.some((k) => k.includes(query)),
    );
    if (this.filtered.length === 0) {
      this.hide();
      return;
    }
    this.open = true;
    this.index = 0;
    this.menu.hidden = false;
    this.render();
  }

  private hide(): void {
    this.open = false;
    this.query = null;
    this.menu.hidden = true;
  }

  private move(delta: number): void {
    this.index = (this.index + delta + this.filtered.length) % this.filtered.length;
    this.highlight();
  }

  private render(): void {
    this.menu.innerHTML = "";
    this.filtered.forEach((option, i) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.id = `dsfr-slash-option-${option.id}`;
      const title = document.createElement("span");
      title.className = "dsfr-slash-menu__title";
      title.textContent = option.title;
      const desc = document.createElement("span");
      desc.className = "dsfr-slash-menu__desc";
      desc.textContent = option.description;
      li.append(title, desc);
      li.addEventListener("mousedown", (e) => {
        e.preventDefault(); // garder le focus dans l'éditeur
        this.choose(option);
      });
      li.addEventListener("mouseenter", () => {
        this.index = i;
        this.highlight();
      });
      this.menu.append(li);
    });
    this.highlight();
  }

  private highlight(): void {
    [...this.menu.children].forEach((li, i) => {
      li.setAttribute("aria-selected", i === this.index ? "true" : "false");
    });
  }

  private position(): void {
    const domSelection = window.getSelection();
    if (domSelection && domSelection.rangeCount > 0) {
      const rect = domSelection.getRangeAt(0).getBoundingClientRect();
      this.menu.style.left = `${rect.left + window.scrollX}px`;
      this.menu.style.top = `${rect.bottom + window.scrollY + 4}px`;
    }
  }

  private choose(option: SlashMenuOption | undefined): void {
    if (!option || this.query === null) return;
    const query = this.query;
    this.hide();
    this.editor.update(() => {
      $applySlashOption(option, query);
    });
  }

  dispose(): void {
    this.removeUpdate();
    this.removeKey();
    document.removeEventListener("mousedown", this.onDocMouseDown);
    this.menu.remove();
  }
}
