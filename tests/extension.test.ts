import { describe, expect, it } from "vitest";
import { $getRoot, createEditor } from "lexical";
import { registerRichText } from "@lexical/rich-text";

import { DSFR_EXTENSION, DSFR_NODES, registerDsfrEditor } from "../src/extension";
import { $createAlertNode, AlertNode } from "../src/nodes/AlertNode";
import {
  AccordionNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
} from "../src/nodes/DsfrContainerNode";

describe("DSFR_EXTENSION (extension Lexical officielle)", () => {
  it("a un nom scopé et porte les 5 nœuds DSFR", () => {
    expect(DSFR_EXTENSION.name).toBe("lexical-dsfr");
    expect(DSFR_NODES).toEqual([
      AlertNode,
      CalloutNode,
      HighlightNode,
      QuoteNode,
      AccordionNode,
    ]);
    expect(DSFR_EXTENSION.nodes).toEqual(DSFR_NODES);
    expect(typeof DSFR_EXTENSION.register).toBe("function");
  });

  it("registerDsfrEditor branche l'overlay + la navigation sur un éditeur vanilla, et nettoie", () => {
    const editor = createEditor({
      namespace: "test",
      nodes: DSFR_NODES,
      onError: (e) => {
        throw e;
      },
    });
    registerRichText(editor);
    editor.setRootElement(document.createElement("div"));

    const cleanup = registerDsfrEditor(editor);
    // L'overlay a ajouté sa barre au document
    expect(document.querySelector(".dsfr-block-tools")).not.toBeNull();

    editor.update(
      () => {
        $getRoot().append($createAlertNode("info"));
      },
      { discrete: true },
    );

    cleanup();
    expect(document.querySelector(".dsfr-block-tools")).toBeNull();
  });
});
