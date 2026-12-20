/**
 * Ustawienia pluginu: wartości domyślne, opis pól do okna ustawień i
 * `sanitize`, które pilnuje typów i granic wszystkiego z pamięci i formularza.
 */

import { POS_DEFAULTS, sanitizePos, type WindowPos } from "./windowPos";

/** Gdzie jest przycisk otwierający atlas. */
export type ButtonPlace = "commandBar" | "footer" | "widget" | "none";

export interface Settings {
  button: ButtonPlace;
  /** Wielkość kropek i napisów miast w % (przy całej mapie w oknie). */
  size: number;
  /** Jak mocno kropki i napisy rosną przy przybliżaniu, w % (0 = wcale, 100 = razem z mapą). */
  growth: number;
  /** Kropka „tu jesteś” na atlasie, liczona z lokacji na mapie klienta. */
  gps: boolean;
  /** Położenie i wielkość okna atlasu. */
  window: WindowPos;
}

export const DEFAULTS: Settings = { button: "commandBar", size: 100, growth: 40, gps: true, window: POS_DEFAULTS };

export const BUTTON_PLACES: { value: ButtonPlace; label: string; hint: string }[] = [
  { value: "commandBar", label: "Obok linii komend", hint: "Przycisk przy polu do wpisywania komend, jak przyciski z Ustawienia → Stopka." },
  { value: "footer", label: "W stopce", hint: "Przycisk na końcu stopki, obok plakietek (kondycja, czas itd.)." },
  {
    value: "widget",
    label: "Na oknie gry (widżet)",
    hint: "Przycisk nad tekstem gry, domyślnie w prawym górnym rogu. Dodaj go raz: Menu → Widżety → Dodaj → Atlas domen; potem możesz go przesunąć.",
  },
  { value: "none", label: "Bez przycisku", hint: "Atlas otwiera komenda /atlas albo klawisz z Klawisze → Pluginy." },
];

export interface NumberField {
  key: "size" | "growth";
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
}

export const NUMBER_FIELDS: NumberField[] = [
  {
    key: "size",
    label: "Wielkość kropek i napisów (%)",
    hint: "Wielkość przy całej mapie widocznej w oknie. 100 to wielkość domyślna.",
    min: 60,
    max: 200,
    step: 10,
  },
  {
    key: "growth",
    label: "Powiększanie przy przybliżaniu (%)",
    hint: "0: kropki i napisy mają zawsze tę samą wielkość. 100: rosną razem z mapą. Przy 40 i największym przybliżeniu są ok. 2 razy większe.",
    min: 0,
    max: 100,
    step: 5,
  },
];

const clampNum = (v: unknown, f: NumberField, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(f.max, Math.max(f.min, Math.round(v))) : fallback;

export function sanitize(raw: unknown): Settings {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Settings = { ...DEFAULTS };
  if (BUTTON_PLACES.some((p) => p.value === input.button)) out.button = input.button as ButtonPlace;
  for (const f of NUMBER_FIELDS) out[f.key] = clampNum(input[f.key], f, DEFAULTS[f.key]);
  if (typeof input.gps === "boolean") out.gps = input.gps;
  out.window = sanitizePos(input.window);
  return out;
}

/**
 * Mnożnik wielkości kropek i napisów na ekranie: `size` przy całej mapie,
 * a przy przybliżeniu `zoom` razy (względem całej mapy) rośnie jak zoom^(growth/100).
 */
export function pinScale(settings: Pick<Settings, "size" | "growth">, zoom: number): number {
  return (settings.size / 100) * Math.pow(Math.max(1, zoom), settings.growth / 100);
}
