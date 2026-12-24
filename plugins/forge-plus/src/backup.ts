/**
 * Kopia ustawień Forge+ do pliku. Format i nagłówek są wspólne dla pluginów
 * (my-plugins/shared/settingsBackup.ts); tu tylko to, co plugin trzyma w pamięci.
 */
import { buildEnvelope, parseEnvelope } from "../../../shared/settingsBackup";
import { sanitize } from "./settings";

/** Klucze `api.storage.global`, które trafiają do pliku. */
export const KEYS = { settings: "ustawienia" } as const;

/** Z surowych danych zostają znane klucze, sprawdzone i obcięte do granic. */
export function sanitizeStored(raw: unknown): Record<string, unknown> {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Record<string, unknown> = {};
  if (Object.prototype.hasOwnProperty.call(input, KEYS.settings)) out[KEYS.settings] = sanitize(input[KEYS.settings]);
  return out;
}

export function buildExport(plugin: string, pluginVersion: string, stored: unknown, now: Date): string {
  return buildEnvelope(plugin, pluginVersion, sanitizeStored(stored), now);
}

export type ParsedImport =
  | { ok: true; data: Record<string, unknown>; pluginVersion: string; exportedAt: string }
  | { ok: false; error: string };

export function parseImport(text: string, plugin: string): ParsedImport {
  const parsed = parseEnvelope(text, plugin, "Forge+");
  return parsed.ok ? { ...parsed, data: sanitizeStored(parsed.data) } : parsed;
}
