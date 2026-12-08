import { describe, it, expect, beforeEach } from "vitest";
import { createEditor, $getRoot, $createParagraphNode, $createTextNode } from "lexical";
import { registerRichText } from "@lexical/rich-text";

import { AlertNode, $isAlertNode } from "../src/nodes/AlertNode";
import {
  $applySlashOption,
  matchSlashQuery,
  SLASH_OPTIONS,
} from "../src/ui/slashCommandMenu";

function makeEditor() {
  const editor = createEditor({
    namespace: "test-slash",
    nodes: [AlertNode],
    onError: (e) => {
      throw e;
    },
  });
  registerRichText(editor);
  editor.setRootElement(document.createElement("div"));
  return editor;
}

describe("matchSlashQuery", () => {
  it("détecte la query après un /", () => {
    expect(matchSlashQuery("/")).toBe("");
    expect(matchSlashQuery("texte /al")).toBe("al");
    expect(matchSlashQuery("/ALERTE")).toBe("alerte");
  });

  it("ne matche pas sans slash", () => {
    expect(matchSlashQuery("")).toBeNull();
    expect(matchSlashQuery("texte sans slash")).toBeNull();
    expect(matchSlashQuery("a /x")).toBe("x");
    // un espace après le slash annule la commande
    expect(matchSlashQuery("texte / dans le milieu")).toBeNull();
  });
});

describe("commande slash → alerte", () => {
  let editor: ReturnType<typeof makeEditor>;

  beforeEach(() => {
    editor = makeEditor();
  });

  it("remplace '/alert' par un AlertNode quand le paragraphe est vide", () => {
    editor.update(() => {
      const p = $createParagraphNode();
      const t = $createTextNode("/alert");
      p.append(t);
      $getRoot().append(p);
      t.select(6, 6); // caret à la fin de "/alert"
    });

    editor.update(() => {
      $applySlashOption(SLASH_OPTIONS[0], "alert");
    });

    editor.read(() => {
      const children = $getRoot().getChildren();
      const alert = children.find($isAlertNode);
      expect(alert).toBeDefined();
      expect(alert!.getSeverity()).toBe("info");
      // le texte "/alert" a été supprimé
      expect($getRoot().getTextContent()).not.toContain("/alert");
      // le titre en gras est présent
      expect(alert!.getFirstChild()?.getTextContent()).toBe("Titre de l'alerte");
    });
  });

  it("insère l'alerte après le bloc courant si du texte précède le slash", () => {
    editor.update(() => {
      const p = $createParagraphNode();
      const t = $createTextNode("Bonjour /alert");
      p.append(t);
      $getRoot().append(p);
      t.select(14, 14); // caret à la fin de "/alert" (14 caractères)
    });

    editor.update(() => {
      $applySlashOption(SLASH_OPTIONS[0], "alert");
    });

    editor.read(() => {
      const children = $getRoot().getChildren();
      // "/alert" est supprimé, l'espace avant le slash est conservé
      expect(children[0].getTextContent()).toBe("Bonjour ");
      const alert = children[1];
      expect($isAlertNode(alert)).toBe(true);
    });
  });
});
