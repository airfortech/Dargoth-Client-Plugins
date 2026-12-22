import type { Rect } from "../../../shared/placement";
import { anchorCol, anchorRow, measure } from "../../../shared/placement";
import { frameOf, refRect } from "./layout";
import type { Category, PopupSide } from "./model";
import { applyButtonColor, themeReader } from "./panel";
import { PANEL_ID, POPOVERS_ID } from "./panelCss";
import { moveItem } from "./reorder";
import type { Store } from "./store";

const GAP = 6;
const MARGIN = 4;

/**
 * Miejsce okienka: zawsze ta sama strona panelu (z ustawień), niezależnie od klikniętego
 * przycisku. Pod / nad panelem okienko przylega do lewej krawędzi panelu (do prawej, gdy
 * panel jest wyrównany do prawej), z boku do górnej (do dolnej, gdy panel jest na dole).
 * Strona nie przeskakuje, gdy brak miejsca: okienko jest tylko dosuwane do krawędzi
 * `bounds` — okna gry (panel względem okna gry) albo przeglądarki.
 */
export function popoverPosition(
  panel: Rect,
  size: { width: number; height: number },
  bounds: Rect,
  side: PopupSide,
  alignRight: boolean,
  alignBottom: boolean,
): { left: number; top: number } {
  let left: number;
  let top: number;
  if (side === "below" || side === "above") {
    top = side === "below" ? panel.top + panel.height + GAP : panel.top - GAP - size.height;
    left = alignRight ? panel.left + panel.width - size.width : panel.left;
  } else {
    left = side === "right" ? panel.left + panel.width + GAP : panel.left - GAP - size.width;
    top = alignBottom ? panel.top + panel.height - size.height : panel.top;
  }
  // Margines od krawędzi okna nie odsuwa okienka od krawędzi panelu, do której jest wyrównane
  // (panel może leżeć bliżej krawędzi okna niż margines).
  const vertSide = side === "left" || side === "right";
  const lo = (start: number, edge: number | null) => (edge === null ? start + MARGIN : Math.min(start + MARGIN, edge));
  const hi = (start: number, full: number, size: number, edge: number | null) =>
    edge === null ? start + full - size - MARGIN : Math.max(start + full - size - MARGIN, edge - size);
  const clamp = (v: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, v)));
  const alignX = vertSide ? null : alignRight ? null : panel.left;
  const alignXEnd = vertSide ? null : alignRight ? panel.left + panel.width : null;
  const alignY = vertSide ? (alignBottom ? null : panel.top) : null;
  const alignYEnd = vertSide ? (alignBottom ? panel.top + panel.height : null) : null;
  return {
    left: clamp(left, lo(bounds.left, alignX), hi(bounds.left, bounds.width, size.width, alignXEnd)),
    top: clamp(top, lo(bounds.top, alignY), hi(bounds.top, bounds.height, size.height, alignYEnd)),
  };
}

const MAX_WIDTH = 560;
const MIN_WIDTH = 120;
const MIN_HEIGHT = 80;

/**
 * Największy rozmiar okienka, żeby nie nachodziło na panel i nie odsuwało się od krawędzi
 * panelu, do której jest wyrównane:
 * - w osi strony: tyle miejsca, ile jest po wybranej stronie panelu (do krawędzi okna),
 * - w drugiej osi: od krawędzi wyrównania (góra albo dół panelu, lewa albo prawa) do
 *   przeciwnej krawędzi okna; nadmiar treści się przewija.
 * Okno to okno gry albo przeglądarka. Szerokość najwyżej 560 px.
 */
export function popoverLimits(bounds: Rect, panel: Rect, side: PopupSide, alignRight: boolean, alignBottom: boolean): { maxWidth: number; maxHeight: number } {
  const right = bounds.left + bounds.width;
  const bottom = bounds.top + bounds.height;
  const horizontalSide = side === "left" || side === "right";
  const w = horizontalSide
    ? sideSpace(bounds, panel, side)
    : alignRight
      ? panel.left + panel.width - bounds.left - MARGIN
      : right - panel.left - MARGIN;
  const h = horizontalSide
    ? alignBottom
      ? panel.top + panel.height - bounds.top - MARGIN
      : bottom - panel.top - MARGIN
    : sideSpace(bounds, panel, side);
  return {
    maxWidth: Math.floor(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, w, bounds.width - 2 * MARGIN))),
    maxHeight: Math.floor(Math.max(MIN_HEIGHT, Math.min(h, bounds.height - 2 * MARGIN))),
  };
}

