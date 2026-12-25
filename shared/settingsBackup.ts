/**
 * Kopia ustawień pluginu do pliku (eksport i import między przeglądarkami),
 * wspólny format wszystkich pluginów. Używają tego: atlas-domen, forge-plus, przyciski-plus.
 *
 * ```json
 * {
 *   "format": "arkadia-plugin-settings",
 *   "formatVersion": 1,
 *   "plugin": "<stableId>",
 *   "pluginVersion": "x.y.z",
 *   "exportedAt": "2026-12-24T14:35:07+01:00",
 *   "data": { "<klucz api.storage.global>": <wartość> }
 * }
 * ```
 *
 * Ten plik zna tylko nagłówek. Co jest w `data` i jak to sprawdzić (`sanitize`),
 * wie plugin: eksport i import przepuszcza `data` przez jego własne sprawdzenie.
 * Nazwa pliku: `<plugin>-ustawienia-RRRR-MM-DD_GG-MM-SS.json` (czas lokalny,
 * bez dwukropków, żeby była poprawna na każdym systemie).
 */

export const FORMAT = "arkadia-plugin-settings";
export const FORMAT_VERSION = 1;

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

/** Treść pliku: nagłówek i `data` (plugin podaje je już po własnym sprawdzeniu). */
export function buildEnvelope(plugin: string, pluginVersion: string, data: Record<string, unknown>, now: Date): string {
  return JSON.stringify({ format: FORMAT, formatVersion: FORMAT_VERSION, plugin, pluginVersion, exportedAt: isoLocal(now), data }, null, 2);
}

export type ParsedEnvelope =
  | { ok: true; data: unknown; pluginVersion: string; exportedAt: string }
  | { ok: false; error: string };

/** Sprawdza nagłówek: format, wersję formatu i czy plik jest z tego pluginu. */
export function parseEnvelope(text: string, plugin: string, pluginName: string): ParsedEnvelope {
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
  if (file.plugin !== plugin) return { ok: false, error: `Ten plik jest z innego pluginu (${String(file.plugin)}), a to ${pluginName}.` };
  if (!file.data || typeof file.data !== "object") return { ok: false, error: "W pliku nie ma ustawień." };
  return {
    ok: true,
    data: file.data,
    pluginVersion: typeof file.pluginVersion === "string" ? file.pluginVersion : "?",
    exportedAt: typeof file.exportedAt === "string" ? file.exportedAt : "?",
  };
}
