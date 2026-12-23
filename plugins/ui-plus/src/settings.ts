/**
 * Ustawienia pluginu: wartości domyślne, opis pól do okna ustawień i
 * `sanitize`, które pilnuje typów wszystkiego z pamięci przeglądarki i formularza.
 * Okno rysuje formularz ze SCHEMA.
 */

/** Okna, które mają separator przewijania (każde ustawiane osobno). */
export type WindowKey = "main" | "combat" | "chat" | "other";

export const WINDOW_KEYS: WindowKey[] = ["main", "combat", "chat", "other"];

/** bez zmian | linię można przeciągnąć na sam dół (panel się chowa) | separator wyłączony */
export type Mode = "default" | "toBottom" | "off";

export const MODES: Mode[] = ["default", "toBottom", "off"];

export type Settings = Record<WindowKey, Mode>;

/** Które okna mają teraz schowany panel (przeciągnięty na dół). Stan, nie ustawienie. */
export type Collapsed = Record<WindowKey, boolean>;

/** Wartości domyślne (gdy gracz niczego nie ustawił i po „Przywróć domyślne”). */
export const DEFAULTS: Settings = { main: "toBottom", combat: "toBottom", chat: "toBottom", other: "toBottom" };
export const NOT_COLLAPSED: Collapsed = { main: false, combat: false, chat: false, other: false };

export interface Field {
  key: WindowKey;
  label: string;
  hint?: string;
  options: { value: Mode; label: string }[];
}

export interface Section {
  title: string;
  description: string;
  fields: Field[];
}

const OPTIONS: Field["options"] = [
  { value: "default", label: "Bez zmian" },
  { value: "toBottom", label: "Można przesunąć linię na sam dół" },
  { value: "off", label: "Wyłączony (zwykłe przewijanie)" },
];

export const SCHEMA: Section[] = [
  {
    title: "Separator przewijania",
    description:
      "Pozioma linia, która pojawia się po przewinięciu w górę: pod nią widać na żywo najnowszy tekst, nad nią przewinięty. „Można przesunąć na sam dół”: przeciągnij linię na dolną krawędź okna, a panel się schowa i będzie widać cały tekst (zostaje cienka kreska, którą przeciągniesz w górę, żeby go przywrócić). „Wyłączony”: bez linii i panelu.",
    fields: [
      { key: "main", label: "Główne okno gry", options: OPTIONS },
      { key: "combat", label: "Okno walki", options: OPTIONS },
      { key: "chat", label: "Okno czatu", options: OPTIONS },
      { key: "other", label: "Pozostałe okna z separatorem", hint: "Np. okna dodawane przez inne pluginy.", options: OPTIONS },
    ],
  },
];

const isMode = (value: unknown): value is Mode => typeof value === "string" && (MODES as string[]).includes(value);

/**
 * Ustawienia z surowej wartości (pamięć, formularz): nieznane klucze odpadają,
 * zły typ ignorowany. Rozumie też format z wersji 0.1.0 (opcje tylko dla głównego okna).
 */
export function sanitize(raw: unknown): Settings {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Settings = { ...DEFAULTS };
  for (const key of WINDOW_KEYS) if (isMode(input[key])) out[key] = input[key] as Mode;
  if (!isMode(input.main)) {
    if (input.hideSplitLine === true) out.main = "off";
    else if (input.splitLineToBottom === true) out.main = "toBottom";
  }
  return out;
}

/** Stan schowania z pamięci; schowany może być tylko separator w trybie „na sam dół”. */
export function sanitizeCollapsed(raw: unknown, settings: Settings): Collapsed {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Collapsed = { ...NOT_COLLAPSED };
  for (const key of WINDOW_KEYS) out[key] = settings[key] === "toBottom" && input[key] === true;
  return out;
}

/** Zawijanie przycisków okna pod ⋯: wcale | tylko w wąskim oknie | zawsze. */
export type FoldMode = "off" | "narrow" | "always";

export const FOLD_MODES: { value: FoldMode; label: string }[] = [
  { value: "off", label: "Bez zawijania" },
  { value: "narrow", label: "Tylko w wąskim oknie" },
  { value: "always", label: "Zawsze" },
];

export const DEFAULT_FOLD: FoldMode = "always";
/** Zawinięty toolbar zostawia obok ⋯ przycisk zamknięcia. */
export const DEFAULT_KEEP_CLOSE = true;
/** Przycisk zwijania dużych okien jest włączony. */
export const DEFAULT_COLLAPSE = true;

/** Tryb z pamięci; `true` z wersji 0.4.0 (opcja włącz/wyłącz) znaczy „zawsze”, `false` „bez zawijania”. */
export function sanitizeFold(raw: unknown): FoldMode {
  if (raw === true) return "always";
  if (raw === false) return "off";
  return FOLD_MODES.some((m) => m.value === raw) ? (raw as FoldMode) : DEFAULT_FOLD;
}
