import { createEditor, $getRoot, $createParagraphNode, $createTextNode } from "lexical";
import { registerRichText } from "@lexical/rich-text";
import { ListItemNode, ListNode, registerList } from "@lexical/list";

import { AlertNode, $createAlertNode } from "./nodes/AlertNode";
import {
  AccordionNode,
  CalloutNode,
  HighlightNode,
  QuoteNode,
} from "./nodes/DsfrContainerNode";
import { convertFromMarkdown, convertToMarkdown } from "./transformers/dsfrTransformers";
import { BlockToolsOverlay } from "./ui/blockToolsOverlay";
import { SlashCommandMenu } from "./ui/slashCommandMenu";
import { registerContainerNavigation } from "./ui/containerNavigation";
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
  nodes: [AlertNode, CalloutNode, HighlightNode, QuoteNode, AccordionNode, ListNode, ListItemNode],
  onError: (error) => console.error(error),
});

const editorEl = document.getElementById("editor")!;
editor.setRootElement(editorEl);

registerRichText(editor);
registerList(editor);
const removeContainerNav = registerContainerNavigation(editor);
const overlay = new BlockToolsOverlay(editor);
const slashMenu = new SlashCommandMenu(editor);
window.addEventListener("beforeunload", () => {
  removeContainerNav();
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