const OPPOSITE: Record<PopupSide, PopupSide> = { left: "right", right: "left", above: "below", below: "above" };

/** Miejsce po danej stronie panelu w oknie odniesienia (w osi tej strony). */
function sideSpace(bounds: Rect, panel: Rect, side: PopupSide): number {
  if (side === "left") return panel.left - bounds.left - GAP - MARGIN;
  if (side === "right") return bounds.left + bounds.width - (panel.left + panel.width) - GAP - MARGIN;
  if (side === "above") return panel.top - bounds.top - GAP - MARGIN;
  return bounds.top + bounds.height - (panel.top + panel.height) - GAP - MARGIN;
}

/**
 * Strona, po której stanie okienko: wybrana, a przeciwna tylko wtedy, gdy po wybranej
 * nie zmieści się nawet najwęższe okienko (a po przeciwnej tak). Inaczej nachodziłoby na panel.
 */
export function effectiveSide(bounds: Rect, panel: Rect, side: PopupSide): PopupSide {
  const min = side === "left" || side === "right" ? MIN_WIDTH : MIN_HEIGHT;
  if (sideSpace(bounds, panel, side) >= min) return side;
  return sideSpace(bounds, panel, OPPOSITE[side]) >= min ? OPPOSITE[side] : side;
}

/** Prostokąt powiększony o `f` z każdej strony (panel razem z ramką okienka motywu). */
export function expandRect(r: Rect, f: number): Rect {
  return { left: r.left - f, top: r.top - f, width: r.width + 2 * f, height: r.height + 2 * f };
}

export interface CategoryPopovers {
  toggle(categoryId: string, buttonId: string): void;
  isOpen(categoryId: string): boolean;
  reposition(): void;
  destroy(): void;
}

