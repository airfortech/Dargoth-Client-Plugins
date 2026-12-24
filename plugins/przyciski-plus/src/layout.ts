import { anchorCol, anchorOf, anchorRow, type Anchor, type Measure, type Rect } from "../../../shared/placement";
import type { PanelSettings } from "./model";

/**
 * Pomiar strony dla panelu: jak `measure` z shared, plus grubość widocznej ramki okien
 * motywu (`frame`, px). W Kuźni okna mają ciemną krawędź, a widoczną brązową ramkę 4 px
 * w głąb; odsunięcie panelu „od okna gry” liczy się od tej widocznej ramki.
 */
export type PanelMeasure = Measure & { frame?: number };

/** Prostokąt odniesienia: okno gry (pomniejszone o ramkę motywu) albo cała strona. */
export function refRect(s: Pick<PanelSettings, "mode">, m: PanelMeasure): Rect {
  if (s.mode !== "game" || !m.game) return { left: 0, top: 0, ...m.view };
  const f = m.frame ?? 0;
  return { left: m.game.left + f, top: m.game.top + f, width: Math.max(0, m.game.width - 2 * f), height: Math.max(0, m.game.height - 2 * f) };
}

/**
 * Grubość widocznej ramki okien motywu z wyliczonego stylu `::after` okna klienta
 * (w Kuźni: ramka `inset: 4px`). Brak ramki albo dziwna wartość: 0.
 */
export function frameInset(after: { content: string; top: string } | null): number {
  if (!after || !after.content || after.content === "none") return 0;
  const v = parseFloat(after.top);
  return Number.isFinite(v) && v >= 0 && v <= 20 ? v : 0;
}

const toPx = (v: number, unit: "px" | "%", full: number) => Math.round(unit === "%" ? (full * v) / 100 : v);

/** Najmniejsza ramka panelu (px), gdy w oknie odniesienia brakuje miejsca. */
const MIN_FRAME = 40;
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/**
 * Style panelu: `position: fixed`, kotwica wg wyrównania liczona od okna odniesienia.
 * Panel zawsze mieści się w tym oknie: odsunięcia nie wypychają go poza nie, a ramka
 * (szerokość poziomo, wysokość pionowo) jest najwyżej tak duża, jak miejsce od krawędzi
 * wyrównania do przeciwnej krawędzi okna; przyciski zawijają się wtedy w mniejszej ramce.
 */
/** Odsunięcia w px przycięte tak, żeby panel nie wyszedł z okna odniesienia od strony wyrównania. */
function edgeOffsets(s: PanelSettings, ref: Rect): { ox: number; oy: number } {
  let ox = toPx(s.offX, s.offXUnit, ref.width);
  let oy = toPx(s.offY, s.offYUnit, ref.height);
  if (anchorCol(s.anchor) !== 1) ox = clamp(ox, 0, ref.width - MIN_FRAME);
  if (anchorRow(s.anchor) !== 1) oy = clamp(oy, 0, ref.height - MIN_FRAME);
  return { ox, oy };
}

/** Ile miejsca ma panel w oknie odniesienia: od krawędzi wyrównania (z odsunięciem) do przeciwnej krawędzi. */
export function frameLimits(s: PanelSettings, m: PanelMeasure): { availW: number; availH: number } {
  const ref = refRect(s, m);
  const { ox, oy } = edgeOffsets(s, ref);
  return {
    availW: Math.round(anchorCol(s.anchor) === 1 ? ref.width : ref.width - ox),
    availH: Math.round(anchorRow(s.anchor) === 1 ? ref.height : ref.height - oy),
  };
}

/**
 * Najmniejsza ramka od `start` (co `step`), przy której `overflows` zwraca false, najwyżej `max`.
 * Pionowo: gdy kolumny wystają poza okno, ramka rośnie w dół, żeby zmieściły się w nim.
 */
export function fitFrame(start: number, max: number, step: number, overflows: (h: number) => boolean): number {
  let h = start;
  while (h < max && overflows(h)) h = Math.min(max, h + step);
  return h;
}

