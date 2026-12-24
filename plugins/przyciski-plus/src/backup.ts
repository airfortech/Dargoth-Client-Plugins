/**
 * Kopia ustawień Przyciski+ do pliku. Format i nagłówek są wspólne dla pluginów
 * (my-plugins/shared/settingsBackup.ts); tu tylko to, co plugin trzyma w pamięci:
 * własne układy z wybranym układem, schowanie przycisków i przełącznik pokaż/ukryj.
 */
import { buildEnvelope, parseEnvelope } from "../../../shared/settingsBackup";
import { HIDDEN_KEY, LAYOUTS_KEY, TOGGLE_KEY, readLayouts } from "./store";

/** Klucze `api.storage.global`, które trafiają do pliku. */
export const KEYS = { layouts: LAYOUTS_KEY, hidden: HIDDEN_KEY, toggle: TOGGLE_KEY } as const;

/** Z surowych danych zostają znane klucze, sprawdzone; brakujący klucz = wartość domyślna. */
export function sanitizeStored(raw: unknown): Record<string, unknown> {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(input, key);
  const out: Record<string, unknown> = {};
  if (has(KEYS.layouts)) {
    const l = readLayouts(input[KEYS.layouts]) ?? { active: "", layouts: [] };
    out[KEYS.layouts] = { version: 1, active: l.active, layouts: l.layouts };
  }
  if (has(KEYS.hidden)) out[KEYS.hidden] = input[KEYS.hidden] === true;
  if (has(KEYS.toggle)) out[KEYS.toggle] = input[KEYS.toggle] !== false;
  return out;
}

export function buildExport(plugin: string, pluginVersion: string, stored: unknown, now: Date): string {
  return buildEnvelope(plugin, pluginVersion, sanitizeStored(stored), now);
}

export type ParsedImport =
  | { ok: true; data: Record<string, unknown>; pluginVersion: string; exportedAt: string }
  | { ok: false; error: string };

export function parseImport(text: string, plugin: string): ParsedImport {
  const parsed = parseEnvelope(text, plugin, "Przyciski+");
  return parsed.ok ? { ...parsed, data: sanitizeStored(parsed.data) } : parsed;
}

/** Czy tekst to kopia ustawień we wspólnym formacie (a nie plik z przyciskami). */
export function isBackupFile(text: string): boolean {
  try {
    const raw = JSON.parse(text) as { format?: unknown } | null;
    return !!raw && typeof raw === "object" && raw.format === "arkadia-plugin-settings";
  } catch {
    return false;
  }
}
