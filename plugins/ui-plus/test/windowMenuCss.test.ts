import { describe, expect, it } from "vitest";
import { windowMenuCss } from "../src/windowMenuCss";

const rulesOf = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "").match(/[^{}]+\{[^}]*\}/g)!.map((r) => r.trim());

describe.each(["always", "narrow"] as const)("windowMenuCss(%s)", (mode) => {
  const css = windowMenuCss(mode);
  const rules = rulesOf(css);

  it("poza jedną regułą Kuźni nie zależy od motywu", () => {
    const themed = rules.filter((r) => r.includes("theme-"));
    expect(themed).toHaveLength(1);
    expect(themed[0]).toContain("body.theme-forged");
  });

  it("nie używa !important ani zmiennych jednego motywu poza regułą Kuźni", () => {
    expect(css).not.toContain("!important");
    for (const r of rules.filter((x) => !x.includes("theme-"))) expect(r).not.toMatch(/--(iron|bronze)/);
  });

  it("wygrywa specyficznością z regułą Forge+ dla wąskiego nagłówka (5 klas) bez !important", () => {
    const hide = rules.find((r) => /\.managed-panel__window-buttons\s*\{\s*display:\s*none/.test(r))!;
    expect(hide).toContain(":not(#ui-plus)");
  });

  it("chowa przyciski okna, dopóki ⋯ nie jest rozwinięte", () => {
    expect(rules.some((r) => /\.managed-panel__window-buttons\s*\{\s*display:\s*none/.test(r))).toBe(true);
    expect(rules.some((r) => r.includes('aria-expanded="true"') && /display:\s*flex/.test(r))).toBe(true);
  });
});

describe("tryb zawijania", () => {
  const stacked = ".managed-panel__header--stacked";
  const hides = (css: string) => rulesOf(css).find((r) => /\.managed-panel__window-buttons\s*\{\s*display:\s*none/.test(r))!;

  it("„zawsze” zawija każdy nagłówek z ⋯", () => {
    expect(hides(windowMenuCss("always"))).not.toContain(stacked);
  });

  it("„tylko w wąskim oknie” zawija tylko nagłówki ułożone przez klienta w dwóch rzędach", () => {
    const css = windowMenuCss("narrow");
    expect(hides(css)).toContain(stacked);
    for (const r of rulesOf(css).filter((x) => x.includes("aria-expanded") || x.includes("window-buttons"))) expect(r).toContain(stacked);
    // ⋯ jest poza wąskim oknem niewidoczny
    expect(rulesOf(css).find((r) => /^\.ui-more, \.ui-close\s*\{/.test(r))).toMatch(/display:\s*none/);
  });
});

describe("wariant „⋯ i ×”", () => {
  const own = (css: string) => rulesOf(css).filter((r) => r.includes(".ui-close"));

  it("bez niego × jest niewidoczny, a prawdziwy zostaje w pasku", () => {
    const css = windowMenuCss("always");
    expect(own(css)).toHaveLength(1);
    expect(own(css)[0]).toMatch(/display:\s*none/);
    expect(css).not.toContain(".panel-button--close");
  });

  it("pokazuje × i chowa drugi w pasku", () => {
    const css = windowMenuCss("always", true);
    expect(own(css).some((r) => /display:\s*inline-block/.test(r))).toBe(true);
    expect(rulesOf(css).some((r) => r.includes("> .panel-button--close") && /display:\s*none/.test(r))).toBe(true);
    expect(css).not.toContain("!important");
  });

  it("w trybie wąskiego okna × pojawia się tylko w wąskim nagłówku", () => {
    for (const r of own(windowMenuCss("narrow", true)).filter((x) => !x.startsWith(".ui-more"))) {
      expect(r).toContain(".managed-panel__header--stacked");
    }
  });
});
