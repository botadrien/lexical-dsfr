import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  $getRoot,
  $createParagraphNode,
  $createTextNode,
  $getNodeByKey,
  $isParagraphNode,
  $isTextNode,
} from "lexical";

import { AlertNode, $isAlertNode } from "../src/nodes/AlertNode";
import {
  QuoteNode,
  $isAccordionNode,
  $isCalloutNode,
  $isHighlightNode,
  $isQuoteNode,
} from "../src/nodes/DsfrContainerNode";
import { convertFromMarkdown, convertToMarkdown } from "../src/transformers/dsfrTransformers";
import { $applySlashOption, SLASH_OPTIONS } from "../src/ui/slashCommandMenu";
import { makeEditor } from "./helpers";

function importMd(editor: ReturnType<typeof makeEditor>, md: string) {
  editor.update(() => {
    $getRoot().clear();
    convertFromMarkdown(md);
  });
}

describe("updateDOM — le DOM suit les changements d'attributs", () => {
  it("alerte : setSeverity met à jour la classe fr-alert--*", () => {
    const editor = makeEditor();
    importMd(editor, ":::info Info\nContenu.\n:::");
    const key = editor.read(() => {
      const n = $getRoot().getFirstChild();
      if (!$isAlertNode(n)) throw new Error("pas une alerte");
      return n.getKey();
    });
    expect(editor.read(() => editor.getElementByKey(key)!.className)).toContain("fr-alert--info");

    editor.update(() => {
      const n = $getNodeByKeySafe(key);
      if ($isAlertNode(n)) n.setSeverity("error");
    });
    editor.read(() => {
      expect(editor.getElementByKey(key)!.className).toContain("fr-alert--error");
      expect(editor.getElementByKey(key)!.className).not.toContain("fr-alert--info");
      expect(editor.getElementByKey(key)!.getAttribute("role")).toBe("alert");
    });
  });

  it("citation : setArg ajoute/retire la classe image et la variable CSS", () => {
    const editor = makeEditor();
    importMd(editor, ":::quote\n« Sans image. »\n:::");
    const key = editor.read(() => {
      const n = $getRoot().getFirstChild();
      if (!$isQuoteNode(n)) throw new Error("pas une quote");
      return n.getKey();
    });
    editor.read(() => {
      const el = editor.getElementByKey(key)!;
      expect(el.classList.contains("dsfr-quote--has-image")).toBe(false);
    });

    editor.update(() => {
      const n = $getNodeByKeySafe(key);
      if ($isQuoteNode(n)) n.setArg("/img/a.png");
    });
    editor.read(() => {
      const el = editor.getElementByKey(key)!;
      expect(el.classList.contains("dsfr-quote--has-image")).toBe(true);
      expect(el.style.getPropertyValue("--dsfr-quote-img")).toContain("/img/a.png");
    });
  });
});

// helper local
function $getNodeByKeySafe(key: string) {
  return $getNodeByKey(key);
}

describe("importJSON / exportJSON", () => {
  it("round-trip JSON conserve le type et l'arg de chaque conteneur", () => {
    const editor = makeEditor();
    editor.update(() => {
      const alert = new AlertNode("warning");
      alert.append($createParagraphNode());
      $getRoot().append(alert);
      const quote = new QuoteNode("/img/q.png");
      quote.append($createParagraphNode());
      $getRoot().append(quote);
    });
    editor.update(() => {
      const [alertJson, quoteJson] = $getRoot()
        .getChildren()
        .map((n) => n.exportJSON()) as Array<Record<string, unknown>>;

      // importJSON crée des nœuds → doit tourner dans un update
      const alert = AlertNode.importJSON(alertJson as never);
      expect(alert.getSeverity()).toBe("warning");
      const quote = QuoteNode.importJSON(quoteJson as never);
      expect(quote.getArg()).toBe("/img/q.png");
    });
  });
});

