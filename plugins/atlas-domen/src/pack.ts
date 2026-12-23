/**
 * Zestaw danych dostarczany z pluginem: obszary i punkty kontrolne GPS,
 * poprawione punkty i napisy miast, własne miejsca. Trafia do pamięci gracza
 * tak, jakby sam to dodał, więc może to dowolnie zmieniać.
 *
 * Przy nowym zestawie porównujemy trzy wersje każdego wpisu: zestaw, który
 * gracz dostał ostatnio (baza), obecny stan gracza i nowy zestaw. Czego gracz
 * nie ruszał, idzie za zestawem; gdzie ma własną wersję, wybiera sam.
 */

export const PACK_KEYS = ["obszary", "kalibracja", "polozenia", "napisy", "wlasne"] as const;
export type PackKey = (typeof PACK_KEYS)[number];
export type PackData = Partial<Record<PackKey, unknown>>;

export interface Pack {
  /** Wersja pluginu, z którego kopii zrobiono zestaw (tylko do opisu). */
  plugin?: string;
  created?: string;
  data: PackData;
}

/** Klucz w pamięci: ostatnio wczytany zestaw (id i dane, czyli baza porównania). */
export const KEY_PACK = "zestaw";
export interface PackState {
  id: string;
  data: PackData;
}

export const GROUP_LABELS: Record<PackKey, string> = {
  obszary: "Obszary GPS",
  kalibracja: "Punkty kontrolne GPS",
  polozenia: "Punkty miast",
  napisy: "Napisy miast",
  wlasne: "Własne miejsca",
};

/** JSON z kluczami obiektów po kolei, do porównań niezależnych od kolejności pól. */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v as object)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v) ?? "null";
}

const same = (a: unknown, b: unknown) => stable(a) === stable(b);

/** Krótki skrót danych zestawu (FNV-1a): zmienia się przy każdej zmianie zestawu. */
export function packId(data: PackData): string {
  const s = stable(PACK_KEYS.map((k) => data[k] ?? null));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Klucz wpisu tablicy: punkt kontrolny po lokacji (po `internal_id`, bo numery
 * lokacji mogą się różnić między mapami), własne miejsce po id.
 */
function itemKey(group: PackKey, v: unknown): string | null {
  if (!isObj(v)) return null;
  if (group === "kalibracja") return typeof v.iid === "string" && v.iid ? `iid:${v.iid}` : typeof v.room === "number" ? `room:${v.room}` : null;
  if (group === "wlasne") return typeof v.id === "string" ? v.id : null;
  return null;
}

const ARRAY_GROUPS: readonly PackKey[] = ["kalibracja", "wlasne"];

/** Wpisy grupy po kluczu (tablice po lokacji / id, obiekty po nazwie pola). */
export function entries(group: PackKey, value: unknown): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (ARRAY_GROUPS.includes(group)) {
    if (!Array.isArray(value)) return out;
    for (const v of value) {
      const k = itemKey(group, v);
      if (k && !out.has(k)) out.set(k, v);
    }
  } else if (isObj(value)) for (const [k, v] of Object.entries(value)) if (v !== undefined) out.set(k, v);
  return out;
}

export type ChangeKind = "add" | "update" | "remove" | "choice";

export interface PackChange {
  /** `${group}|${key}`, do zapamiętania wyboru. */
  id: string;
  group: PackKey;
  key: string;
  kind: ChangeKind;
  /** Wersja gracza (undefined: nie ma albo usunął). */
  mine: unknown;
  /** Wersja zestawu (undefined: zestaw ją usunął). */
  pack: unknown;
  /** Czy domyślnie brać wersję z zestawu. */
  take: boolean;
}

/**
 * Co zestaw zmienia w danych gracza. `base` to zestaw wczytany ostatnio;
 * bez niego (pierwszy raz albo porównanie wprost) każda różnica wpisu, który
 * gracz ma, jest do wyboru.
 */
export function packChanges(base: PackData | null, mine: PackData, pack: PackData): PackChange[] {
  const out: PackChange[] = [];
  for (const group of PACK_KEYS) {
    const b = entries(group, base?.[group]);
    const m = entries(group, mine[group]);
    const p = entries(group, pack[group]);
    const keys = new Set([...p.keys(), ...b.keys()]);
    for (const key of keys) {
      const pv = p.get(key);
      const bv = b.get(key);
      const mv = m.get(key);
      if (mv !== undefined && pv !== undefined && same(mv, pv)) continue;
      const add = (kind: ChangeKind, take: boolean) => out.push({ id: `${group}|${key}`, group, key, kind, mine: mv, pack: pv, take });
      if (pv === undefined) {
        // Zestaw już tego nie ma.
        if (bv === undefined || mv === undefined) continue;
        if (same(mv, bv)) add("remove", true);
        else add("choice", false);
      } else if (mv === undefined) {
        if (bv === undefined) add("add", true);
        // Gracz usunął wpis z zestawu: pytamy tylko, gdy zestaw go zmienił.
        else if (!same(bv, pv)) add("choice", false);
      } else if (bv !== undefined && same(mv, bv)) add("update", true);
      else if (bv !== undefined && same(bv, pv)) continue; // zmiana gracza, zestaw bez zmian
      else add("choice", false);
    }
  }
  return out;
}

