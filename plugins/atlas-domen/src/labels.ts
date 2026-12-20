// Położenie napisu względem kropki miasta, jak na klawiaturze numerycznej:
//   7 8 9
//   4 · 6      (5 = kropka, czyli „automatycznie”)
//   1 2 3
export type LabelPos = 1 | 2 | 3 | 4 | 6 | 7 | 8 | 9;

/** Kolejność prób przy rozmieszczaniu automatycznym (najpierw z prawej). */
export const LABEL_ORDER: LabelPos[] = [6, 4, 9, 3, 7, 1, 8, 2];

export type Anchor = "start" | "middle" | "end";

export interface LabelGeom {
  /** Początek tekstu względem środka kropki, w pikselach ekranu; y to linia bazowa. */
  x: number;
  y: number;
  anchor: Anchor;
}

const GEOM: Record<LabelPos, LabelGeom> = {
  6: { x: 11, y: 4.5, anchor: "start" },
  4: { x: -11, y: 4.5, anchor: "end" },
  9: { x: 6, y: -8, anchor: "start" },
  7: { x: -6, y: -8, anchor: "end" },
  3: { x: 6, y: 17, anchor: "start" },
  1: { x: -6, y: 17, anchor: "end" },
  8: { x: 0, y: -10, anchor: "middle" },
  2: { x: 0, y: 19, anchor: "middle" },
};

export function labelGeom(pos: LabelPos): LabelGeom {
  return GEOM[pos];
}

export function isLabelPos(v: unknown): v is LabelPos {
  return typeof v === "number" && v >= 1 && v <= 9 && v !== 5 && Number.isInteger(v);
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Prostokąt napisu o szerokości `w` i wysokości czcionki `h` względem kropki. */
export function labelBox(pos: LabelPos, w: number, h = 13): Box {
  const g = GEOM[pos];
  const x0 = g.anchor === "start" ? g.x : g.anchor === "end" ? g.x - w : g.x - w / 2;
  return { x0, y0: g.y - h * 0.8, x1: x0 + w, y1: g.y + h * 0.25 };
}

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

const shift = (b: Box, x: number, y: number): Box => ({ x0: b.x0 + x, y0: b.y0 + y, x1: b.x1 + x, y1: b.y1 + y });

export interface LabelItem {
  id: string;
  /** Środek kropki w pikselach ekranu. */
  x: number;
  y: number;
  /** Szerokość napisu w pikselach ekranu. */
  w: number;
  h?: number;
  /** Położenie ustawione przez gracza (nie zmienia się). */
  fixed?: LabelPos;
  /** Większa liczba = wcześniej wybiera miejsce. */
  priority?: number;
}

/**
 * Rozmieszcza napisy tak, żeby jak najmniej nachodziły na siebie, na kropki
 * i poza obszar `bounds`. Zachłannie: najpierw napisy ustawione przez gracza,
 * potem według priorytetu; każdy bierze pozycję o najmniejszym koszcie.
 */
export function autoPlace(items: LabelItem[], bounds?: { w: number; h: number }, dotR = 7): Map<string, LabelPos> {
  const dots = items.map((it) => ({ id: it.id, box: { x0: it.x - dotR, y0: it.y - dotR, x1: it.x + dotR, y1: it.y + dotR } }));
  const order = [...items].sort(
    (a, b) => Number(!!b.fixed) - Number(!!a.fixed) || (b.priority ?? 0) - (a.priority ?? 0) || a.x - b.x || a.y - b.y,
  );
  const placed: Box[] = [];
  const out = new Map<string, LabelPos>();
  for (const it of order) {
    const options = it.fixed ? [it.fixed] : LABEL_ORDER;
    let best: { pos: LabelPos; box: Box; cost: number } | null = null;
    for (let rank = 0; rank < options.length; rank++) {
      const pos = options[rank];
      const box = shift(labelBox(pos, it.w, it.h), it.x, it.y);
      let cost = rank * 0.5;
      for (const p of placed) cost += overlap(box, p) * 3;
      for (const d of dots) if (d.id !== it.id) cost += overlap(box, d.box) * 2;
      if (bounds) {
        const area = (box.x1 - box.x0) * (box.y1 - box.y0);
        const inside = overlap(box, { x0: 0, y0: 0, x1: bounds.w, y1: bounds.h });
        cost += (area - inside) * 2;
      }
      if (!best || cost < best.cost) best = { pos, box, cost };
    }
    out.set(it.id, best!.pos);
    placed.push(best!.box);
  }
  return out;
}

export type LabelOverrides = Record<string, LabelPos>;

/** Pilnuje kształtu ustawień napisów z pamięci: znane id i pozycja 1–9 bez 5. */
export function sanitizeLabels(raw: unknown, knownIds: Set<string>): LabelOverrides {
  const out: LabelOverrides = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) if (knownIds.has(id) && isLabelPos(v)) out[id] = v;
  return out;
}
