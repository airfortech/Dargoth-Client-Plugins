/**
 * Położenie względem okna gry albo przeglądarki: wyrównanie jak na klawiaturze
 * numerycznej (7 = lewy górny róg, 5 = środek, 3 = prawy dolny), odsunięcia
 * i pomiar strony. Czyste obliczenia, bez zależności od pluginu.
 * Używają tego: atlas-domen, przyciski-plus.
 */

export type SizeUnit = "%" | "px";
export type Anchor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Id elementu z tekstem gry (okno gry z głównym outputem). */
export const GAME_ID = "main_text_output_msg_wrapper";

export interface Measure {
  view: { width: number; height: number };
  /** Okno gry; null, gdy klient go nie pokazuje. */
  game: Rect | null;
}

export function measure(doc: Document): Measure {
  const root = doc.documentElement;
  const view = {
    width: root.clientWidth || doc.defaultView?.innerWidth || 0,
    height: root.clientHeight || doc.defaultView?.innerHeight || 0,
  };
  const el = doc.getElementById(GAME_ID);
  const r = el?.getBoundingClientRect();
  const game = r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
  return { view, game };
}

export const OFF_MIN = -2000;
export const OFF_MAX = 4000;

export const offBounds = (unit: SizeUnit) => (unit === "%" ? { min: -100, max: 100, step: 1 } : { min: OFF_MIN, max: OFF_MAX, step: 10 });

export const anchorCol = (a: Anchor) => (a - 1) % 3; // 0 lewo, 1 środek, 2 prawo
export const anchorRow = (a: Anchor) => (a >= 7 ? 0 : a >= 4 ? 1 : 2); // 0 góra, 1 środek, 2 dół
export const anchorOf = (col: 0 | 1 | 2, row: 0 | 1 | 2): Anchor => ((2 - row) * 3 + col + 1) as Anchor;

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

export const ANCHOR_ARROWS: Record<Anchor, string> = { 7: "↖", 8: "↑", 9: "↗", 4: "←", 5: "•", 6: "→", 1: "↙", 2: "↓", 3: "↘" };