export function panelStyle(s: PanelSettings, m: PanelMeasure): Record<string, string> {
  const ref = refRect(s, m);
  const col = anchorCol(s.anchor);
  const row = anchorRow(s.anchor);
  const vertical = s.orientation === "vertical";
  let { ox, oy } = edgeOffsets(s, ref);
  const { availW, availH } = frameLimits(s, m);
  const wanted = toPx(s.maxSize, s.maxUnit, vertical ? ref.height : ref.width);
  const frame = Math.round(Math.max(MIN_FRAME, Math.min(wanted, vertical ? availH : availW)));
  // Przy środku przesunięcie najwyżej o połowę wolnego miejsca (rozmiar w drugiej osi nieznany: połowa okna).
  if (col === 1) ox = Math.round(clamp(ox, -(ref.width - (vertical ? 0 : frame)) / 2, (ref.width - (vertical ? 0 : frame)) / 2));
  if (row === 1) oy = Math.round(clamp(oy, -(ref.height - (vertical ? frame : 0)) / 2, (ref.height - (vertical ? frame : 0)) / 2));

  const css: Record<string, string> = {
    position: "fixed",
    display: "flex",
    "flex-wrap": "wrap",
    gap: `${s.gap}px`,
    // Odstęp dla miejsca na przełącznik pokaż/ukryj (CSS panelu).
    "--pp-gap": `${s.gap}px`,
    "flex-direction": vertical ? "column" : "row",
    // Pionowo każda kolumna to osobna linia: stretch wyrównuje przyciski do najszerszego w kolumnie.
    "align-items": vertical ? "stretch" : "flex-start",
  };
  // Przyciski dociągnięte do strony wyrównania: wolne miejsce w ramce zostaje po przeciwnej
  // stronie (przy środku po obu). Oś główna: poziomo kolumna wyrównania, pionowo wiersz;
  // druga oś (rzędy albo kolumny): odwrotnie.
  const flex = (p: number) => (p === 0 ? "flex-start" : p === 1 ? "center" : "flex-end");
  css["justify-content"] = flex(vertical ? row : col);
  css["align-content"] = flex(vertical ? col : row);
  const shift = [col === 1 ? "-50%" : "0", row === 1 ? "-50%" : "0"];
  if (col === 0) css.left = `${Math.round(ref.left + ox)}px`;
  else if (col === 2) css.right = `${Math.round(m.view.width - (ref.left + ref.width) + ox)}px`;
  else css.left = `${Math.round(ref.left + ref.width / 2 + ox)}px`;
  if (row === 0) css.top = `${Math.round(ref.top + oy)}px`;
  else if (row === 2) css.bottom = `${Math.round(m.view.height - (ref.top + ref.height) + oy)}px`;
  else css.top = `${Math.round(ref.top + ref.height / 2 + oy)}px`;
  if (shift[0] !== "0" || shift[1] !== "0") css.transform = `translate(${shift[0]}, ${shift[1]})`;
  // Stała ramka w osi układu: przyciski zawijają się w niej (poziomo do kolejnych rzędów, pionowo do kolumn).
  if (vertical) {
    css.height = `${frame}px`;
    css["max-width"] = `${Math.round(availW)}px`;
  } else css.width = `${frame}px`;
  return css;
}

/** Po przesunięciu panelu myszą: najbliższe wyrównanie (trzecie części okna odniesienia) i odsunięcia w px. */
export function anchorFromRect(rect: Rect, ref: Rect): { anchor: Anchor; offX: number; offY: number } {
  const third = (v: number, start: number, size: number): 0 | 1 | 2 => {
    const t = (v - start) / Math.max(1, size);
    return t < 1 / 3 ? 0 : t > 2 / 3 ? 2 : 1;
  };
  const col = third(rect.left + rect.width / 2, ref.left, ref.width);
  const row = third(rect.top + rect.height / 2, ref.top, ref.height);
  const offX = col === 0 ? rect.left - ref.left : col === 2 ? ref.left + ref.width - (rect.left + rect.width) : rect.left + rect.width / 2 - (ref.left + ref.width / 2);
  const offY = row === 0 ? rect.top - ref.top : row === 2 ? ref.top + ref.height - (rect.top + rect.height) : rect.top + rect.height / 2 - (ref.top + ref.height / 2);
  return { anchor: anchorOf(col, row), offX: Math.round(offX), offY: Math.round(offY) };
}

/** Rozmiar ramki po przeciągnięciu uchwytu (px) przeliczony na jednostkę z ustawień. */
export function sizeFromPx(px: number, s: PanelSettings, ref: Rect): number {
  const full = s.orientation === "vertical" ? ref.height : ref.width;
  return s.maxUnit === "%" ? Math.round((px / Math.max(1, full)) * 1000) / 10 : Math.round(px);
}

/** Grubość widocznej ramki okien klienta w aktualnym motywie (z `::after` dowolnego okna klienta). */
export function frameOf(doc: Document): number {
  const win = doc.querySelector(".managed-panel:not(.pp-pop)");
  const cs = win ? doc.defaultView?.getComputedStyle(win, "::after") : null;
  return frameInset(cs ? { content: cs.content, top: cs.top } : null);
}

