import { describe, it, expect, beforeEach } from "vitest";
import { createEditor, $getRoot, $createParagraphNode } from "lexical";
import { registerRichText } from "@lexical/rich-text";

import { AlertNode, $createAlertNode, $isAlertNode, SEVERITIES } from "../src/nodes/AlertNode";
import { convertFromMarkdown, convertToMarkdown } from "../src/transformers/alertTransformer";

function makeEditor() {
  const editor = createEditor({
    namespace: "test",
    nodes: [AlertNode],
    onError: (e) => {
      throw e;
    },
  });
  registerRichText(editor);
  // Un root element est nécessaire pour que getElementByKey retourne du DOM
  editor.setRootElement(document.createElement("div"));
  return editor;
}

describe("AlertNode", () => {
  let editor: ReturnType<typeof makeEditor>;

  beforeEach(() => {
    editor = makeEditor();
  });

  it("rend un div fr-alert avec la bonne classe de sévérité", () => {
    editor.update(() => {
      const alert = $createAlertNode("warning");
      alert.append($createParagraphNode());
      $getRoot().append(alert);
    });
    editor.read(() => {
      const alert = $getRoot().getFirstChild();
      if (!$isAlertNode(alert)) throw new Error("pas une alerte");
      const el = editor.getElementByKey(alert.getKey());
      expect(el).not.toBeNull();
      expect(el!.tagName).toBe("DIV");
      expect(el!.className).toContain("fr-alert");
      expect(el!.className).toContain("fr-alert--warning");
      expect(el!.className).toContain("fr-alert--sm");
    });
  });

  it("cycle la sévérité info → success → warning → error → info", () => {
    editor.update(() => {
      const alert = $createAlertNode("info");
      alert.append($createParagraphNode());
      $getRoot().append(alert);
      const expected = ["success", "warning", "error", "info"];
      for (const sev of expected) {
        alert.cycleSeverity();
        expect(alert.getSeverity()).toBe(sev);
      }
      expect(SEVERITIES).toHaveLength(4);
    });
  });

  it("sérialise en JSON avec la sévérité", () => {
    editor.update(() => {
      const alert = $createAlertNode("error");
      alert.append($createParagraphNode());
      $getRoot().append(alert);
    });
    editor.read(() => {
      const alert = $getRoot().getFirstChild();
      if (!$isAlertNode(alert)) throw new Error("pas une alerte");
      const json = alert.exportJSON() as unknown as { type: string; severity?: string };
      expect(json.type).toBe("dsfr-alert");
      expect(json.severity).toBe("error");
    });
  });

  it("round-trip markdown :::severity Titre … :::", () => {
    const md = [
      "Texte avant.",
      "",
      ":::warning Attention, mise à jour",
      "Le service sera indisponible **samedi**.",
      ":::",
      "",
      "Texte après.",
    ].join("\n");

    editor.update(() => {
      $getRoot().clear();
      convertFromMarkdown(md);
    });

    editor.read(() => {
      const children = $getRoot().getChildren();
      const alert = children.find($isAlertNode);
      expect(alert).toBeDefined();
      expect(alert!.getSeverity()).toBe("warning");
      // Titre = 1ʳᵉ ligne en gras
      const first = alert!.getFirstChild();
      expect(first?.getTextContent()).toContain("Attention, mise à jour");
      // Contenu présent
      expect(alert!.getTextContent()).toContain("samedi");
    });

    const out = editor.read(() => convertToMarkdown());
    expect(out).toContain(":::warning Attention, mise à jour");
    expect(out).toContain("samedi");
    expect(out).toContain(":::");
    expect(out).toContain("Texte avant.");
    expect(out).toContain("Texte après.");
  });
});
