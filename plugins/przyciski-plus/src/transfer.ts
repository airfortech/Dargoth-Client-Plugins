import { CONFIG_VERSION, newId, sanitizeConfig, type Config } from "./model";

export function exportConfig(c: Config, includeSettings: boolean, name = ""): string {
  const data: Record<string, unknown> = { version: CONFIG_VERSION };
  if (name) data.name = name;
  if (includeSettings) data.settings = c.settings;
  data.buttons = c.buttons;
  data.categories = c.categories;
  return JSON.stringify(data, null, 2);
}

/** `name`: nazwa układu zapisana w pliku (pusta, gdy jej nie ma). */
export type ImportResult = { ok: true; config: Config; name: string } | { ok: false; error: string };

export function importConfig(text: string, current: Config): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "To nie jest poprawny plik JSON." };
  }
  return fromObject(raw, current, true);
}

/** Jeden układ z obiektu (z pliku albo z listy wszystkich układów). */
function fromObject(raw: unknown, current: Config, checkVersion: boolean): ImportResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Plik ma zły format (oczekiwano obiektu)." };
  const r = raw as Record<string, unknown>;
  if (r.kind === ALL_KIND) return { ok: false, error: "To plik ze wszystkimi układami: wczytaj go przyciskiem „Importuj wszystkie”." };
  if (checkVersion && r.version !== CONFIG_VERSION) return { ok: false, error: `Nieobsługiwana wersja pliku (potrzebna ${CONFIG_VERSION}).` };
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
  return { ok: true, config, name: typeof r.name === "string" ? r.name.trim() : "" };
}

/** Rodzaj pliku ze wszystkimi własnymi układami. */
export const ALL_KIND = "przyciski-plus-uklady";

export interface NamedLayout {
  name: string;
  config: Config;
}

/** Wszystkie własne układy w jednym pliku: każdy z nazwą, położeniem panelu i przyciskami. */
export function exportAllLayouts(layouts: NamedLayout[]): string {
  return JSON.stringify(
    {
      version: CONFIG_VERSION,
      kind: ALL_KIND,
      layouts: layouts.map((l) => ({ name: l.name, settings: l.config.settings, buttons: l.config.buttons, categories: l.config.categories })),
    },
    null,
    2,
  );
}

/** Czy tekst to plik ze wszystkimi układami (a nie z jednym). */
export function isAllLayoutsFile(text: string): boolean {
  try {
    const raw = JSON.parse(text) as { kind?: unknown } | null;
    return !!raw && typeof raw === "object" && raw.kind === ALL_KIND;
  } catch {
    return false;
  }
}

export type ImportAllResult = { ok: true; layouts: NamedLayout[] } | { ok: false; error: string };

/** Wczytuje plik ze wszystkimi układami; jeden zły wpis odrzuca cały plik (nic nie zostaje dodane). */
export function importAllLayouts(text: string, current: Config): ImportAllResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "To nie jest poprawny plik JSON." };
  }
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || r.kind !== ALL_KIND || !Array.isArray(r.layouts)) return { ok: false, error: "To nie jest plik ze wszystkimi układami." };
  if (r.version !== CONFIG_VERSION) return { ok: false, error: `Nieobsługiwana wersja pliku (potrzebna ${CONFIG_VERSION}).` };
  if (r.layouts.length === 0) return { ok: false, error: "W pliku nie ma żadnego układu." };
  const layouts: NamedLayout[] = [];
  for (const [i, l] of (r.layouts as unknown[]).entries()) {
    const name = l && typeof l === "object" && typeof (l as { name?: unknown }).name === "string" ? (l as { name: string }).name.trim() : "";
    const one = fromObject(l, current, false);
    if (!one.ok) return { ok: false, error: `Układ ${i + 1}${name ? ` („${name}”)` : ""}: ${one.error}` };
    layouts.push({ name: name || `Układ ${i + 1}`, config: one.config });
  }
  return { ok: true, layouts };
}
