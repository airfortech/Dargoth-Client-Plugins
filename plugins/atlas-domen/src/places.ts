import type { LabelPos } from "./labels";

export type MapId = "ishtar" | "stary";
export type PlaceKind = "known" | "printed" | "approx" | "unplaced";

export const MAP_W = 1920;
export const MAP_H = 1165;
export const MAP_IDS: MapId[] = ["ishtar", "stary"];
export const MAP_NAMES: Record<MapId, string> = { ishtar: "Ishtar", stary: "Stary Świat" };

export interface PlaceDef {
  id: string;
  name: string;
  map: MapId;
  x?: number;
  y?: number;
  kind: PlaceKind;
  /** Skąd położenie przybliżone albo z grafiki. */
  source?: string;
  /** Nazwy przystanków z plików tras klienta (ASCII). */
  labels: string[];
  /** Położenie napisu względem kropki (1–9 bez 5); brak = automatycznie. */
  label?: LabelPos;
}

/** Położenie poprawione przez gracza w trybie edycji. */
export interface PositionOverride {
  map: MapId;
  x: number;
  y: number;
}
export type Overrides = Record<string, PositionOverride>;

export interface Place extends PlaceDef {
  /** Gracz ustawił położenie sam. */
  edited: boolean;
}

export function isPlaced(p: Place): p is Place & { x: number; y: number } {
  return typeof p.x === "number" && typeof p.y === "number";
}

/** Miejsca z nałożonymi poprawkami gracza. */
export function applyOverrides(defs: PlaceDef[], overrides: Overrides): Place[] {
  return defs.map((d) => {
    const o = overrides[d.id];
    return o ? { ...d, map: o.map, x: o.x, y: o.y, edited: true } : { ...d, edited: false };
  });
}

/** Pilnuje kształtu poprawek z pamięci: znane id, mapa, liczby w granicach grafiki. */
export function sanitizeOverrides(raw: unknown, knownIds: Set<string>): Overrides {
  const out: Overrides = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!knownIds.has(id) || !v || typeof v !== "object") continue;
    const { map, x, y } = v as Record<string, unknown>;
    if ((map !== "ishtar" && map !== "stary") || typeof x !== "number" || typeof y !== "number") continue;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    out[id] = { map, x: clamp(Math.round(x), 0, MAP_W), y: clamp(Math.round(y), 0, MAP_H) };
  }
  return out;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Indeks: nazwa przystanku (bez wielkości liter) -> id miejsca. */
export function labelIndex(defs: PlaceDef[]): Map<string, string> {
  const idx = new Map<string, string>();
  for (const d of defs) for (const l of d.labels) idx.set(l.toLowerCase(), d.id);
  return idx;
}

/** Usuwa polskie znaki i wielkość liter, do wyszukiwania. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .toLowerCase();
}