/** Okienka kategorii: własne, przy przycisku, w stylu przycisków. Zamyka je ✕ albo ponowny klik przycisku. */
export function createCategoryPopovers(doc: Document, store: Store, runCommand: (cmd: string) => void, onToggle: () => void): CategoryPopovers {
  doc.getElementById(POPOVERS_ID)?.remove();
  const layer = doc.createElement("div");
  layer.id = POPOVERS_ID;
  doc.body.appendChild(layer);

  const open = new Map<string, { el: HTMLElement; buttonId: string }>();
  let drag: { sec: string; i: number } | null = null;

  const close = (categoryId: string) => {
    open.get(categoryId)?.el.remove();
    open.delete(categoryId);
  };

  const fill = (el: HTMLElement, cat: Category) => {
    const config = store.get();
    const read = themeReader(doc);
    const edit = store.editMode;
    el.replaceChildren();

    // Nagłówek i tytuł na klasach okien klienta: motyw daje im tło, romb i czcionkę jak w oknie Atlasu.
    const head = doc.createElement("div");
    head.className = "pp-pop-head managed-panel__header";
    const title = doc.createElement("span");
    title.className = "pp-pop-title managed-panel__title";
    title.textContent = cat.title || "Kategoria";
    const x = doc.createElement("button");
    x.type = "button";
    x.className = "pp-pop-close";
    x.textContent = "✕";
    x.title = "Zamknij";
    x.setAttribute("aria-label", "Zamknij");
    x.addEventListener("click", () => {
      close(cat.id);
      onToggle();
    });
    head.append(title, x);
    el.appendChild(head);
    const body = doc.createElement("div");
    body.className = "pp-pop-body";
    el.appendChild(body);

    // Sekcje bez przycisków nie pokazują się (sam nagłówek nic nie daje).
    const sections = cat.sections.filter((s) => s.buttons.length > 0);
    if (sections.length === 0) {
      const empty = doc.createElement("div");
      empty.className = "pp-pop-empty";
      empty.textContent = "Brak przycisków. Dodaj je w oknie Przyciski+.";
      body.appendChild(empty);
    }
    for (const sec of sections) {
      const box = doc.createElement("div");
      box.className = "pp-pop-sec";
      if (sec.title) {
        const t = doc.createElement("div");
        t.className = "pp-pop-sec-title";
        t.textContent = sec.title;
        box.appendChild(t);
      }
      const row = doc.createElement("div");
      row.className = "pp-pop-row";
      sec.buttons.forEach((b, i) => {
        const btn = doc.createElement("button");
        btn.type = "button";
        btn.className = "pp-btn";
        btn.textContent = b.label || "(bez nazwy)";
        btn.title = b.command;
        applyButtonColor(btn, [b.color, config.settings.buttonColor], read);
        btn.addEventListener("click", () => {
          if (store.editMode) return;
          const cmd = b.command.trim();
          if (cmd) runCommand(cmd);
        });
        if (edit) {
          btn.draggable = true;
          btn.addEventListener("dragstart", (e) => {
            drag = { sec: sec.id, i };
            (e as DragEvent).dataTransfer?.setData("text/plain", String(i));
          });
          btn.addEventListener("dragover", (e) => {
            e.preventDefault();
            btn.classList.add("pp-over");
          });
          btn.addEventListener("dragleave", () => btn.classList.remove("pp-over"));
          btn.addEventListener("drop", (e) => {
            e.preventDefault();
            btn.classList.remove("pp-over");
            const d = drag;
            drag = null;
            if (!d || d.sec !== sec.id || d.i === i) return;
            store.update((c) => ({
              ...c,
              categories: c.categories.map((k) =>
                k.id !== cat.id ? k : { ...k, sections: k.sections.map((s) => (s.id !== sec.id ? s : { ...s, buttons: moveItem(s.buttons, d.i, i) })) },
              ),
            }));
          });
        }
        row.appendChild(btn);
      });
      box.appendChild(row);
      body.appendChild(box);
    }
  };

  const reposition = () => {
    const s = store.get().settings;
    const panelEl = doc.getElementById(PANEL_ID);
    if (!panelEl) return;
    // Okienko mieści się w oknie odniesienia panelu: oknie gry albo przeglądarce.
    const bounds = refRect(s, measure(doc));
    const r0 = panelEl.getBoundingClientRect();
    // Okienko stoi tak, żeby jego widoczna ramka (w Kuźni 4 px w głąb) była równo z przyciskami:
    // liczymy od panelu powiększonego o tę ramkę.
    const pr = expandRect({ left: r0.left, top: r0.top, width: r0.width, height: r0.height }, frameOf(doc));
    const side = effectiveSide(bounds, pr, s.popupSide);
    const alignRight = anchorCol(s.anchor) === 2;
    const alignBottom = anchorRow(s.anchor) === 2;
    const lim = popoverLimits(bounds, pr, side, alignRight, alignBottom);
    for (const { el } of open.values()) {
      el.style.maxWidth = `${lim.maxWidth}px`;
      el.style.maxHeight = `${lim.maxHeight}px`;
      const r = el.getBoundingClientRect();
      const p = popoverPosition(
        { left: pr.left, top: pr.top, width: pr.width, height: pr.height },
        { width: r.width, height: r.height },
        bounds,
        side,
        alignRight,
        alignBottom,
      );
      el.style.left = `${p.left}px`;
      el.style.top = `${p.top}px`;
    }
  };

  const sync = () => {
    const config = store.get();
    if (store.editMode) layer.setAttribute("data-edit", "");
    else layer.removeAttribute("data-edit");
    for (const [id, { el, buttonId }] of open) {
      const cat = config.categories.find((c) => c.id === id);
      const btn = config.buttons.find((b) => b.id === buttonId);
      if (!cat || !btn || btn.kind !== "category" || btn.categoryId !== id) close(id);
      else fill(el, cat);
    }
  };
  const off = store.subscribe(sync);

  return {
    toggle(categoryId, buttonId) {
      if (open.has(categoryId)) {
        close(categoryId);
      } else {
        // Jedno okienko naraz: otwarcie kategorii zamyka poprzednią.
        for (const id of [...open.keys()]) close(id);
        const cat = store.get().categories.find((c) => c.id === categoryId);
        if (!cat) return;
        const el = doc.createElement("div");
        // Klasy okien klienta: ramka, płyta i cień z motywu (jak okno Atlasu).
        el.className = "pp-pop managed-panel floating-panel";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", cat.title || "Kategoria");
        layer.appendChild(el);
        open.set(categoryId, { el, buttonId });
        fill(el, cat);
      }
      onToggle();
      reposition();
    },
    isOpen: (id) => open.has(id),
    reposition,
    destroy() {
      off();
      open.clear();
      layer.remove();
    },
  };
}
