/**
 * Ustawienia pluginu: wartości domyślne, granice i opis pól do okna ustawień.
 * Jedno źródło prawdy: okno rysuje formularz ze SCHEMA, a `sanitize` pilnuje
 * granic wszystkiego, co przychodzi z pamięci przeglądarki albo z formularza.
 */
export interface Settings {
  // Okna
  fixActionButtons: boolean;
  hideOnLogin: boolean;
  // Stopka Forge+
  footer: boolean;
  vitalsPerRow: number;
  // Rozmiary i odstępy: wspólne dla stanu postaci i chipów
  nameSize: number;
  valueSize: number;
  lineHeight: number;
  rowGap: number;
  columnGap: number;
}

export const DEFAULTS: Settings = {
  fixActionButtons: true,
  hideOnLogin: true,
  footer: true,
  vitalsPerRow: 0,
  nameSize: 14,
  valueSize: 14,
  lineHeight: 1.1,
  rowGap: 3,
  columnGap: 14,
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
      { type: "toggle", key: "fixActionButtons", label: "Napraw tekst przycisków akcji", hint: "Przyciski z akcentowym tłem (np. Dodaj, Zapisz, Przywróć w Bazie postaci) dostają czytelny, ciemny tekst zamiast niewidocznego." },
      { type: "toggle", key: "hideOnLogin", label: "Napraw widoczność okien pływających", hint: "Przypięte okna pluginów i widgety nie wystają zza ekranu logowania, gdy gra jest schowana." },
    ],
  },
  {
    title: "Stopka Forge+",
    fields: [
      { type: "toggle", key: "footer", label: "Stopka Forge+", hint: "Poprawiony wygląd stopki." },
      { type: "number", key: "vitalsPerRow", label: "Statystyk w wierszu", hint: "0 = z ustawień układu stopki w kliencie.", min: 0, max: 11, step: 1 },
    ],
  },
  {
    title: "Rozmiary i odstępy w stopce",
    fields: [
      { type: "number", key: "nameSize", label: "Rozmiar nazwy", hint: "Nazwa statystyki (HP) i etykieta chipa (Broń).", min: 8, max: 24, step: 0.5, unit: "px" },
      { type: "number", key: "valueSize", label: "Rozmiar wartości", hint: "Wartość statystyki i chipa.", min: 8, max: 24, step: 0.5, unit: "px" },
      { type: "number", key: "lineHeight", label: "Wysokość linii", min: 0.8, max: 2, step: 0.05 },
      { type: "number", key: "rowGap", label: "Odstęp między wierszami", min: 0, max: 20, step: 1, unit: "px" },
      { type: "number", key: "columnGap", label: "Odstęp między kolumnami", min: 0, max: 40, step: 1, unit: "px" },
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
