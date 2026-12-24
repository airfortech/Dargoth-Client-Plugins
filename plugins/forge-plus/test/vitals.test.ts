import { describe, expect, it } from "vitest";
import { footerTextCss } from "../src/footerText";
import { rowHeight, vitalsCss, vitalsOrder, vitalsPerRow } from "../src/vitals";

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

const LOOK = { nameSize: 12.5, valueSize: 14, lineHeight: 1.1, rowGap: 3, columnGap: 14 };

describe("vitalsCss", () => {
  const rules = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors = (css: string) => [...rules(css).matchAll(/([^{}@]+)\{/g)].flatMap((m) => m[1].replace(/\([^)]*\)/g, "()").split(",").map((x) => x.trim())).filter((x) => x && !/^(keyframes |media |\d+%$)/.test(x));

  it("tylko w Forge, bez !important", () => {
    const css = vitalsCss({ ...LOOK, perRow: 4 });
    expect(css).not.toContain("!important");
    const list = selectors(css);
    expect(list.length).toBeGreaterThan(5);
    for (const selector of list) expect(selector, selector).toMatch(/^body\.theme-forged #footer-layout /);
  });

  it("blok klienta chowa się tylko, gdy własny element stoi tuż przed nim", () => {
    const css = rules(vitalsCss(LOOK));
    expect(css).toMatch(/\.fp-vitals \+ :is\(\.footer-vitals, #char-state-vitals\)\s*\{\s*display:\s*none/);
  });

  it("siatka o N kolumnach, a bez perRow układ zawijany", () => {
    expect(vitalsCss({ ...LOOK, perRow: 4 })).toContain("repeat(4, minmax(0, 1fr))");
    const flow = vitalsCss(LOOK);
    expect(flow).not.toContain("grid-template-columns");
    expect(flow).toContain("flex-wrap: wrap");
  });

  it("miganie: ostrzeżenie świeci, niebezpieczny i skrajny oddychają z różną szybkością", () => {
    const css = vitalsCss(LOOK);
    expect(css).toContain(".fp-vital--danger::before { animation: fpBreath 1.8s");
    expect(css).toContain(".fp-vital--alert::before { animation: fpBreath 1.15s");
    expect(css).not.toMatch(/fp-vital--warning::before \{ animation/);
    expect(css).toContain("@keyframes fpBreath");
    expect(css).toContain("prefers-reduced-motion");
  });

  it("rozmiary i odstępy z ustawień trafiają do CSS", () => {
    const css = vitalsCss({ perRow: 4, valueSize: 17, nameSize: 11, lineHeight: 1.3, rowGap: 6, columnGap: 22 });
    expect(css).toContain("gap: 6px 22px;");
    expect(css).toContain("font-size: 17px;");
    expect(css).toContain("font-size: 11px;");
    expect(css).toContain("line-height: 1.3;");
  });
});


describe("footerTextCss (chipy, wspólny wygląd ze stanem)", () => {
  const look = { nameSize: 11, valueSize: 17, lineHeight: 1.3, rowGap: 6, columnGap: 22 };
  const rules = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

  it("bierze rozmiary i odstępy z tych samych ustawień co stan postaci", () => {
    const chips = footerTextCss(look);
    const vitals = vitalsCss({ ...look, perRow: 4 });
    expect(chips).toContain("gap: 6px 22px");
    expect(vitals).toContain("gap: 6px 22px");
    expect(chips).toContain("font-size: 11px");
    expect(vitals).toContain("font-size: 11px");
    expect(chips).toContain("font-size: 17px");
    expect(vitals).toContain("font-size: 17px");
    expect(chips).toContain("line-height: 1.3");
  });

  it("etykieta chipa ma tę samą czcionkę co nazwa statystyki", () => {
    const family = (css: string) => /font-family:\s*("JetBrains Mono"[^;]*);/.exec(css)?.[1];
    expect(family(footerTextCss(look))).toBe(family(vitalsCss({ ...look })));
    expect(family(footerTextCss(look))).toBeDefined();
  });

  it("zdejmuje przezroczystą ramkę chipa (dokładała 2 px do wiersza)", () => {
    expect(rules(footerTextCss(look))).toMatch(/\.chip \{ border-width: 0;/);
  });

  it("tylko Forge, bez !important", () => {
    const css = footerTextCss(look);
    expect(css).not.toContain("!important");
    const selectors = [...rules(css).matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
    expect(selectors.length).toBeGreaterThan(3);
    for (const selector of selectors) expect(selector.startsWith("body.theme-forged #footer-layout")).toBe(true);
  });
});

describe("stała wysokość wiersza (równe odstępy)", () => {
  it("to pełne piksele z większej czcionki i wysokości linii", () => {
    expect(rowHeight({ nameSize: 12.5, valueSize: 14, lineHeight: 1.1 })).toBe(16);
    expect(rowHeight({ nameSize: 20, valueSize: 14, lineHeight: 1.5 })).toBe(30);
    expect(Number.isInteger(rowHeight({ nameSize: 13.3, valueSize: 13.7, lineHeight: 1.07 }))).toBe(true);
  });

  it("stan i chipy dostają tę samą wysokość wiersza", () => {
    const look = { nameSize: 12.5, valueSize: 14, lineHeight: 1.1, rowGap: 3, columnGap: 14 };
    expect(vitalsCss(look)).toContain("height: 16px;");
    expect(footerTextCss(look)).toMatch(/\.chip \{[^}]*height: 16px;/);
  });
});

describe("wiersze chipów", () => {
  it("komórka siatki (nie tylko chip) ma stałą wysokość wiersza, więc wyższa zawartość nie rozpycha wiersza", () => {
    const css = footerTextCss({ ...LOOK }).replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/\.footer-chip-grid\.footer-chips--text > \.status-slot \{ height: 16px;[^}]*overflow: visible;/);
  });
});

describe("wyśrodkowanie w pionie", () => {
  it("komórki ze stanem i z chipami są centrowane w pasmie stopki", () => {
    const css = vitalsCss({ ...LOOK });
    expect(css).toContain(".footer-cell:has(> .fp-vitals)");
    expect(css).toContain(".footer-cell:has(> .footer-chip-grid)");
    expect(css).toMatch(/align-self:\s*center/);
    expect(css).not.toMatch(/\.fp-vitals \{[^}]*padding/);
  });
});
