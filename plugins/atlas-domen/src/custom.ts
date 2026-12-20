import { fold, MAP_IDS, type MapId, type PlaceDef } from "./places";

/** Miejsce dodane przez gracza. Punkt (jeśli jest) leży w poprawkach położeń. */
export interface CustomPlace {
  id: string;
  name: string;
  map: MapId;
  /** Notatka gracza, np. co tam jest albo jak dojść. */
  note: string;
}

export const MAX_NAME = 60;
export const MAX_NOTE = 300;
const ID_PREFIX = "w-";

export const isCustomId = (id: string) => id.startsWith(ID_PREFIX);

const cleanText = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Własne miejsca z pamięci: poprawne id, niepusta nazwa, znana mapa, bez powtórzeń id. */
export function sanitizeCustom(raw: unknown): CustomPlace[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomPlace[] = [];
  const seen = new Set<string>();
  for (const v of raw) {
    if (!v || typeof v !== "object") continue;
    const r = v as Record<string, unknown>;
    const id = typeof r.id === "string" && isCustomId(r.id) && r.id.length <= 100 ? r.id : "";
    const name = cleanText(r.name, MAX_NAME);
    if (!id || !name || seen.has(id) || !MAP_IDS.includes(r.map as MapId)) continue;
    seen.add(id);
    out.push({ id, name, map: r.map as MapId, note: cleanText(r.note, MAX_NOTE) });
  }
  return out;
}

/** Nowe id z nazwy, różne od istniejących. */
export function newCustomId(name: string, taken: Set<string>): string {
  const slug = fold(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "miejsce";
  let id = `${ID_PREFIX}${slug}`;
  for (let n = 2; taken.has(id); n++) id = `${ID_PREFIX}${slug}-${n}`;
  return id;
}

/** Własne miejsce jako zwykłe miejsce atlasu; nazwa służy też do dopasowania przystanku. */
export function customToDef(c: CustomPlace): PlaceDef {
  return { id: c.id, name: c.name, map: c.map, kind: "custom", source: c.note || undefined, labels: [c.name] };
}
