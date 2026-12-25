/**
 * Ustawienia pluginu: wartości domyślne, opis pól do okna ustawień i
 * `sanitize`, które pilnuje typów i granic wszystkiego z pamięci i formularza.
 */

import { POS_DEFAULTS, sanitizePos, type WindowPos } from "./windowPos";

/** Widok mapy po otwarciu atlasu i po zmianie mapy. */
export type StartView = "fill" | "whole";

/** Gdzie jest przycisk otwierający atlas. */
export type ButtonPlace = "commandBar" | "footer" | "widget" | "none";

export interface Settings {
  button: ButtonPlace;
  /** Wielkość kropek i napisów miast w % (mapa bez przybliżenia). */
  size: number;
  /** Jak mocno kropki i napisy rosną przy przybliżaniu, w % (0 = wcale, 100 = razem z mapą). */
  growth: number;
  /** Widok po otwarciu: mapa wypełnia okno albo cała mapa jest widoczna. */
  startView: StartView;
  /** Kropka „tu jesteś” na atlasie, liczona z lokacji na mapie klienta. */
  gps: boolean;
  /** Położenie i wielkość okna atlasu. */
  window: WindowPos;
}

export const DEFAULTS: Settings = { button: "commandBar", size: 100, growth: 40, startView: "fill", gps: true, window: POS_DEFAULTS };

export const START_VIEWS: { value: StartView; label: string; hint: string }[] = [
  { value: "fill", label: "Wypełnij okno", hint: "Mapa zajmuje całe okno, bez pustych pasów. Brzegi mapy mogą wystawać poza okno; przesuniesz je myszą." },
  { value: "whole", label: "Cała mapa", hint: "Widać całą mapę. Gdy okno ma inny kształt niż mapa, zostają puste pasy u góry i u dołu albo po bokach." },
];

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
    hint: "Wielkość, gdy mapa nie jest przybliżona. 100 to wielkość domyślna.",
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
  if (START_VIEWS.some((v) => v.value === input.startView)) out.startView = input.startView as StartView;
  if (typeof input.gps === "boolean") out.gps = input.gps;
  out.window = sanitizePos(input.window);
  return out;
}

/**
 * Skala mapy (piksel ekranu na piksel grafiki), od której liczy się przybliżenie
 * kropek i napisów: mapa szeroka na 960 px. Stała, a nie liczona z okna, żeby
 * zmiana wielkości okna przy tej samej wielkości mapy nie zmieniała napisów.
 */
export const PIN_REF_SCALE = 0.5;

/**
 * Mnożnik wielkości kropek i napisów na ekranie: `size` do skali PIN_REF_SCALE,
 * a przy przybliżeniu `zoom` razy (względem PIN_REF_SCALE) rośnie jak zoom^(growth/100).
 */
export function pinScale(settings: Pick<Settings, "size" | "growth">, zoom: number): number {
  return (settings.size / 100) * Math.pow(Math.max(1, zoom), settings.growth / 100);
}
