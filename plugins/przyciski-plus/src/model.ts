export const CONFIG_VERSION = 1;

import { sanitizeColor, type TextTone } from "./colors";
import { anchorOf, offBounds, type Anchor, type SizeUnit } from "../../../shared/placement";

export type { Anchor, SizeUnit };

export interface PanelSettings {
  /** Względem czego liczymy położenie: okna gry (tekst gry) albo całej przeglądarki. */
  mode: "game" | "browser";
  /** Wyrównanie jak na klawiaturze numerycznej (7 = lewy górny róg, 5 = środek). */
  anchor: Anchor;
  offX: number;
  offXUnit: SizeUnit;
  offY: number;
  offYUnit: SizeUnit;
  orientation: "horizontal" | "vertical";
  /** Szerokość panelu (poziomo) albo wysokość (pionowo); przyciski zawijają się w tej ramce. */
  maxSize: number;
  maxUnit: SizeUnit;
  gap: number;
  /** Domyślny kolor przycisków ("" = z motywu). */
  buttonColor: string;
  /** Z której strony panelu otwiera się okienko kategorii. */
  popupSide: PopupSide;
}

export type PopupSide = "below" | "above" | "right" | "left";
export const POPUP_SIDES: { value: PopupSide; label: string }[] = [
  { value: "below", label: "Pod panelem" },
  { value: "above", label: "Nad panelem" },
  { value: "right", label: "Z prawej strony panelu" },
  { value: "left", label: "Z lewej strony panelu" },
];
export interface MainButton {
  id: string;
  label: string;
  kind: "command" | "category";
  command: string;
  categoryId: string;
  color: string;
  /** Kolor tekstu: "" automatycznie, albo ręcznie jasny/ciemny. */
  textTone: TextTone;
}
export interface CatButton {
  id: string;
  label: string;
  command: string;
  color: string;
  textTone: TextTone;
}
export interface Section {
  id: string;
  title: string;
  buttons: CatButton[];
}
export interface Category {
  id: string;
  title: string;
  sections: Section[];
}
export interface Config {
  settings: PanelSettings;
  buttons: MainButton[];
  categories: Category[];
}

export const DEFAULT_SETTINGS: PanelSettings = {
  mode: "game",
  anchor: 7,
  offX: 8,
  offXUnit: "px",
  offY: 8,
  offYUnit: "px",
  orientation: "horizontal",
  maxSize: 100,
  maxUnit: "%",
  gap: 4,
  buttonColor: "",
  popupSide: "below",
};

export const MAX_PX = 6000;
export const maxBounds = (unit: SizeUnit) => (unit === "%" ? { min: 5, max: 100, step: 5 } : { min: 10, max: MAX_PX, step: 10 });

export const DEFAULT_CONFIG: Config = { settings: DEFAULT_SETTINGS, buttons: [], categories: [] };

let counter = 0;
export function newId(): string {
  counter += 1;
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + counter.toString(36);
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** Wartość z przycięciem do granic; procenty z jednym miejscem po przecinku, reszta w całościach. */
const numU = (v: unknown, min: number, max: number, def: number, u: SizeUnit): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) return def;
  const k = u === "%" ? 10 : 1;
  return Math.min(max, Math.max(min, Math.round(v * k) / k));
};
const tone = (v: unknown): TextTone => (v === "light" || v === "dark" ? v : "");
const text = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown, min: number, max: number, def: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def;

/** Zwraca id, które nie wystąpiło jeszcze w `seen`. */
function uniqueId(raw: unknown, seen: Set<string>): string {
  let id = typeof raw === "string" && raw ? raw.slice(0, 40) : newId();
  while (seen.has(id)) id = newId();
  seen.add(id);
  return id;
}

const LEGACY_CORNER: Record<string, Anchor> = { tl: 7, tr: 9, bl: 1, br: 3 };
const unit = (v: unknown, def: SizeUnit): SizeUnit => (v === "px" || v === "%" ? v : def);

export function sanitizeSettings(raw: unknown): PanelSettings {
  const r = obj(raw);
  const d = DEFAULT_SETTINGS;
  // Starszy zapis: róg + marginesy w px (liczone od przeglądarki).
  const legacy = typeof r.corner === "string" && r.anchor === undefined;
  const mode = legacy ? "browser" : r.mode === "browser" || r.mode === "game" ? r.mode : d.mode;
  const anchor: Anchor = legacy
    ? (LEGACY_CORNER[r.corner as string] ?? d.anchor)
    : ((typeof r.anchor === "number" && r.anchor >= 1 && r.anchor <= 9 ? Math.round(r.anchor) : d.anchor) as Anchor);
  const offXUnit = unit(r.offXUnit, "px");
  const offYUnit = unit(r.offYUnit, "px");
  const ox = offBounds(offXUnit);
  const oy = offBounds(offYUnit);
  const maxUnit = unit(r.maxUnit, d.maxUnit);
  const mb = maxBounds(maxUnit);
  return {
    mode,
    anchor,
    offX: numU(legacy ? r.marginX : r.offX, ox.min, ox.max, d.offX, offXUnit),
    offXUnit,
    offY: numU(legacy ? r.marginY : r.offY, oy.min, oy.max, d.offY, offYUnit),
    offYUnit,
    orientation: r.orientation === "vertical" || r.orientation === "horizontal" ? r.orientation : d.orientation,
    maxUnit,
    maxSize: numU(r.maxSize, mb.min, mb.max, d.maxSize, maxUnit),
    gap: num(r.gap, 0, 50, d.gap),
    buttonColor: sanitizeColor(r.buttonColor),
    popupSide: POPUP_SIDES.some((x) => x.value === r.popupSide) ? (r.popupSide as PopupSide) : d.popupSide,
  };
}

export { anchorOf };

export function sanitizeConfig(raw: unknown): Config {
  const r = obj(raw);
  const mainIds = new Set<string>();
  const buttons: MainButton[] = arr(r.buttons).map((b) => {
    const o = obj(b);
    return {
      id: uniqueId(o.id, mainIds),
      label: text(o.label, 80),
      kind: o.kind === "category" ? "category" : "command",
      command: text(o.command, 500),
      categoryId: text(o.categoryId, 40),
      color: sanitizeColor(o.color),
      textTone: tone(o.textTone),
    };
  });
  const catIds = new Set<string>();
  const innerIds = new Set<string>();
  const categories: Category[] = arr(r.categories).map((c) => {
    const o = obj(c);
    return {
      id: uniqueId(o.id, catIds),
      title: text(o.title, 80),
      sections: arr(o.sections).map((s) => {
        const so = obj(s);
        return {
          id: uniqueId(so.id, innerIds),
          title: text(so.title, 80),
          buttons: arr(so.buttons).map((b) => {
            const bo = obj(b);
            return { id: uniqueId(bo.id, innerIds), label: text(bo.label, 80), command: text(bo.command, 500), color: sanitizeColor(bo.color), textTone: tone(bo.textTone) };
          }),
        };
      }),
    };
  });
  return { settings: sanitizeSettings(r.settings), buttons, categories };
}
