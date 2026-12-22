/**
 * Kolory przycisków. Kolor to:
 * - "" — domyślny (z ustawień panelu albo z motywu),
 * - "#rrggbb" — stały kolor (paleta albo próbnik),
 * - "theme:<nazwa>" — kolor z motywu klienta (zmienna CSS), więc zmienia się razem z motywem.
 */

export interface ThemeToken {
  id: string;
  label: string;
  cssVar: string;
}

/** Kolory, które ma każdy motyw klienta (palette.css). */
const COMMON: ThemeToken[] = [
  { id: "accent", label: "Akcent motywu", cssVar: "--theme-accent" },
  { id: "success", label: "Sukces (motyw)", cssVar: "--theme-success" },
  { id: "warning", label: "Ostrzeżenie (motyw)", cssVar: "--theme-warning" },
  { id: "danger", label: "Zagrożenie (motyw)", cssVar: "--theme-danger" },
];

/** Paleta materiałów motywu Kuźnia; pokazujemy tylko te, które aktualny motyw definiuje. */
const MATERIALS: ThemeToken[] = [
  { id: "blood", label: "Krew", cssVar: "--blood" },
  { id: "rust", label: "Rdza", cssVar: "--rust" },
  { id: "panic", label: "Żar", cssVar: "--panic" },
  { id: "amber", label: "Bursztyn", cssVar: "--amber" },
  { id: "gold", label: "Złoto", cssVar: "--gold" },
  { id: "moss", label: "Mech", cssVar: "--moss" },
  { id: "steel", label: "Stal", cssVar: "--steel" },
  { id: "slate", label: "Łupek", cssVar: "--slate" },
  { id: "mana", label: "Mana", cssVar: "--mana" },
  { id: "wine", label: "Wino", cssVar: "--wine" },
  { id: "ash", label: "Popiół", cssVar: "--ash" },
  { id: "iron-hi", label: "Żelazo", cssVar: "--iron-hi" },
];

export const THEME_TOKENS: ThemeToken[] = [...COMMON, ...MATERIALS];

/** Stała paleta (gdy motyw nie ma własnej albo dla wyraźnych kolorów jak w Mudlecie). */
export const PALETTE: { hex: string; label: string }[] = [
  { hex: "#2e7d32", label: "Zielony" },
  { hex: "#a32222", label: "Czerwony" },
  { hex: "#1f3fbf", label: "Niebieski" },
  { hex: "#1f7f86", label: "Morski" },
  { hex: "#6a2c91", label: "Fioletowy" },
  { hex: "#a7579c", label: "Różowy" },
  { hex: "#c0601a", label: "Pomarańczowy" },
  { hex: "#b8a520", label: "Żółty" },
  { hex: "#8a7350", label: "Brązowy" },
  { hex: "#6b6b6b", label: "Szary" },
  { hex: "#b0b0b0", label: "Srebrny" },
  { hex: "#22337a", label: "Granatowy" },
];

const HEX = /^#[0-9a-f]{6}$/i;

export function sanitizeColor(v: unknown): string {
  if (typeof v !== "string") return "";
  if (HEX.test(v)) return v.toLowerCase();
  if (v.startsWith("theme:") && THEME_TOKENS.some((t) => `theme:${t.id}` === v)) return v;
  return "";
}

/** Kolor jako wartość CSS albo null dla domyślnego. */
export function colorCss(color: string): string | null {
  if (!color) return null;
  if (color.startsWith("theme:")) {
    const t = THEME_TOKENS.find((x) => `theme:${x.id}` === color);
    // Zapas: motyw bez tego koloru (np. paleta Kuźni w innym motywie) dostaje akcent motywu.
    return t ? (t.cssVar === "--theme-accent" ? `var(${t.cssVar})` : `var(${t.cssVar}, var(--theme-accent))`) : null;
  }
  return color;
}

/** Odczyt zmiennej CSS motywu (np. z getComputedStyle(document.body)). */
export type VarReader = (cssVar: string) => string;

/** Kolor w hex (do wyboru koloru tekstu); null, gdy nie da się go ustalić. */
export function resolveHex(color: string, readVar: VarReader): string | null {
  if (HEX.test(color)) return color.toLowerCase();
  if (color.startsWith("theme:")) {
    const t = THEME_TOKENS.find((x) => `theme:${x.id}` === color);
    const v = t ? (readVar(t.cssVar).trim() || readVar("--theme-accent").trim()) : "";
    if (HEX.test(v)) return v.toLowerCase();
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v);
    if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
  }
  return null;
}

const LIGHT = "#f4efe6";
const DARK = "#141210";

/** Luminancja względna (WCAG). */
function luminance(hex: string): number {
  const ch = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(1) + 0.7152 * ch(3) + 0.0722 * ch(5);
}

/** Jasny albo ciemny tekst: ten, który ma większy kontrast z tłem (WCAG). */
export function textFor(hex: string): string {
  const l = luminance(hex);
  const withLight = (luminance(LIGHT) + 0.05) / (l + 0.05);
  const withDark = (l + 0.05) / (luminance(DARK) + 0.05);
  return withDark > withLight ? DARK : LIGHT;
}

/** Tokeny motywu, które aktualny motyw definiuje. */
export function availableTokens(readVar: VarReader): ThemeToken[] {
  return THEME_TOKENS.filter((t) => readVar(t.cssVar).trim() !== "");
}

/**
 * Zmienne CSS przycisku: tło i tekst. Pierwszy niepusty kolor z listy
 * (kolor przycisku, potem domyślny z ustawień); bez koloru zostaje styl z motywu.
 */
export function buttonVars(colors: string[], readVar: VarReader): Record<string, string> {
  const color = colors.find((c) => c) ?? "";
  const css = colorCss(color);
  if (!css) return {};
  const hex = resolveHex(color, readVar);
  return { "--pp-bg": css, "--pp-fg": hex ? textFor(hex) : "var(--popup-text)" };
}
