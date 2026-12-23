/**
 * Kopia ustawień pluginu do pliku (eksport i import między przeglądarkami).
 *
 * Klient nie obejmuje danych pluginów ani kopią zapasową, ani synchronizacją,
 * więc plugin zapisuje własne ustawienia do jednego pliku JSON:
 *
 * ```json
 * {
 *   "format": "arkadia-plugin-settings",
 *   "formatVersion": 1,
 *   "plugin": "ui-plus",
 *   "pluginVersion": "0.9.0",
 *   "exportedAt": "2026-12-24T14:35:07+01:00",
 *   "data": { "<klucz>": <wartość>, ... }
 * }
 * ```
 *
 * `data` to dokładnie klucze z `api.storage.global` pluginu. Import przepuszcza
 * je przez `sanitizeStored`, więc plik z błędami lub z innej wersji nie zepsuje
 * ustawień. Nazwa pliku: `<plugin>-ustawienia-RRRR-MM-DD_GG-MM-SS.json`
 * (czas lokalny, bez dwukropków, żeby była poprawna na każdym systemie).
 */
import { sanitize, sanitizeCollapsed, sanitizeFold } from "./settings";
import { clampFade, FADE_DEFAULT } from "./modalCollapseCss";
import { sanitizeSizes } from "./modalResize";

export const FORMAT = "arkadia-plugin-settings";
export const FORMAT_VERSION = 1;

/** Klucze `api.storage.global` pluginu, które trafiają do pliku. */
export const KEYS = {
  split: "ustawienia",
  collapsed: "schowane",
  fold: "okna",
  keepClose: "oknaZamknij",
  collapse: "duzeOkna",
  fade: "przezroczystosc",
  faded: "przezroczyste",
  resize: "zmianaRozmiaru",
  sizes: "rozmiaryOkien",
} as const;

const ID = /^[A-Za-z][\w-]*$/;

function sanitizeFaded(raw: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, on] of Object.entries(raw as Record<string, unknown>)) if (ID.test(id) && typeof on === "boolean") out[id] = on;
  return out;
}

/**
 * Z surowych danych zostają tylko znane klucze, każdy sprawdzony i obcięty do
 * granic. Brakujących kluczy nie ma w wyniku (czyli: wartość domyślna).
 */
export function sanitizeStored(raw: unknown): Record<string, unknown> {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(input, key);
  const out: Record<string, unknown> = {};
  const settings = sanitize(input[KEYS.split]);
  if (has(KEYS.split)) out[KEYS.split] = settings;
  if (has(KEYS.collapsed)) out[KEYS.collapsed] = sanitizeCollapsed(input[KEYS.collapsed], settings);
  if (has(KEYS.fold)) out[KEYS.fold] = sanitizeFold(input[KEYS.fold]);
  if (has(KEYS.keepClose)) out[KEYS.keepClose] = input[KEYS.keepClose] !== false;
  if (has(KEYS.collapse)) out[KEYS.collapse] = input[KEYS.collapse] !== false;
  if (has(KEYS.fade)) {
    const f = (input[KEYS.fade] ?? {}) as { enabled?: unknown; opacity?: unknown };
    out[KEYS.fade] = { enabled: f.enabled === true, opacity: f.opacity === undefined ? FADE_DEFAULT : clampFade(f.opacity) };
  }
  if (has(KEYS.faded)) out[KEYS.faded] = sanitizeFaded(input[KEYS.faded]);
  if (has(KEYS.resize)) out[KEYS.resize] = input[KEYS.resize] !== false;
  if (has(KEYS.sizes)) out[KEYS.sizes] = sanitizeSizes(input[KEYS.sizes]);
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Czas lokalny do nazwy pliku: RRRR-MM-DD_GG-MM-SS. */
export function fileStamp(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
}

/** Czas lokalny z przesunięciem strefy (ISO 8601), np. 2026-12-24T14:35:07+01:00. */
export function isoLocal(now: Date): string {
  const offset = -now.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function exportFileName(plugin: string, now: Date): string {
  return `${plugin}-ustawienia-${fileStamp(now)}.json`;
}

/** Treść pliku z ustawieniami (już po sanitizeStored). */
export function buildExport(plugin: string, pluginVersion: string, stored: Record<string, unknown>, now: Date): string {
  return JSON.stringify(
    { format: FORMAT, formatVersion: FORMAT_VERSION, plugin, pluginVersion, exportedAt: isoLocal(now), data: sanitizeStored(stored) },
    null,
    2,
  );
}

export type ParsedImport =
  | { ok: true; data: Record<string, unknown>; pluginVersion: string; exportedAt: string }
  | { ok: false; error: string };

/** Sprawdza plik: format, wersję formatu i czy jest z tego pluginu. */
export function parseImport(text: string, plugin: string): ParsedImport {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "To nie jest poprawny plik JSON." };
  }
  const file = json && typeof json === "object" ? (json as Record<string, unknown>) : {};
  if (file.format !== FORMAT) return { ok: false, error: "To nie jest plik z ustawieniami pluginu." };
  if (typeof file.formatVersion !== "number" || file.formatVersion > FORMAT_VERSION)
    return { ok: false, error: "Plik pochodzi z nowszej wersji pluginu. Zaktualizuj plugin i spróbuj ponownie." };
  if (file.plugin !== plugin) return { ok: false, error: `Ten plik jest z innego pluginu (${String(file.plugin)}).` };
  if (!file.data || typeof file.data !== "object") return { ok: false, error: "W pliku nie ma ustawień." };
  return {
    ok: true,
    data: sanitizeStored(file.data),
    pluginVersion: typeof file.pluginVersion === "string" ? file.pluginVersion : "?",
    exportedAt: typeof file.exportedAt === "string" ? file.exportedAt : "?",
  };
}
