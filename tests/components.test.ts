import { describe, it, expect, beforeEach } from "vitest";
import { createEditor, $getRoot } from "lexical";
import { registerRichText } from "@lexical/rich-text";

import { AlertNode } from "../src/nodes/AlertNode";
import {
  AccordionNode,
  $isAccordionNode,
  $isCalloutNode,
  $isDsfrContainerNode,
  $isHighlightNode,
  $isQuoteNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
} from "../src/nodes/DsfrContainerNode";
import { convertFromMarkdown, convertToMarkdown } from "../src/transformers/dsfrTransformers";

function makeEditor() {
  const editor = createEditor({
    namespace: "test-components",
    nodes: [AlertNode, CalloutNode, HighlightNode, QuoteNode, AccordionNode],
    onError: (e) => {
      throw e;
    },
  });
  registerRichText(editor);
  editor.setRootElement(document.createElement("div"));
  return editor;
}

describe("conteneurs DSFR — import markdown", () => {
  let editor: ReturnType<typeof makeEditor>;

  beforeEach(() => {
    editor = makeEditor();
  });

  function importMd(md: string) {
    editor.update(() => {
      $getRoot().clear();
      convertFromMarkdown(md);
    });
  }

  it("callout : :::callout Titre\n…\n::: → div.fr-callout, titre en gras", () => {
    importMd(":::callout À retenir\nContenu de l'encadré.\n:::");
    editor.read(() => {
      const node = $getRoot().getFirstChild();
      if (!$isCalloutNode(node)) throw new Error("pas un callout");
      expect(node.getFirstChild()?.getTextContent()).toBe("À retenir");
      expect(node.getTextContent()).toContain("Contenu de l'encadré.");
      const el = editor.getElementByKey(node.getKey());
      expect(el!.className).toBe("fr-callout");
    });
  });

  it("highlight : :::highlight\n…\n::: → div.fr-highlight", () => {
    importMd(":::highlight\nMise en relief.\n:::");
    editor.read(() => {
      const node = $getRoot().getFirstChild();
      expect($isHighlightNode(node)).toBe(true);
      const el = editor.getElementByKey(node!.getKey());
      expect(el!.className).toBe("fr-highlight");
    });
  });

  it("quote : :::quote /img/a.png\n…\n::: → figure.fr-quote avec arg image", () => {
    importMd(":::quote /img/a.png\n« Belle citation. »\n:::");
    editor.read(() => {
      const node = $getRoot().getFirstChild();
      expect($isQuoteNode(node)).toBe(true);
      expect((node as QuoteNode).getArg()).toBe("/img/a.png");
      const el = editor.getElementByKey(node!.getKey())!;
      expect(el.className).toContain("fr-quote");
      expect(el.classList.contains("dsfr-quote--has-image")).toBe(true);
    });
  });

  it("accordion : ??? Titre\n…\n??? → section.fr-accordion, titre en gras", () => {
    importMd("??? Questions fréquentes\nContenu…\n???");
    editor.read(() => {
      const node = $getRoot().getFirstChild();
      if (!$isAccordionNode(node)) throw new Error("pas un accordéon");
      expect(node.getFirstChild()?.getTextContent()).toBe("Questions fréquentes");
      const el = editor.getElementByKey(node.getKey());
      expect(el!.tagName).toBe("SECTION");
      expect(el!.className).toBe("fr-accordion");
    });
  });
});

describe("conteneurs DSFR — round-trip markdown", () => {
  let editor: ReturnType<typeof makeEditor>;

  beforeEach(() => {
    editor = makeEditor();
  });

  it("exporte chaque conteneur avec sa syntaxe d'origine", () => {
    const md = [
      "Intro.",
      "",
      ":::success Bravo\nC'est noté.\n:::",
      "",
      ":::callout À retenir\nPensez aux sauvegardes.\n:::",
      "",
      ":::highlight\nUne mise en relief.\n:::",
      "",
      ":::quote /img/a.png\n« Citation. »\n:::",
      "",
      "??? FAQ\nRéponse…\n???",
      "",
      "Outro.",
    ].join("\n");

    editor.update(() => {
      $getRoot().clear();
      convertFromMarkdown(md);
    });

    // tous les conteneurs sont bien des nœuds DSFR
    editor.read(() => {
      const containers = $getRoot().getChildren().filter($isDsfrContainerNode);
      // AlertNode n'hérite pas de DsfrContainerNode : on compte à part
      const alerts = $getRoot().getChildren().filter((c) => c instanceof AlertNode);
      expect(containers).toHaveLength(4);
      expect(alerts).toHaveLength(1);
    });

    const out = editor.read(() => convertToMarkdown());
    expect(out).toContain(":::success Bravo");
    expect(out).toContain(":::callout À retenir");
    expect(out).toContain(":::highlight");
    expect(out).toContain(":::quote /img/a.png");
    expect(out).toContain("??? FAQ");
    expect(out).toContain("C'est noté.");
    expect(out).toContain("Pensez aux sauvegardes.");
    expect(out).toContain("Une mise en relief.");
    expect(out).toContain("« Citation. »");
    expect(out).toContain("Réponse…");
    expect(out).toContain("Intro.");
    expect(out).toContain("Outro.");
  });
});
