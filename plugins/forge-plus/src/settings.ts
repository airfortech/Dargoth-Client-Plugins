/**
 * Ustawienia pluginu: wartości domyślne, granice i opis pól do okna ustawień.
 * Jedno źródło prawdy: okno rysuje formularz ze SCHEMA, a `sanitize` pilnuje
 * granic wszystkiego, co przychodzi z pamięci przeglądarki albo z formularza.
 */
export interface Settings {
  // Okna
  fixNarrowHeaders: boolean;
  foldWindowButtons: boolean;
  opaqueSplitPane: boolean;
  fixActionButtons: boolean;
  // Stan postaci
  compactVitals: boolean;
  vitalsPerRow: number;
  vitalsClientOrder: boolean;
  vitalsValueSize: number;
  vitalsNameSize: number;
  vitalsLineHeight: number;
  vitalsRowGap: number;
  vitalsColumnGap: number;
  // Chipy
  tuneChips: boolean;
  chipsLabelSize: number;
  chipsValueSize: number;
  chipsLineHeight: number;
  chipsRowGap: number;
}

export const DEFAULTS: Settings = {
  fixNarrowHeaders: true,
  foldWindowButtons: true,
  opaqueSplitPane: true,
  fixActionButtons: true,
  compactVitals: true,
  vitalsPerRow: 0,
  vitalsClientOrder: true,
  vitalsValueSize: 14,
  vitalsNameSize: 12.5,
  vitalsLineHeight: 1.1,
  vitalsRowGap: 3,
  vitalsColumnGap: 14,
  tuneChips: true,
  chipsLabelSize: 14.5,
  chipsValueSize: 13,
  chipsLineHeight: 1.05,
  chipsRowGap: 4,
};

export type Field =
  | { type: "toggle"; key: keyof Settings; label: string; hint?: string }
  | { type: "number"; key: keyof Settings; label: string; hint?: string; min: number; max: number; step: number; unit?: string };

export interface Section {
  title: string;
  fields: Field[];
}

export const SCHEMA: Section[] = [
  {
    title: "Okna",
    fields: [
      { type: "toggle", key: "foldWindowButtons", label: "Zawijaj toolbar", hint: "Ustawienia, blokada, pin, osobne okno i zamknij chowają się pod jednym przyciskiem w nagłówku okna." },
      { type: "toggle", key: "fixNarrowHeaders", label: "Zawijaj nagłówki wąskich okien", hint: "Własne przyciski okna (np. Swoja, Drużyny) zawijają się pod tytuł zamiast wychodzić poza ramkę." },
      { type: "toggle", key: "opaqueSplitPane", label: "Napraw przezroczystość przewijanego tekstu", hint: "W oknach Walka, Czat i innych pobocznych panel najnowszych linii (pod linią separatora) zasłania przewijany tekst zamiast go przepuszczać." },
      { type: "toggle", key: "fixActionButtons", label: "Napraw tekst przycisków akcji", hint: "Przyciski z akcentowym tłem (np. Dodaj, Zapisz, Przywróć w Bazie postaci) dostają czytelny, ciemny tekst zamiast niewidocznego." },
    ],
  },
  {
    title: "Stan postaci w stopce",
    fields: [
      { type: "toggle", key: "compactVitals", label: "Liczbowe wartości zamiast kafelków", hint: "„HP 7/7” z krótką nazwą i kolorową wartością. Tło miga w tych samych momentach co kafelki Kuźni." },
      { type: "number", key: "vitalsPerRow", label: "Statystyk w wierszu", hint: "0 = z ustawień układu stopki w kliencie.", min: 0, max: 11, step: 1 },
      { type: "toggle", key: "vitalsClientOrder", label: "Kolejność z ustawień klienta", hint: "Używa kolejności pasków ustawionej w kliencie." },
      { type: "number", key: "vitalsValueSize", label: "Rozmiar wartości", min: 8, max: 24, step: 0.5, unit: "px" },
      { type: "number", key: "vitalsNameSize", label: "Rozmiar nazwy", min: 8, max: 24, step: 0.5, unit: "px" },
      { type: "number", key: "vitalsLineHeight", label: "Wysokość linii", min: 0.8, max: 2, step: 0.05 },
      { type: "number", key: "vitalsRowGap", label: "Odstęp między wierszami", min: 0, max: 20, step: 1, unit: "px" },
      { type: "number", key: "vitalsColumnGap", label: "Odstęp między kolumnami", min: 0, max: 40, step: 1, unit: "px" },
    ],
  },
  {
    title: "Chipy w stopce (układ tekstowy)",
    fields: [
      { type: "toggle", key: "tuneChips", label: "Dostosuj czcionkę i odstępy", hint: "Dotyczy chipów w wyglądzie „Etykieta: wartość” (np. Broń: schowana)." },
      { type: "number", key: "chipsLabelSize", label: "Rozmiar etykiety", min: 8, max: 24, step: 0.5, unit: "px" },
      { type: "number", key: "chipsValueSize", label: "Rozmiar wartości", min: 8, max: 24, step: 0.5, unit: "px" },
      { type: "number", key: "chipsLineHeight", label: "Wysokość linii", min: 0.8, max: 2, step: 0.05 },
      { type: "number", key: "chipsRowGap", label: "Odstęp między wierszami", min: 0, max: 20, step: 1, unit: "px" },
    ],
  },
];

const FIELDS: Field[] = SCHEMA.flatMap((s) => s.fields);

/** Ustawienia z surowej wartości (pamięć, formularz): nieznane klucze odpadają, liczby mieszczą się w granicach. */
export function sanitize(raw: unknown): Settings {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Record<string, boolean | number> = { ...DEFAULTS };
  for (const field of FIELDS) {
    const value = input[field.key];
    if (field.type === "toggle") {
      if (typeof value === "boolean") out[field.key] = value;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      out[field.key] = Math.min(field.max, Math.max(field.min, value));
    }
  }
  return out as unknown as Settings;
}
