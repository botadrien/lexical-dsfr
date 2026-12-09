import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  $getRoot,
  $getNodeByKey,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  $isTextNode,
  INSERT_PARAGRAPH_COMMAND,
  KEY_ARROW_DOWN_COMMAND,
} from "lexical";

import { $isAlertNode } from "../src/nodes/AlertNode";
import { $isAccordionNode, $isCalloutNode } from "../src/nodes/DsfrContainerNode";
import { convertFromMarkdown } from "../src/transformers/dsfrTransformers";
import { registerContainerNavigation } from "../src/ui/containerNavigation";
import { makeEditor } from "./helpers";

const DEMO = ":::warning A\nTexte alerte.\n:::\n\n:::callout B\nTexte callout.\n:::";

function editorWithNav() {
  const editor = makeEditor();
  registerContainerNavigation(editor);
  return editor;
}

function loadDemo(editor: ReturnType<typeof makeEditor>) {
  editor.update(() => {
    $getRoot().clear();
    convertFromMarkdown(DEMO);
  });
}

describe("sortie des conteneurs au clavier", () => {
  it("Entrée à la fin du dernier bloc d'une alerte crée un paragraphe ENTRE les deux conteneurs", () => {
    const editor = editorWithNav();
    loadDemo(editor);
    editor.update(() => {
      const alert = $getRoot().getChildren().find($isAlertNode);
      if (!alert) throw new Error("pas d'alerte");
      alert.getLastChild()!.selectEnd();
    });

    editor.dispatchCommand(INSERT_PARAGRAPH_COMMAND, undefined);

    editor.read(() => {
      const children = $getRoot().getChildren();
      expect($isAlertNode(children[0])).toBe(true);
      expect($isParagraphNode(children[1])).toBe(true);
      expect(children[1].getTextContent()).toBe("");
      expect($isCalloutNode(children[2])).toBe(true);
      // le caret est dans le nouveau paragraphe
      const sel = $getSelection();
      if (!$isRangeSelection(sel)) throw new Error("pas de sélection range");
      expect($isParagraphNode(sel.anchor.getNode().getTopLevelElement())).toBe(true);
    });
  });

  it("Entrée au milieu du contenu reste DANS le conteneur (comportement natif)", () => {
    const editor = editorWithNav();
    loadDemo(editor);
    editor.update(() => {
      const alert = $getRoot().getChildren().find($isAlertNode)!;
      const last = alert.getLastChild();
      if (!$isParagraphNode(last)) throw new Error("dernier enfant pas un paragraphe");
      const text = last.getFirstChild();
      if (!$isTextNode(text)) throw new Error("pas de texte");
      text.select(2, 2); // caret au milieu de "Texte alerte."
    });

    editor.dispatchCommand(INSERT_PARAGRAPH_COMMAND, undefined);

    editor.read(() => {
      const children = $getRoot().getChildren();
      expect(children).toHaveLength(2); // rien d'inséré entre les conteneurs
      const alert = children[0];
      if (!$isAlertNode(alert)) throw new Error("pas une alerte");
      // titre + 2 morceaux de paragraphe scindé, tout reste dans l'alerte
      expect(alert.getChildrenSize()).toBe(3);
    });
  });

  it("Flèche bas à la fin d'un conteneur déplace la sélection dans le bloc suivant", () => {
    const editor = editorWithNav();
    loadDemo(editor);
    editor.update(() => {
      const alert = $getRoot().getChildren().find($isAlertNode)!;
      alert.getLastChild()!.selectEnd();
    });

    editor.dispatchCommand(KEY_ARROW_DOWN_COMMAND, new KeyboardEvent("keydown", { key: "ArrowDown" }));

    editor.read(() => {
      const sel = $getSelection();
      if (!$isRangeSelection(sel)) throw new Error("pas de sélection range");
      const top = sel.anchor.getNode().getTopLevelElement();
      expect($isCalloutNode(top)).toBe(true);
    });
  });
});

describe("accordéon repliable", () => {
  it("toggleCollapsed ajoute la classe dsfr-accordion--collapsed au DOM", () => {
    const editor = makeEditor();
    editor.update(() => {
      $getRoot().clear();
      convertFromMarkdown("??? FAQ\nRéponse.\n???");
    });
    const key = editor.read(() => {
      const n = $getRoot().getFirstChild();
      if (!$isAccordionNode(n)) throw new Error("pas un accordéon");
      return n.getKey();
    });
    editor.read(() => {
      expect(editor.getElementByKey(key)!.className).toBe("fr-accordion");
    });

    editor.update(() => {
      const n = $getNodeByKey(key);
      if ($isAccordionNode(n)) n.toggleCollapsed();
    });

    editor.read(() => {
      const el = editor.getElementByKey(key)!;
      expect(el.className).toContain("dsfr-accordion--collapsed");
      const n = $getNodeByKey(key);
      if (!$isAccordionNode(n)) throw new Error("plus un accordéon");
      expect(n.isCollapsed()).toBe(true);
      // le collapsed est conservé par le JSON
      const json = n.exportJSON() as unknown as { collapsed: boolean };
      expect(json.collapsed).toBe(true);
    });
  });
});

describe("non-régression CSS éditeur", () => {
  const css = readFileSync(`${process.cwd()}/src/style.css`, "utf8");

  it("la citation est alignée à gauche dans l'éditeur (pas de décalage media md)", () => {
    expect(css).toMatch(/:is\(#editor, \.lexical-root\) \.fr-quote\s*\{[^}]*text-align:\s*left/);
    expect(css).toMatch(/:is\(#editor, \.lexical-root\) \.fr-quote\s*\{[^}]*background:\s*none/);
    expect(css).toMatch(/:is\(#editor, \.lexical-root\) \.fr-quote--column\s*\{[^}]*margin-left:\s*0/);
  });

  it("l'accordéon n'a pas de bordure currentColor (barre noire) dans l'éditeur", () => {
    expect(css).toMatch(/:is\(#editor, \.lexical-root\) section\.fr-accordion\s*\{[^}]*border:\s*0/);
  });

  it("la zone éditeur a une bordure propre (pas fr-input → pas de box-shadow inset noir)", () => {
    const html = readFileSync(`${process.cwd()}/index.html`, "utf8");
    expect(html).not.toMatch(/id="editor"[^>]*class="fr-input"/);
    expect(css).toMatch(/#editor\s*\{[^}]*border:\s*1px solid/);
  });

  it("l'accordéon replié masque le contenu via CSS", () => {
    expect(css).toContain("dsfr-accordion--collapsed > p:not(:first-child)");
    expect(css).toMatch(/dsfr-accordion--collapsed > p:not\(:first-child\)\s*\{[^}]*display:\s*none/);
  });
});