describe("import markdown — le titre est un vrai texte en gras", () => {
  it("callout : 1ʳᵉ ligne = TextNode bold", () => {
    const editor = makeEditor();
    importMd(editor, ":::callout Mon titre\nCorps.\n:::");
    editor.read(() => {
      const node = $getRoot().getFirstChild();
      if (!$isCalloutNode(node)) throw new Error("pas un callout");
      const para = node.getFirstChild();
      if (!$isParagraphNode(para)) throw new Error("1er enfant pas un paragraphe");
      const firstText = para.getAllTextNodes()[0];
      expect($isTextNode(firstText)).toBe(true);
      expect(firstText!.hasFormat("bold")).toBe(true);
      expect(firstText!.getTextContent()).toBe("Mon titre");
    });
  });
});

describe("export markdown — edge cases", () => {
  it("alerte sans titre exporte :::info sans espace parasite", () => {
    const editor = makeEditor();
    editor.update(() => {
      const alert = new AlertNode("info");
      const p = $createParagraphNode();
      p.append($createTextNode("Juste un contenu."));
      alert.append(p);
      $getRoot().append(alert);
    });
    const out = editor.read(() => convertToMarkdown());
    expect(out).toContain(":::info\n");
    expect(out).not.toContain(":::info \n");
    expect(out).toContain("Juste un contenu.");
    expect(out).toContain(":::");
  });

  it("citation sans image exporte :::quote sans arg", () => {
    const editor = makeEditor();
    importMd(editor, ":::quote\n« Une citation. »\n:::");
    const out = editor.read(() => convertToMarkdown());
    expect(out).toContain(":::quote\n");
    expect(out).toContain("« Une citation. »");
  });

  it("callout sans titre exporte :::callout seul", () => {
    const editor = makeEditor();
    importMd(editor, ":::callout\nSans titre.\n:::");
    const out = editor.read(() => convertToMarkdown());
    expect(out).toContain(":::callout\n");
    expect(out).toContain("Sans titre.");
  });

  it("contenu multi-blocs avec liste dans un conteneur", () => {
    const editor = makeEditor();
    importMd(editor, ":::callout Titre\nPara un.\n\n- item 1\n- item 2\n:::");
    const out = editor.read(() => convertToMarkdown());
    expect(out).toContain(":::callout Titre");
    expect(out).toContain("Para un.");
    expect(out).toContain("- item 1");
    expect(out).toContain("- item 2");
  });
});

describe("menu slash — chaque option insère le bon nœud", () => {
  const expected = [
    { id: "dsfr-alert", check: $isAlertNode },
    { id: "dsfr-callout", check: $isCalloutNode },
    { id: "dsfr-highlight", check: $isHighlightNode },
    { id: "dsfr-quote", check: $isQuoteNode },
    { id: "dsfr-accordion", check: $isAccordionNode },
  ] as const;

  for (const { id, check } of expected) {
    it(`${id} insère le bon type de conteneur`, () => {
      const option = SLASH_OPTIONS.find((o) => o.id === id)!;
      const keyword = option.keywords[0];
      const editor = makeEditor();
      editor.update(() => {
        const p = $createParagraphNode();
        const t = $createTextNode(`/${keyword}`);
        p.append(t);
        $getRoot().append(p);
        t.select(keyword.length + 1, keyword.length + 1);
      });
      editor.update(() => {
        $applySlashOption(option, keyword);
      });
      editor.read(() => {
        const node = $getRoot().getChildren().find(check);
        expect(node, `nœud ${id} attendu`).toBeDefined();
        expect($getRoot().getTextContent()).not.toContain(`/${keyword}`);
      });
    });
  }
});

describe("non-régression visuelle (overrides CSS éditeur)", () => {
  const editorCss = readFileSync(`${process.cwd()}/src/style.css`, "utf8");

  it("la citation n'affiche qu'un seul picto quote dans l'éditeur", () => {
    expect(editorCss).toContain(":is(#editor, .lexical-root) .fr-quote::after");
    expect(editorCss).toMatch(/:is\(#editor, \.lexical-root\) \.fr-quote::after\s*\{[^}]*display:\s*none/);
  });

  it("l'accordéon a un rendu de bouton avec chevron dans l'éditeur", () => {
    expect(editorCss).toContain(":is(#editor, .lexical-root) section.fr-accordion > p:first-child");
    expect(editorCss).toContain("arrow-down-s-line.svg");
  });
});
