/**
 * Kopia danych pluginu: wszystko, co plugin trzyma w pamięci przeglądarki,
 * w jednym pliku JSON. Nagłówek i nazwa pliku są wspólne dla pluginów
 * (my-plugins/shared/settingsBackup.ts). Wartości nie są tu sprawdzane w
 * szczegółach: każdy odbiorca (ustawienia, GPS, widok) i tak przepuszcza je
 * przez swój sanitize.
 *
 * Wczytuje też starsze pliki we własnym formacie atlasu (`atlas-domen-kopia`).
 */
import { buildEnvelope, exportFileName, parseEnvelope } from "../../../shared/settingsBackup";

export const PLUGIN_ID = "atlas-domen";
/** Dawny format kopii (do wersji 0.13), nadal wczytywany. */
export const LEGACY_FORMAT = "atlas-domen-kopia";
const LEGACY_VERSION = 1;

/** Klucze w api.storage.global, które trafiają do kopii. */
export const BACKUP_KEYS = ["ustawienia", "kalibracja", "obszary", "polozenia", "napisy", "wlasne", "mapa", "filtry", "sortowanie"] as const;
export type BackupKey = (typeof BACKUP_KEYS)[number];

export interface Backup {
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

/** Znane klucze z pamięci (albo z pliku); obce i puste pomija. */
export function pickData(get: (key: BackupKey) => unknown): Backup["data"] {
  const data: Backup["data"] = {};
  for (const k of BACKUP_KEYS) {
    const v = get(k);
    if (v !== undefined) data[k] = v;
  }
  return data;
}

/** Plik kopii: nazwa i treść we wspólnym formacie. */
export function buildBackup(get: (key: BackupKey) => unknown, pluginVersion: string, now: Date): { name: string; text: string } {
  return { name: exportFileName(PLUGIN_ID, now), text: buildEnvelope(PLUGIN_ID, pluginVersion, pickData(get), now) };
}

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

const done = (plugin: string, created: string, src: Record<string, unknown>): ParseResult => {
  const data = pickData((k) => src[k]);
  if (!Object.keys(data).length) return { ok: false, error: "W pliku nie ma danych atlasu." };
  const backup: Backup = { plugin, created, data };
  return { ok: true, backup, summary: summarize(backup) };
};

/** Czyta plik kopii (wspólny format albo dawny format atlasu); obce klucze pomija. */
export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: "Plik jest za duży jak na kopię atlasu." };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "To nie jest poprawny plik JSON." };
  }
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  if (o.format === LEGACY_FORMAT) {
    if (typeof o.version !== "number" || o.version > LEGACY_VERSION)
      return { ok: false, error: "Plik pochodzi z nowszej wersji pluginu. Zaktualizuj plugin i spróbuj ponownie." };
    const src = o.data && typeof o.data === "object" ? (o.data as Record<string, unknown>) : {};
    return done(typeof o.plugin === "string" ? o.plugin : "?", typeof o.created === "string" ? o.created : "", src);
  }
  const env = parseEnvelope(text, PLUGIN_ID, "Atlas domen");
  if (!env.ok) return env;
  return done(env.pluginVersion, env.exportedAt, env.data as Record<string, unknown>);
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