/** Czy gracz ma jakiekolwiek dane z grup zestawu. */
export function hasData(mine: PackData): boolean {
  return PACK_KEYS.some((g) => entries(g, mine[g]).size > 0);
}

/**
 * Nowe dane gracza po wyborach: `take` mówi, które zmiany wziąć z zestawu.
 * Kolejność tablic zostaje, nowe wpisy idą na koniec. Zwraca tylko grupy,
 * które się zmieniły.
 */
export function applyPack(mine: PackData, changes: PackChange[], take: (c: PackChange) => boolean): PackData {
  const out: PackData = {};
  for (const group of PACK_KEYS) {
    const picked = changes.filter((c) => c.group === group && take(c));
    if (!picked.length) continue;
    const byKey = new Map(picked.map((c) => [c.key, c]));
    if (ARRAY_GROUPS.includes(group)) {
      const src = Array.isArray(mine[group]) ? (mine[group] as unknown[]) : [];
      const next: unknown[] = [];
      const done = new Set<string>();
      for (const v of src) {
        const k = itemKey(group, v);
        const c = k ? byKey.get(k) : undefined;
        if (!c || !k) next.push(v);
        else if (!done.has(k)) {
          done.add(k);
          if (c.pack !== undefined) next.push(c.pack);
        }
      }
      for (const c of picked) if (!done.has(c.key) && c.pack !== undefined) next.push(c.pack);
      out[group] = next;
    } else {
      const next: Record<string, unknown> = isObj(mine[group]) ? { ...(mine[group] as Record<string, unknown>) } : {};
      for (const c of picked) {
        if (c.pack === undefined) delete next[c.key];
        else next[c.key] = c.pack;
      }
      out[group] = next;
    }
  }
  return out;
}

/** Wczytuje zestaw z pliku pluginu: tylko znane grupy. */
export function readPack(raw: unknown): Pack {
  const o = isObj(raw) ? raw : {};
  const src = isObj(o.data) ? o.data : {};
  const data: PackData = {};
  for (const k of PACK_KEYS) if (src[k] !== undefined) data[k] = src[k];
  return { plugin: typeof o.plugin === "string" ? o.plugin : undefined, created: typeof o.created === "string" ? o.created : undefined, data };
}

export function readState(raw: unknown): PackState | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !isObj(raw.data)) return null;
  return { id: raw.id, data: readPack({ data: raw.data }).data };
}

// ---------- opisy dla okna ----------

const MAP_NAMES: Record<string, string> = { ishtar: "Ishtar", stary: "Stary Świat" };
const ARROWS: Record<number, string> = { 7: "↖", 8: "↑", 9: "↗", 4: "←", 6: "→", 1: "↙", 2: "↓", 3: "↘" };

/** Nazwa wpisu na liście. */
export function changeTitle(c: PackChange, placeName: (id: string) => string): string {
  const v = (c.pack ?? c.mine) as Record<string, unknown> | undefined;
  if (c.group === "kalibracja") {
    const name = typeof v?.label === "string" ? v.label : typeof v?.place === "string" ? placeName(v.place) : "";
    return `${typeof v?.area === "string" ? v.area : "?"} · lokacja ${typeof v?.room === "number" ? v.room : "?"}${name ? ` (${name})` : ""}`;
  }
  if (c.group === "wlasne") return typeof v?.name === "string" ? v.name : c.key;
  if (c.group === "obszary") return c.key;
  return placeName(c.key);
}

/** Krótki opis jednej wersji wpisu. */
export function describeValue(group: PackKey, v: unknown, placeName: (id: string) => string): string {
  if (v === undefined) return "usunięte";
  const o = isObj(v) ? v : {};
  if (group === "obszary") {
    if (o.kind === "none") return "bez miejsca";
    if (o.kind === "point") return `punkt na mapie ${MAP_NAMES[o.map as string] ?? ""} (${o.x}, ${o.y})`;
    const list = Array.isArray(o.places) ? (o.places as string[]).map(placeName) : [];
    return list.length ? list.join(", ") : "bez miast";
  }
  if (group === "kalibracja") {
    const name = typeof o.label === "string" ? o.label : typeof o.place === "string" ? placeName(o.place) : "Twój punkt";
    return `${name}: ${MAP_NAMES[o.map as string] ?? ""} (${o.x}, ${o.y})`;
  }
  if (group === "polozenia") return `${MAP_NAMES[o.map as string] ?? ""} (${o.x}, ${o.y})`;
  if (group === "napisy") {
    return ARROWS[v as number] ? `napis ${ARROWS[v as number]}` : String(v);
  }
  const note = typeof o.note === "string" && o.note ? `: ${o.note}` : "";
  return `${typeof o.name === "string" ? o.name : "?"}, ${MAP_NAMES[o.map as string] ?? ""}${note}`;
}
