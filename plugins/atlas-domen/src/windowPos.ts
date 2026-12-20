/**
 * Położenie okna atlasu: względem okna gry albo przeglądarki, wyrównanie
 * jak na klawiaturze numerycznej (7 = lewy górny róg, 5 = środek, 3 = prawy dolny),
 * odsunięcie od krawędzi i wielkość w % albo w px. Czyste obliczenia, bez DOM.
 */

/** free: okno przesuwasz sam (jak w kliencie); game / browser: ustawia je plugin. */
export type PosMode = "free" | "game" | "browser";
export type SizeUnit = "%" | "px";
export type Anchor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface WindowPos {
  mode: PosMode;
  anchor: Anchor;
  /** Odsunięcie od krawędzi (przy środku: przesunięcie w prawo / w dół), w px albo w %. */
  offX: number;
  offXUnit: SizeUnit;
  offY: number;
  offYUnit: SizeUnit;
  w: number;
  wUnit: SizeUnit;
  h: number;
  hUnit: SizeUnit;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const POS_DEFAULTS: WindowPos = {
  mode: "free",
  anchor: 5,
  offX: 0,
  offXUnit: "px",
  offY: 0,
  offYUnit: "px",
  w: 90,
  wUnit: "%",
  h: 90,
  hUnit: "%",
};

export const POS_MODES: { value: PosMode; label: string; hint: string }[] = [
  { value: "free", label: "Swobodnie (przesuwasz sam)", hint: "Jak dotąd: okno przeciągasz i zmieniasz jego wielkość myszą." },
  {
    value: "game",
    label: "Względem okna gry",
    hint: "Okno leży na tekście gry i dopasowuje się, gdy zmienisz układ klienta albo wielkość przeglądarki.",
  },
  { value: "browser", label: "Względem przeglądarki", hint: "Okno liczone od krawędzi całej strony." },
];

/** Najmniejsze okno, przy którym atlas da się jeszcze używać. */
export const MIN_W = 320;
export const MIN_H = 240;
export const OFF_MIN = -2000;
export const OFF_MAX = 4000;
export const PX_MAX = 6000;

export const offBounds = (unit: SizeUnit) => (unit === "%" ? { min: -100, max: 100, step: 1 } : { min: OFF_MIN, max: OFF_MAX, step: 10 });

export const sizeBounds = (unit: SizeUnit, axis: "w" | "h") =>
  unit === "%" ? { min: 10, max: 100, step: 5 } : { min: axis === "w" ? MIN_W : MIN_H, max: PX_MAX, step: 10 };

export const anchorCol = (a: Anchor) => (a - 1) % 3; // 0 lewo, 1 środek, 2 prawo
export const anchorRow = (a: Anchor) => (a >= 7 ? 0 : a >= 4 ? 1 : 2); // 0 góra, 1 środek, 2 dół

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export function sanitizePos(raw: unknown): WindowPos {
  const i = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: WindowPos = { ...POS_DEFAULTS };
  if (POS_MODES.some((m) => m.value === i.mode)) out.mode = i.mode as PosMode;
  out.anchor = num(i.anchor, 1, 9, POS_DEFAULTS.anchor) as Anchor;
  out.offXUnit = i.offXUnit === "%" ? "%" : "px";
  out.offYUnit = i.offYUnit === "%" ? "%" : "px";
  const ox = offBounds(out.offXUnit);
  const oy = offBounds(out.offYUnit);
  out.offX = num(i.offX, ox.min, ox.max, 0);
  out.offY = num(i.offY, oy.min, oy.max, 0);
  out.wUnit = i.wUnit === "px" ? "px" : "%";
  out.hUnit = i.hUnit === "px" ? "px" : "%";
  const wb = sizeBounds(out.wUnit, "w");
  const hb = sizeBounds(out.hUnit, "h");
  out.w = num(i.w, wb.min, wb.max, out.wUnit === "%" ? POS_DEFAULTS.w : 1200);
  out.h = num(i.h, hb.min, hb.max, out.hUnit === "%" ? POS_DEFAULTS.h : 800);
  return out;
}

/**
 * Prostokąt okna w px strony. `ref` to okno gry albo cała strona; wynik
 * zawsze mieści się w stronie (`view`), nawet gdy odsunięcie wypycha go poza nią.
 */
export function computeRect(p: WindowPos, ref: Rect, view: { width: number; height: number }): Rect {
  const width = Math.round(Math.min(view.width, Math.max(MIN_W, p.wUnit === "%" ? (ref.width * p.w) / 100 : p.w)));
  const height = Math.round(Math.min(view.height, Math.max(MIN_H, p.hUnit === "%" ? (ref.height * p.h) / 100 : p.h)));
  const col = anchorCol(p.anchor);
  const row = anchorRow(p.anchor);
  const ox = p.offXUnit === "%" ? (ref.width * p.offX) / 100 : p.offX;
  const oy = p.offYUnit === "%" ? (ref.height * p.offY) / 100 : p.offY;
  const left = col === 0 ? ref.left + ox : col === 2 ? ref.left + ref.width - width - ox : ref.left + (ref.width - width) / 2 + ox;
  const top = row === 0 ? ref.top + oy : row === 2 ? ref.top + ref.height - height - oy : ref.top + (ref.height - height) / 2 + oy;
  return {
    left: Math.round(Math.min(view.width - width, Math.max(0, left))),
    top: Math.round(Math.min(view.height - height, Math.max(0, top))),
    width,
    height,
  };
}

/** Opis pól odsunięcia zależny od wyrównania. */
export function offsetLabels(a: Anchor): { x: string; y: string } {
  const col = anchorCol(a);
  const row = anchorRow(a);
  return {
    x: col === 0 ? "Odsunięcie od lewej" : col === 2 ? "Odsunięcie od prawej" : "Przesunięcie w prawo (ujemne w lewo)",
    y: row === 0 ? "Odsunięcie od góry" : row === 2 ? "Odsunięcie od dołu" : "Przesunięcie w dół (ujemne w górę)",
  };
}

export const ANCHOR_NAMES: Record<Anchor, string> = {
  7: "lewy górny róg",
  8: "góra, środek",
  9: "prawy górny róg",
  4: "lewa strona, środek",
  5: "środek",
  6: "prawa strona, środek",
  1: "lewy dolny róg",
  2: "dół, środek",
  3: "prawy dolny róg",
};

/** Szybkie ustawienia: jeden klik ustawia wszystko. */
export const POS_PRESETS: { label: string; pos: WindowPos }[] = [
  { label: "Całe okno gry", pos: { mode: "game", anchor: 5, offX: 0, offXUnit: "px", offY: 0, offYUnit: "px", w: 100, wUnit: "%", h: 100, hUnit: "%" } },
  { label: "Prawa połowa gry", pos: { mode: "game", anchor: 6, offX: 0, offXUnit: "px", offY: 0, offYUnit: "px", w: 50, wUnit: "%", h: 100, hUnit: "%" } },
  { label: "Dolna połowa gry", pos: { mode: "game", anchor: 2, offX: 0, offXUnit: "px", offY: 0, offYUnit: "px", w: 100, wUnit: "%", h: 50, hUnit: "%" } },
  { label: "Środek przeglądarki", pos: { mode: "browser", anchor: 5, offX: 0, offXUnit: "px", offY: 0, offYUnit: "px", w: 85, wUnit: "%", h: 85, hUnit: "%" } },
  { label: "Cała przeglądarka", pos: { mode: "browser", anchor: 5, offX: 0, offXUnit: "px", offY: 0, offYUnit: "px", w: 100, wUnit: "%", h: 100, hUnit: "%" } },
];
