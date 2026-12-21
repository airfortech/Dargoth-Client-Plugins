/**
 * Kopia danych pluginu: wszystko, co plugin trzyma w pamięci przeglądarki,
 * w jednym pliku JSON. Wartości nie są tu sprawdzane w szczegółach: każdy
 * odbiorca (ustawienia, GPS, widok) i tak przepuszcza je przez swój sanitize.
 */

export const BACKUP_FORMAT = "atlas-domen-kopia";
export const BACKUP_VERSION = 1;

/** Klucze w api.storage.global, które trafiają do kopii. */
export const BACKUP_KEYS = ["ustawienia", "kalibracja", "obszary", "polozenia", "napisy", "wlasne", "mapa", "filtry", "sortowanie"] as const;
export type BackupKey = (typeof BACKUP_KEYS)[number];

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  /** Wersja pluginu, który zrobił kopię. */
  plugin: string;
  /** Kiedy (ISO). */
  created: string;
  data: Partial<Record<BackupKey, unknown>>;
}

export interface BackupSummary {
  anchors: number;
  areas: number;
  positions: number;
  labels: number;
  custom: number;
  settings: boolean;
  created: string;
  plugin: string;
}

/** Największy plik kopii, jaki przyjmujemy. */
export const MAX_BACKUP_BYTES = 5_000_000;

export function makeBackup(get: (key: BackupKey) => unknown, plugin: string, now: Date): Backup {
  const data: Backup["data"] = {};
  for (const k of BACKUP_KEYS) {
    const v = get(k);
    if (v !== undefined) data[k] = v;
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, plugin, created: now.toISOString(), data };
}

const pad = (n: number) => String(n).padStart(2, "0");
export const backupFileName = (now: Date) => `atlas-domen-kopia-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;

const count = (v: unknown) => (Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0);

export function summarize(b: Backup): BackupSummary {
  return {
    anchors: count(b.data.kalibracja),
    areas: count(b.data.obszary),
    positions: count(b.data.polozenia),
    labels: count(b.data.napisy),
    custom: count(b.data.wlasne),
    settings: b.data.ustawienia !== undefined,
    created: b.created,
    plugin: b.plugin,
  };
}

export type ParseResult = { ok: true; backup: Backup; summary: BackupSummary } | { ok: false; error: string };

/** Czyta plik kopii; obce klucze pomija. */
export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: "Plik jest za duży jak na kopię atlasu." };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "To nie jest plik JSON." };
  }
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!o || o.format !== BACKUP_FORMAT) return { ok: false, error: "To nie jest kopia Atlasu domen." };
  if (typeof o.version !== "number" || o.version > BACKUP_VERSION)
    return { ok: false, error: "Kopia jest z nowszej wersji pluginu. Zaktualizuj plugin i spróbuj jeszcze raz." };
  const src = o.data && typeof o.data === "object" ? (o.data as Record<string, unknown>) : null;
  if (!src) return { ok: false, error: "Kopia nie ma danych." };
  const data: Backup["data"] = {};
  for (const k of BACKUP_KEYS) if (src[k] !== undefined) data[k] = src[k];
  if (!Object.keys(data).length) return { ok: false, error: "Kopia nie ma danych." };
  const backup: Backup = {
    format: BACKUP_FORMAT,
    version: o.version,
    plugin: typeof o.plugin === "string" ? o.plugin : "?",
    created: typeof o.created === "string" ? o.created : "",
    data,
  };
  return { ok: true, backup, summary: summarize(backup) };
}

/** Zmiany gracza, które można usunąć osobno (opcje ma „Przywróć domyślne”). */
export const CLEAR_GROUPS = [
  { id: "kalibracja", label: "Punkty kontrolne GPS", forms: ["punkt", "punkty", "punktów"], empty: [] },
  { id: "obszary", label: "Ustawione obszary GPS", forms: ["obszar", "obszary", "obszarów"], empty: {} },
  { id: "wlasne", label: "Własne miejsca", forms: ["miejsce", "miejsca", "miejsc"], empty: [] },
  { id: "polozenia", label: "Poprawione punkty miast", forms: ["punkt", "punkty", "punktów"], empty: {} },
  { id: "napisy", label: "Położenia napisów miast", forms: ["napis", "napisy", "napisów"], empty: {} },
] as const satisfies readonly { id: BackupKey; label: string; forms: readonly [string, string, string]; empty: unknown }[];
export type ClearId = (typeof CLEAR_GROUPS)[number]["id"];

/** Ile zmian jest w każdej grupie. */
export function clearCounts(get: (key: BackupKey) => unknown): Record<ClearId, number> {
  return Object.fromEntries(CLEAR_GROUPS.map((g) => [g.id, count(get(g.id))])) as Record<ClearId, number>;
}

/** Zapisuje puste wartości wybranych grup. */
export function clearGroups(ids: readonly ClearId[], set: (key: BackupKey, v: unknown) => void) {
  for (const g of CLEAR_GROUPS) if (ids.includes(g.id)) set(g.id, Array.isArray(g.empty) ? [] : {});
}
