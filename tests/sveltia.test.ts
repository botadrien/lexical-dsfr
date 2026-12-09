import { describe, expect, it, vi } from "vitest";
import { createEditor } from "lexical";

import { AlertNode } from "../src/nodes/AlertNode";
import { AccordionNode, CalloutNode, HighlightNode, QuoteNode } from "../src/nodes/DsfrContainerNode";
import { registerLexicalDsfr, type LexicalNodeRegistration } from "../src/sveltia";

function createMockCMS() {
  const registrations: LexicalNodeRegistration[] = [];
  return {
    registrations,
    registerLexicalNode(def: LexicalNodeRegistration) {
      registrations.push(def);
    },
  };
}

describe("registerLexicalDsfr", () => {
  it("enregistre les 5 conteneurs DSFR", () => {
    const cms = createMockCMS();
    registerLexicalDsfr(cms);

    expect(cms.registrations.map((r) => r.id)).toEqual([
      "dsfr-alert",
      "dsfr-callout",
      "dsfr-highlight",
      "dsfr-quote",
      "dsfr-accordion",
    ]);

    const byId = Object.fromEntries(cms.registrations.map((r) => [r.id, r]));
    expect(byId["dsfr-alert"].node).toBe(AlertNode);
    expect(byId["dsfr-callout"].node).toBe(CalloutNode);
    expect(byId["dsfr-highlight"].node).toBe(HighlightNode);
    expect(byId["dsfr-quote"].node).toBe(QuoteNode);
    expect(byId["dsfr-accordion"].node).toBe(AccordionNode);

    for (const reg of cms.registrations) {
      expect(reg.transformer).toBeDefined();
      expect(reg.createMarkdown?.()).toBeTruthy();
      expect(reg.pattern).toBeInstanceOf(RegExp);
      expect(typeof reg.toPreview).toBe("function");
      expect(typeof reg.register).toBe("function");
    }
  });

  it("fournit un createNode qui crée un conteneur pré-rempli (titre en gras)", () => {
    const cms = createMockCMS();
    registerLexicalDsfr(cms);

    const editor = createEditor({
      namespace: "test",
      nodes: cms.registrations.map((r) => r.node as never),
      onError: (e) => {
        throw e;
      },
    });

    for (const reg of cms.registrations) {
      editor.update(
        () => {
          const node = reg.createNode!();
          const first = (node as InstanceType<typeof AlertNode>).getFirstChild();
          expect(first?.getTextContent()).toBeTruthy();
          // Le titre est entièrement en gras (convention ré-exportée en markdown)
          const texts = (first as never as { getAllTextNodes(): { hasFormat(f: string): boolean }[] }).getAllTextNodes();
          expect(texts.length).toBeGreaterThan(0);
          expect(texts.every((t) => t.hasFormat("bold"))).toBe(true);
        },
        { discrete: true },
      );
    }
  });

  it("le pattern + toPreview couvrent le markdown de chaque composant", () => {
    const cms = createMockCMS();
    registerLexicalDsfr(cms);
    const byId = Object.fromEntries(cms.registrations.map((r) => [r.id, r]));

    const alertMd = ":::warning Attention\n\nContenu **en gras**\n:::";
    const alertMatch = [...alertMd.matchAll(byId["dsfr-alert"].pattern!)][0];
    expect(alertMatch?.groups?.severity).toBe("warning");
    expect(alertMatch?.groups?.title).toBe("Attention");
    const alertPreview = byId["dsfr-alert"].toPreview!(alertMatch!.groups!);
    expect(alertPreview).toContain("fr-alert--warning");
    expect(alertPreview).toContain("Attention");
    expect(alertPreview).toContain("<strong>");

    const quoteMd = ":::quote /img/logo.svg\n\n« Une citation »\n:::";
    const quoteMatch = [...quoteMd.matchAll(byId["dsfr-quote"].pattern!)][0];
    const quotePreview = byId["dsfr-quote"].toPreview!(quoteMatch!.groups!);
    expect(quotePreview).toContain("fr-quote");
    expect(quotePreview).toContain('/img/logo.svg');

    const accordeonMd = "??? Questions fréquentes\n\nRéponse\n???";
    const accordeonMatch = [...accordeonMd.matchAll(byId["dsfr-accordion"].pattern!)][0];
    expect(accordeonMatch?.groups?.title).toBe("Questions fréquentes");
    expect(byId["dsfr-accordion"].toPreview!(accordeonMatch!.groups!)).toContain("fr-accordion");
  });

  it("le hook register branche l'overlay et la navigation, et le nettoyage les démonte", () => {
    const cms = createMockCMS();
    registerLexicalDsfr(cms);

    const editor = createEditor({
      namespace: "test",
      nodes: cms.registrations.map((r) => r.node as never),
      onError: (e) => {
        throw e;
      },
    });

    const cleanup = cms.registrations[0].register!(editor);
    expect(typeof cleanup).toBe("function");
    // L'overlay a ajouté sa barre au document
    expect(document.querySelector(".dsfr-block-tools")).not.toBeNull();

    cleanup!();
    expect(document.querySelector(".dsfr-block-tools")).toBeNull();
  });

  it("registerLexicalNode côté CMS peut être mocké simplement (contrat minimal)", () => {
    const spy = vi.fn();
    registerLexicalDsfr({ registerLexicalNode: spy });
    expect(spy).toHaveBeenCalledTimes(5);
  });
});
