import { describe, expect, it } from "vitest";
import { vitalsCss, vitalsOrder, vitalsPerRow } from "../src/vitals";

describe("vitalsPerRow", () => {
  it("układ Arkadia: domyślnie 4, albo wartość z suwaka", () => {
    expect(vitalsPerRow({ footerLayout: "arkadia" })).toBe(4);
    expect(vitalsPerRow({ footerLayout: "arkadia", footerLayoutTweaks: { arkadia: { vitalsPerRow: 6 } } })).toBe(6);
  });

  it("wartość z suwaka mieści się w 1-11", () => {
    expect(vitalsPerRow({ footerLayout: "arkadia", footerLayoutTweaks: { arkadia: { vitalsPerRow: 99 } } })).toBe(11);
    expect(vitalsPerRow({ footerLayout: "arkadia", footerLayoutTweaks: { arkadia: { vitalsPerRow: 0 } } })).toBe(4);
  });

  it("układ własny: perRow z bloku statystyk, nawet zagnieżdżony", () => {
    const layout = {
      bands: [{ children: [{ type: "row", children: [{ type: "block", block: "vitals", perRow: 3 }] }] }],
    };
    expect(vitalsPerRow({ footerLayout: "custom", footerCustomLayout: layout })).toBe(3);
  });

  it("układ własny bez perRow albo inne układy: bez zmian", () => {
    const layout = { bands: [{ children: [{ type: "block", block: "vitals" }] }] };
    expect(vitalsPerRow({ footerLayout: "custom", footerCustomLayout: layout })).toBeUndefined();
    expect(vitalsPerRow({ footerLayout: "custom" })).toBeUndefined();
    expect(vitalsPerRow({ footerLayout: "forge" })).toBeUndefined();
    expect(vitalsPerRow({ footerLayout: "stock" })).toBeUndefined();
    expect(vitalsPerRow({})).toBeUndefined();
    expect(vitalsPerRow(null)).toBeUndefined();
  });
});

describe("vitalsOrder", () => {
  it("bierze kolejność z ustawień, bez nieznanych identyfikatorów", () => {
    expect(vitalsOrder({ barOrder: ["hp", "xxx", "mana", 5] })).toEqual(["hp", "mana"]);
  });
  it("brak ustawienia albo pusta lista: bez zmian", () => {
    expect(vitalsOrder({})).toBeUndefined();
    expect(vitalsOrder({ barOrder: [] })).toBeUndefined();
    expect(vitalsOrder({ barOrder: "hp" })).toBeUndefined();
  });
});

describe("vitalsCss", () => {
  it("siatka o N kolumnach, tylko w Kuźni, bez !important", () => {
    const css = vitalsCss({ perRow: 4 });
    expect(css).toContain("repeat(4, minmax(0, 1fr))");
    expect(css).not.toContain("!important");
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...rules.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
    expect(selectors.length).toBeGreaterThan(5);
    for (const selector of selectors) expect(selector.startsWith("body.theme-forged #footer-layout")).toBe(true);
  });

  it("bez perRow nie dokłada siatki, ale zwarty wygląd zostaje", () => {
    const css = vitalsCss({});
    expect(css).not.toContain("grid-template-columns");
    expect(css).toContain("height: auto");
  });

  it("zostawia klasy poziomu, więc tło miga jak dotąd, i nie wyłącza animacji", () => {
    const css = vitalsCss({});
    for (const level of ["lvl-warn", "lvl-danger", "highlight"]) expect(css).toContain(`.gem.${level} .stone::before`);
    expect(css).not.toContain("animation");
  });

  it("skraca nazwy po kolorze kamienia", () => {
    const css = vitalsCss({});
    expect(css).toContain('.gem[style*="var(--blood)"] .name::after { content: "HP"');
    expect(css).toContain('.gem[style*="var(--moss)"] .name::after { content: "FOR"');
  });

  it("rozmiary i odstępy z ustawień trafiają do CSS", () => {
    const css = vitalsCss({ perRow: 4, valueSize: 17, nameSize: 11, lineHeight: 1.3, rowGap: 6, columnGap: 22 });
    expect(css).toContain("gap: 6px 22px;");
    expect(css).toContain("font-size: 17px;");
    expect(css).toContain("font-size: 11px; }");
    expect(css).toContain("line-height: 1.3;");
  });

  it("kolejność z ustawień: order po kolei", () => {
    const css = vitalsCss({ order: ["mana", "hp"] });
    expect(css).toContain('.gem[style*="var(--mana)"] { order: 0; }');
    expect(css).toContain('.gem[style*="var(--blood)"] { order: 1; }');
  });
});

import { FOOTER_TEXT_CSS, footerTextCss } from "../src/footerText";

describe("footerTextCss", () => {
  it("bierze rozmiary z ustawień", () => {
    const css = footerTextCss({ labelSize: 16, valueSize: 15, lineHeight: 1.2, rowGap: 2 });
    expect(css).toContain("font-size: 16px");
    expect(css).toContain("font-size: 15px");
    expect(css).toContain("gap: 2px 12px");
  });
});

describe("FOOTER_TEXT_CSS", () => {
  it("tylko Kuźnia, bez !important", () => {
    expect(FOOTER_TEXT_CSS).not.toContain("!important");
    const rules = FOOTER_TEXT_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...rules.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
    expect(selectors.length).toBeGreaterThan(2);
    for (const selector of selectors) expect(selector.startsWith("body.theme-forged #footer-layout")).toBe(true);
  });
});
