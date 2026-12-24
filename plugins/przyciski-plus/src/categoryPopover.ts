import type { Rect } from "../../../shared/placement";
import { anchorCol, anchorRow, measure } from "../../../shared/placement";
import { frameOf, refRect } from "./layout";
import type { Category, Config, PanelSettings, PopupSide } from "./model";
import { clearPlaceholder, endDrag, phIndex, placeholder, startDrag, track } from "./dnd";
import type { EditTarget } from "./buttonEditor";
import * as ops from "./editorOps";
import { newId } from "./model";
import { addPen, applyButtonColor, onContextMenu, themeReader } from "./panel";
import { PANEL_ID, POPOVERS_ID } from "./panelCss";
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

/**
 * Obrys przycisków panelu (z przełącznikiem), bez narzędzi trybu edycji. Ramka panelu bywa dużo
 * większa od przycisków (np. poziomo na całą szerokość okna gry), a okienko ma stać przy przyciskach.
 */
export function contentRect(panel: Element): Rect {
  const items = Array.from(panel.querySelectorAll(":scope > .pp-btn, :scope > .pp-toggle, :scope > .pp-hint")).map((e) => e.getBoundingClientRect());
  const r0 = panel.getBoundingClientRect();
  if (items.length === 0) return { left: r0.left, top: r0.top, width: r0.width, height: r0.height };
  const left = Math.min(...items.map((r) => r.left));
  const top = Math.min(...items.map((r) => r.top));
  const right = Math.max(...items.map((r) => r.left + r.width));
  const bottom = Math.max(...items.map((r) => r.top + r.height));
  return { left, top, width: right - left, height: bottom - top };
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
/**
 * Strona okienka przed sprawdzeniem miejsca. Poziomo zawsze pod panelem albo nad nim (nad, gdy
 * panel jest wyrównany do dołu); pionowo strona wybrana w ustawieniach.
 */
export function preferredSide(s: PanelSettings): PopupSide {
  if (s.orientation === "horizontal") return anchorRow(s.anchor) === 2 ? "above" : "below";
  return s.popupSide;
}

export function effectiveSide(bounds: Rect, panel: Rect, side: PopupSide): PopupSide {
  const min = side === "left" || side === "right" ? MIN_WIDTH : MIN_HEIGHT;
  if (sideSpace(bounds, panel, side) >= min) return side;
  if (sideSpace(bounds, panel, OPPOSITE[side]) >= min) return OPPOSITE[side];
  // Po żadnej z dwóch stron nie ma miejsca (np. z boku panelu poziomego na całą szerokość okna):
  // okienko idzie w drugiej osi, tam gdzie jest więcej miejsca.
  const cross: PopupSide[] = side === "left" || side === "right" ? ["below", "above"] : ["right", "left"];
  const crossMin = side === "left" || side === "right" ? MIN_HEIGHT : MIN_WIDTH;
  const best = cross.reduce((a, b) => (sideSpace(bounds, panel, b) > sideSpace(bounds, panel, a) ? b : a));
  return sideSpace(bounds, panel, best) >= crossMin ? best : side;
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
export function createCategoryPopovers(
  doc: Document,
  store: Store,
  runCommand: (cmd: string) => void,
  onToggle: () => void,
  editButton: (t: EditTarget) => void,
  buttonMenu?: (t: EditTarget, x: number, y: number) => void,
  sectionMenu?: (catId: string, secId: string, x: number, y: number) => void,
): CategoryPopovers {
  doc.getElementById(POPOVERS_ID)?.remove();
  const layer = doc.createElement("div");
  layer.id = POPOVERS_ID;
  doc.body.appendChild(layer);

  const open = new Map<string, { el: HTMLElement; buttonId: string }>();

  const close = (categoryId: string) => {
    open.get(categoryId)?.el.remove();
    open.delete(categoryId);
  };

  /** Pole tekstowe trybu edycji: zapis po zmianie (wyjście z pola albo Enter). */
  const textInput = (cls: string, value: string, placeholder: string, onCommit: (v: string) => void): HTMLInputElement => {
    const input = doc.createElement("input");
    input.type = "text";
    input.className = `${cls} popup-input popup-input--control`;
    input.value = value;
    input.placeholder = placeholder;
    input.addEventListener("change", () => onCommit(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") input.blur();
    });
    return input;
  };
  const smallBtn = (cls: string, label: string, title: string, onClick: () => void): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = `pp-tool ${cls}`;
    b.textContent = label;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", onClick);
    return b;
  };
  /**
   * Czy przeciągany przycisk może trafić do okienka: przycisk z okienka albo przycisk panelu
   * z komendą (przycisk otwierający kategorię nie).
   */
  const canDrop = (): boolean => {
    const d = store.drag;
    if (!d) return false;
    if (d.kind === "section") return false;
    return d.kind === "cat" || store.get().buttons.find((b) => b.id === d.id)?.kind === "command";
  };
  /** Zmiana po upuszczeniu: upuszczony element rysuje się z rozbłyskiem. */
  const commit = (id: string, fn: (c: Config) => Config) => {
    store.drag = null;
    endDrag(doc);
    store.landed = id;
    store.update(fn);
    store.landed = null;
  };

  /**
   * Przeciąganie nad okienkiem: znacznik pokazuje miejsce przycisku (w sekcji pod wskaźnikiem)
   * albo sekcji (między sekcjami). Przycisk, który nie może tu trafić, nie dostaje znacznika.
   */
  const attachDnd = (el: HTMLElement, catId: string) => {
    el.addEventListener("dragover", (e) => {
      const d = store.drag;
      if (!store.editMode || !d) return;
      const t = e.target as Element;
      const body = el.querySelector<HTMLElement>(".pp-pop-body");
      if (!body) return;
      if (d.kind === "section") {
        if (d.catId !== catId) return clearPlaceholder(doc);
        e.preventDefault();
        track(doc, { container: body, sel: ".pp-pop-sec", axis: "y", kind: "sec", endBefore: body.querySelector(":scope > .pp-sec-new") }, t, e.clientX, e.clientY);
        return;
      }
      if (!canDrop()) return clearPlaceholder(doc);
      e.preventDefault();
      const row = t.closest<HTMLElement>(".pp-pop-row") ?? t.closest(".pp-pop-sec")?.querySelector<HTMLElement>(".pp-pop-row");
      if (row) track(doc, { container: row, sel: ".pp-btn", axis: "x", kind: "btn" }, t, e.clientX, e.clientY);
    });
    el.addEventListener("drop", (e) => {
      const d = store.drag;
      if (!store.editMode || !d) return;
      e.preventDefault();
      const t = e.target as Element;
      const cat = store.get().categories.find((c) => c.id === catId);
      const body = el.querySelector<HTMLElement>(".pp-pop-body");
      if (!cat || !body) return;
      if (d.kind === "section") {
        const from = cat.sections.findIndex((x) => x.id === d.secId);
        let to = phIndex(doc, body, ".pp-pop-sec");
        if (to === null) {
          // Bez znacznika (bez zdarzeń dragover): miejsce sekcji pod wskaźnikiem.
          const box = t.closest<HTMLElement>(".pp-pop-sec");
          const i = box ? cat.sections.findIndex((x) => x.id === box.dataset.secId) : -1;
          to = i < 0 ? null : i;
        }
        const at = to;
        if (from < 0 || at === null) return;
        commit(d.secId, (c) => ops.moveSectionTo(c, catId, from, at));
        return;
      }
      if (!canDrop()) return;
      const ph = placeholder(doc);
      let dest: { secId: string; index: number } | null = null;
      const phRow = ph?.parentElement;
      if (phRow && el.contains(phRow) && phRow.dataset.secId) dest = { secId: phRow.dataset.secId, index: phIndex(doc, phRow, ".pp-btn") ?? 0 };
      else {
        const row = t.closest<HTMLElement>(".pp-pop-row");
        const sec = row ? cat.sections.find((x) => x.id === row.dataset.secId) : undefined;
        const btn = t.closest<HTMLElement>(".pp-btn[data-btn-id]");
        if (sec) {
          const i = btn ? sec.buttons.findIndex((x) => x.id === btn.dataset.btnId) : -1;
          dest = { secId: sec.id, index: i < 0 ? sec.buttons.length : i };
        }
      }
      if (!dest) return;
      const to = dest;
      commit(d.id, (c) => ops.moveButtonTo(c, d, { kind: "cat", catId, secId: to.secId, index: to.index }));
    });
  };

  const fill = (el: HTMLElement, cat: Category) => {
    const config = store.get();
    const read = themeReader(doc);
    const edit = store.editMode;
    el.replaceChildren();

    // Nagłówek i tytuł na klasach okien klienta: motyw daje im tło, romb i czcionkę jak w oknie Atlasu.
    const head = doc.createElement("div");
    head.className = "pp-pop-head managed-panel__header";
    const title = edit
      ? textInput("pp-pop-title-input", cat.title, "Tytuł okienka", (v) => store.update((c) => ops.patchCategory(c, cat.id, { title: v })))
      : doc.createElement("span");
    if (!edit) {
      title.className = "pp-pop-title managed-panel__title";
      title.textContent = cat.title || "Kategoria";
    }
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

    // Poza trybem edycji sekcje bez przycisków się nie pokazują; w trybie edycji tak (żeby je wypełnić).
    const sections = edit ? cat.sections : cat.sections.filter((s) => s.buttons.length > 0);
    if (sections.length === 0) {
      const empty = doc.createElement("div");
      empty.className = "pp-pop-empty";
      empty.textContent = edit ? "Brak sekcji. Dodaj sekcję niżej." : "Brak przycisków. Dodaj je w trybie edycji albo w oknie Przyciski+.";
      body.appendChild(empty);
    }
    sections.forEach((sec) => {
      const box = doc.createElement("div");
      box.className = "pp-pop-sec";
      box.dataset.secId = sec.id;
      if (sec.id === store.landed) box.classList.add("pp-landed");
      // Prawy klik na sekcji (poza polami tekstowymi i przyciskami): menu sekcji.
      if (sectionMenu)
        box.addEventListener("contextmenu", (e) => {
          if ((e.target as Element).closest("input, textarea")) return;
          e.preventDefault();
          e.stopPropagation();
          sectionMenu(cat.id, sec.id, e.clientX, e.clientY);
        });
      if (edit) {
        const grip = doc.createElement("span");
        grip.className = "pp-sec-grip";
        grip.textContent = "⠿";
        grip.title = "Przeciągnij, żeby przenieść sekcję";
        grip.draggable = true;
        grip.addEventListener("dragstart", (e) => {
          store.drag = { kind: "section", catId: cat.id, secId: sec.id };
          startDrag(box);
          const dt = (e as DragEvent).dataTransfer;
          if (dt) {
            dt.effectAllowed = "move";
            dt.setData("text/plain", sec.title || "sekcja");
            // Pod kursorem cała sekcja, nie sam uchwyt.
            dt.setDragImage?.(box, 12, 12);
          }
        });
        const row = doc.createElement("div");
        row.className = "pp-pop-sec-head";
        row.append(
          grip,
          textInput("pp-pop-sec-input", sec.title, "Nazwa sekcji (opcjonalnie)", (v) => store.update((c) => ops.patchSection(c, cat.id, sec.id, v))),
          smallBtn("pp-sec-add", "+", "Dodaj przycisk w tej sekcji", () => {
            const id = newId();
            store.update((c) => ops.addCatButton(c, cat.id, sec.id, id));
            editButton({ kind: "cat", catId: cat.id, secId: sec.id, id });
          }),
          smallBtn("pp-sec-del", "✕", "Usuń sekcję", () => store.update((c) => ops.removeSection(c, cat.id, sec.id))),
        );
        box.appendChild(row);
      } else if (sec.title) {
        const t = doc.createElement("div");
        t.className = "pp-pop-sec-title";
        t.textContent = sec.title;
        box.appendChild(t);
      }
      const row = doc.createElement("div");
      row.className = "pp-pop-row";
      row.dataset.secId = sec.id;
      sec.buttons.forEach((b, i) => {
        const btn = doc.createElement("button");
        btn.type = "button";
        btn.className = "pp-btn";
        btn.textContent = b.label || "(bez nazwy)";
        btn.title = b.command;
        btn.dataset.btnId = b.id;
        if (b.id === store.landed) btn.classList.add("pp-landed");
        applyButtonColor(btn, [b.color, config.settings.buttonColor], read, b.textTone);
        btn.addEventListener("click", () => {
          if (store.editMode) return;
          const cmd = b.command.trim();
          if (cmd) runCommand(cmd);
        });
        onContextMenu(btn, buttonMenu && ((x, y) => buttonMenu({ kind: "cat", catId: cat.id, secId: sec.id, id: b.id }, x, y)));
        if (edit) {
          addPen(doc, btn, () => editButton({ kind: "cat", catId: cat.id, secId: sec.id, id: b.id }));
          btn.draggable = true;
          btn.addEventListener("dragstart", (e) => {
            store.drag = { kind: "cat", catId: cat.id, secId: sec.id, id: b.id };
            startDrag(btn);
            const dt = (e as DragEvent).dataTransfer;
            if (dt) {
              dt.effectAllowed = "move";
              dt.setData("text/plain", b.label);
            }
          });
        }
        row.appendChild(btn);
      });
      box.appendChild(row);
      body.appendChild(box);
    });
    if (edit) {
      const add = smallBtn("pp-sec-new", "+ Sekcja", "Dodaj sekcję na końcu", () => store.update((c) => ops.addSection(c, cat.id)));
      body.appendChild(add);
    }
  };

  // Zmiana motywu zmienia kolory z palety motywu i kolor tekstu: otwarte okienka rysujemy od nowa.
  let themeClass = doc.body.className;
  const reposition = () => {
    if (doc.body.className !== themeClass) {
      themeClass = doc.body.className;
      sync();
    }
    const s = store.get().settings;
    const panelEl = doc.getElementById(PANEL_ID);
    if (!panelEl) return;
    // Okienko mieści się w oknie odniesienia panelu: oknie gry albo przeglądarce.
    const bounds = refRect(s, measure(doc));
    // Okienko stoi tak, żeby jego widoczna ramka (w Kuźni 4 px w głąb) była równo z przyciskami:
    // liczymy od obrysu przycisków powiększonego o tę ramkę.
    const pr = expandRect(contentRect(panelEl), frameOf(doc));
    const side = effectiveSide(bounds, pr, preferredSide(s));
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
      if (store.hidden) {
        close(id);
        continue;
      }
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
        attachDnd(el, categoryId);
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
