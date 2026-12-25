import type { TransportKind } from "./connections";

export interface Pt {
  x: number;
  y: number;
}

/**
 * Łuk z `a` do `b` (ścieżka SVG). Punkt kontrolny jest odsunięty prostopadle;
 * statki wyginają się mocniej niż dyliżanse. Krzywa jest ta sama w obie strony
 * (kolejność ustala `keyA < keyB`), więc połączenie tam i z powrotem to jeden łuk.
 */
export function arcPath(a: Pt, b: Pt, kind: TransportKind, keyA: string, keyB: string): string {
  const [p, q] = keyA < keyB ? [a, b] : [b, a];
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const k = kind === "ship" ? 0.22 : 0.09;
  const cx = (p.x + q.x) / 2 - dy * k;
  const cy = (p.y + q.y) / 2 + dx * k;
  return `M${r(a.x)},${r(a.y)} Q${r(cx)},${r(cy)} ${r(b.x)},${r(b.y)}`;
}

const r = (v: number) => Math.round(v * 10) / 10;

/** Widok mapy: skala i przesunięcie warstwy mapy w oknie. */
export interface View {
  scale: number;
  tx: number;
  ty: number;
}

export interface Box {
  w: number;
  h: number;
}

/** Skala, przy której cała mapa mieści się w oknie. */
export function fitScale(stage: Box, map: Box): number {
  if (stage.w <= 0 || stage.h <= 0) return 1;
  return Math.min(stage.w / map.w, stage.h / map.h);
}

/** Skala, przy której mapa wypełnia całe okno (bez pasów; część mapy wychodzi poza okno). */
export function coverScale(stage: Box, map: Box): number {
  if (stage.w <= 0 || stage.h <= 0) return 1;
  return Math.min(fitScale(stage, map) * MAX_ZOOM, Math.max(stage.w / map.w, stage.h / map.h));
}

/** Największe przybliżenie względem dopasowania. */
export const MAX_ZOOM = 6;

/**
 * Przycina skalę i przesunięcie: nie mniej niż dopasowanie, nie więcej niż MAX_ZOOM;
 * mniejsza od okna mapa jest wyśrodkowana, większa nie odsłania pustego tła.
 */
export function clampView(v: View, stage: Box, map: Box): View {
  const fit = fitScale(stage, map);
  const scale = Math.min(fit * MAX_ZOOM, Math.max(fit, v.scale));
  const w = map.w * scale;
  const h = map.h * scale;
  const tx = w <= stage.w ? (stage.w - w) / 2 : Math.min(0, Math.max(stage.w - w, v.tx));
  const ty = h <= stage.h ? (stage.h - h) / 2 : Math.min(0, Math.max(stage.h - h, v.ty));
  return { scale, tx, ty };
}

/** Przybliża o `factor` tak, żeby punkt okna (px, py) został w miejscu. */
export function zoomAt(v: View, px: number, py: number, factor: number, stage: Box, map: Box): View {
  const fit = fitScale(stage, map);
  const scale = Math.min(fit * MAX_ZOOM, Math.max(fit, v.scale * factor));
  const f = scale / v.scale;
  return clampView({ scale, tx: px - (px - v.tx) * f, ty: py - (py - v.ty) * f }, stage, map);
}

/** Punkt okna -> punkt grafiki mapy. */
export function toMap(v: View, px: number, py: number): Pt {
  return { x: (px - v.tx) / v.scale, y: (py - v.ty) / v.scale };
}

/** Widok, w którym punkt mapy `p` jest na środku okna przy danej skali. */
export function centerOn(p: Pt, scale: number, stage: Box, map: Box): View {
  return clampView({ scale, tx: stage.w / 2 - p.x * scale, ty: stage.h / 2 - p.y * scale }, stage, map);
}
