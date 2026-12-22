import { CONFIG_VERSION, newId, sanitizeConfig, type Config } from "./model";

export function exportConfig(c: Config, includeSettings: boolean): string {
  const data: Record<string, unknown> = { version: CONFIG_VERSION };
  if (includeSettings) data.settings = c.settings;
  data.buttons = c.buttons;
  data.categories = c.categories;
  return JSON.stringify(data, null, 2);
}

export type ImportResult = { ok: true; config: Config } | { ok: false; error: string };

export function importConfig(text: string, current: Config): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "To nie jest poprawny plik JSON." };
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Plik ma zły format (oczekiwano obiektu)." };
  const r = raw as Record<string, unknown>;
  if (r.version !== CONFIG_VERSION) return { ok: false, error: `Nieobsługiwana wersja pliku (potrzebna ${CONFIG_VERSION}).` };
  if (!Array.isArray(r.buttons) || !Array.isArray(r.categories)) return { ok: false, error: "Brakuje list przycisków lub kategorii." };

  // Nowe id kategorii, żeby import nie kolidował z obecnymi; przyciski wskazują na nowe id.
  const idMap = new Map<string, string>();
  const categories = (r.categories as unknown[]).map((c) => {
    const o = c && typeof c === "object" ? { ...(c as Record<string, unknown>) } : {};
    const fresh = newId();
    if (typeof o.id === "string") idMap.set(o.id, fresh);
    o.id = fresh;
    return o;
  });
  const buttons = (r.buttons as unknown[]).map((b) => {
    const o = b && typeof b === "object" ? { ...(b as Record<string, unknown>) } : {};
    if (typeof o.categoryId === "string") o.categoryId = idMap.get(o.categoryId) ?? "";
    return o;
  });
  const config = sanitizeConfig({ settings: r.settings ?? current.settings, buttons, categories });
  return { ok: true, config };
}
