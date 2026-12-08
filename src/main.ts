import { createEditor, $getRoot, $createParagraphNode, $createTextNode } from "lexical";
import { registerRichText } from "@lexical/rich-text";

import { AlertNode, $createAlertNode } from "./nodes/AlertNode";
import { convertFromMarkdown, convertToMarkdown } from "./transformers/alertTransformer";
import { AlertSeverityOverlay } from "./ui/alertSeverityOverlay";
import { SlashCommandMenu } from "./ui/slashCommandMenu";
import "./style.css";

const DEMO_MARKDOWN = `Un paragraphe de texte avant l'alerte.

:::warning Attention, mise à jour
Le service sera indisponible **samedi de 2h à 4h** du matin.

- vérifiez vos sauvegardes ;
- prévenez vos utilisateurs.
:::

:::success Félicitations
Votre demande a bien été enregistrée.
:::

Un paragraphe après les alertes.`;

const editor = createEditor({
  namespace: "lexical-dsfr-poc",
  nodes: [AlertNode],
  onError: (error) => console.error(error),
});

const editorEl = document.getElementById("editor")!;
editor.setRootElement(editorEl);

registerRichText(editor);
const overlay = new AlertSeverityOverlay(editor);
const slashMenu = new SlashCommandMenu(editor);
window.addEventListener("beforeunload", () => {
  overlay.dispose();
  slashMenu.dispose();
});

function refreshMarkdownOutput(): void {
  const out = document.getElementById("markdown-output")!;
  editor.getEditorState().read(() => {
    out.textContent = convertToMarkdown();
  });
}

editor.registerUpdateListener(() => refreshMarkdownOutput());

// --- Boutons de la démo ---

document.getElementById("insert-alert")!.addEventListener("click", () => {
  editor.update(() => {
    const alert = $createAlertNode("info");
    const p = $createParagraphNode();
    const title = $createTextNode("Titre de l'alerte");
    title.setFormat("bold");
    p.append(title);
    alert.append(p, $createParagraphNode());
    $getRoot().append(alert);
  });
});

document.getElementById("show-markdown")!.addEventListener("click", () => {
  refreshMarkdownOutput();
});

document.getElementById("load-markdown")!.addEventListener("click", () => {
  editor.update(() => {
    $getRoot().clear();
    convertFromMarkdown(DEMO_MARKDOWN);
  });
});

document.getElementById("reset")!.addEventListener("click", () => {
  editor.update(() => {
    $getRoot().clear();
    $getRoot().append($createParagraphNode());
  });
});

// --- Contenu initial ---

editor.update(() => {
  $getRoot().clear();
  convertFromMarkdown(DEMO_MARKDOWN);
});
