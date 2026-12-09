import { createEditor, $getRoot, $createParagraphNode } from "lexical";
import { registerRichText } from "@lexical/rich-text";
import { ListItemNode, ListNode, registerList } from "@lexical/list";

import { $createAlertNode } from "./nodes/AlertNode";
import { $createFilledContainer } from "./utils/container";
import { convertFromMarkdown, convertToMarkdown } from "./transformers/dsfrTransformers";
import { DSFR_NODES, registerDsfrEditor } from "./extension";
import { SlashCommandMenu } from "./ui/slashCommandMenu";
import "./style.css";

const DEMO_MARKDOWN = `Bienvenue dans la démo Lexical × DSFR. Tapez / pour insérer un composant.

:::warning Attention, mise à jour
Le service sera indisponible **samedi de 2h à 4h** du matin.
:::

:::callout À retenir
Pensez à sauvegarder vos brouillons avant samedi.
:::

:::highlight
Nouveau : la prise de rendez-vous en ligne est ouverte à tous.
:::

:::quote /img/logo-rdv-sp.svg
« Le service public de la prise de rendez-vous. »
:::

??? Questions fréquentes
**Comment annuler un rendez-vous ?** Depuis votre espace usager.
???

Un paragraphe après les composants.`;

const editor = createEditor({
  namespace: "lexical-dsfr-poc",
  nodes: [...DSFR_NODES, ListNode, ListItemNode],
  onError: (error) => console.error(error),
});

const editorEl = document.getElementById("editor")!;
editor.setRootElement(editorEl);

registerRichText(editor);
registerList(editor);
// Phase register de DSFR_EXTENSION, appelée à la main ici (éditeur vanilla)
const removeDsfr = registerDsfrEditor(editor);
const slashMenu = new SlashCommandMenu(editor);
window.addEventListener("beforeunload", () => {
  removeDsfr();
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
    $getRoot().append($createFilledContainer($createAlertNode("info"), "Titre de l'alerte"));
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
