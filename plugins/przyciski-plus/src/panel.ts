import { GAME_ID, anchorCol, anchorRow, measure } from "../../../shared/placement";
import { buttonVars, type TextTone, type VarReader } from "./colors";
import { anchorFromRect, fitFrame, frameLimits, frameOf, panelStyle, refRect, sizeFromPx, type PanelMeasure } from "./layout";
import { PANEL_CSS, PANEL_ID, PANEL_STYLE_ID } from "./panelCss";
import type { EditTarget } from "./buttonEditor";
import { clearPlaceholder, endDrag, phIndex, startDrag, track } from "./dnd";
import { addMainButton, moveButtonTo, moveSectionToCategory } from "./editorOps";
import { newId, type Config, type MainButton } from "./model";
import type { Store } from "./store";

export interface PanelActions {
  runCommand(cmd: string): void;
  /** Otwiera albo zamyka okienko kategorii przy przycisku `buttonId`. */
  toggleCategory(categoryId: string, buttonId: string): void;
  /** Czy okienko kategorii jest otwarte (do podświetlenia przycisku). */
  isCategoryOpen(categoryId: string): boolean;
  /** Panel się przerysował albo przesunął (okienka kategorii idą za przyciskami). */
  onLayout?(): void;
  /** Tryb edycji: otwiera formularz przycisku. */
  editButton(t: EditTarget): void;
  /** Prawy klik na przycisku: menu przy kursorze. */
  buttonMenu?(t: EditTarget, x: number, y: number): void;
}

/** Prawy klik: własne menu zamiast menu przeglądarki. */
export function onContextMenu(el: HTMLElement, open: ((x: number, y: number) => void) | undefined): void {
  if (!open) return;
  el.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
    open(e.clientX, e.clientY);
  });
}

/** Znaczek ✎ w rogu przycisku (tryb edycji): klik otwiera formularz zamiast działania przycisku. */
export function addPen(doc: Document, btn: HTMLElement, onEdit: () => void): void {
  const pen = doc.createElement("span");
  pen.className = "pp-pen";
  pen.textContent = "✎";
  pen.title = "Edytuj przycisk";
  pen.setAttribute("role", "button");
  pen.setAttribute("aria-label", "Edytuj przycisk");
  pen.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    onEdit();
  });
  btn.appendChild(pen);
}

/** Ustawia zmienne koloru przycisku (albo je czyści). */
export function applyButtonColor(el: HTMLElement, colors: string[], readVar: VarReader, tone: TextTone = ""): void {
  el.style.removeProperty("--pp-bg");
  el.style.removeProperty("--pp-fg");
  for (const [k, v] of Object.entries(buttonVars(colors, readVar, tone))) el.style.setProperty(k, v);
}

export const themeReader = (doc: Document): VarReader => {
  const cs = doc.defaultView?.getComputedStyle(doc.body);
  return (v) => cs?.getPropertyValue(v) ?? "";
};

export function createPanel(doc: Document, store: Store, actions: PanelActions): { destroy(): void; refresh(): void } {
  doc.getElementById(PANEL_ID)?.remove();
  doc.getElementById(PANEL_STYLE_ID)?.remove();

  const style = doc.createElement("style");
  style.id = PANEL_STYLE_ID;
  style.textContent = PANEL_CSS;
  doc.head.appendChild(style);

  const root = doc.createElement("div");
  root.id = PANEL_ID;
  doc.body.appendChild(root);

  let dragging = false;

  const axis = () => (store.get().settings.orientation === "vertical" ? "y" : "x");
  const clearTargets = () => root.querySelectorAll(".pp-target").forEach((e) => e.classList.remove("pp-target"));
  /** Przycisk innej kategorii pod wskaźnikiem, gdy przeciągana jest sekcja (tam ją można upuścić). */
  const sectionTarget = (target: EventTarget | null): MainButton | undefined => {
    const d = store.drag;
    if (d?.kind !== "section") return undefined;
    const el = (target as Element | null)?.closest?.<HTMLElement>(".pp-btn");
    const c = store.get();
    const b = el ? c.buttons.find((x) => x.id === el.dataset.id) : undefined;
    return b && b.kind === "category" && b.categoryId !== d.catId && c.categories.some((x) => x.id === b.categoryId) ? b : undefined;
  };
  /** Zmiana po upuszczeniu: upuszczony element rysuje się z rozbłyskiem. */
  const commit = (id: string, fn: (c: Config) => Config) => {
    store.drag = null;
    endDrag(doc);
    root.removeAttribute("data-drop");
    store.landed = id;
    store.update(fn);
    store.landed = null;
  };

  // Przeciąganie nad panelem: znacznik pokazuje miejsce przycisku; sekcję można upuścić
  // tylko na przycisk innej kategorii (podświetlony), gdzie indziej nic się nie dzieje.
  root.addEventListener("dragover", (e) => {
    const d = store.drag;
    if (!store.editMode || !d) return;
    if (d.kind === "section") {
      clearPlaceholder(doc);
      clearTargets();
      const b = sectionTarget(e.target);
      if (!b) return;
      e.preventDefault();
      root.querySelector(`.pp-btn[data-id="${b.id}"]`)?.classList.add("pp-target");
      return;
    }
    e.preventDefault();
    track(doc, { container: root, sel: ".pp-btn", axis: axis(), kind: "btn" }, e.target as Element, e.clientX, e.clientY);
  });
  root.addEventListener("drop", (e) => {
    const d = store.drag;
    if (!store.editMode || !d) return;
    e.preventDefault();
    clearTargets();
    if (d.kind === "section") {
      const b = sectionTarget(e.target);
      if (b) commit(d.secId, (c) => moveSectionToCategory(c, d.catId, d.secId, b.categoryId));
      return;
    }
    // Miejsce znacznika; bez niego (np. bez zdarzeń dragover) przycisk pod wskaźnikiem albo koniec.
    let index = phIndex(doc, root, ".pp-btn");
    if (index === null) {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(".pp-btn");
      const i = el ? store.get().buttons.findIndex((b) => b.id === el.dataset.id) : -1;
      index = i < 0 ? store.get().buttons.length : i;
    }
    const at = index;
    commit(d.id, (c) => moveButtonTo(c, d, { kind: "main", index: at }));
  });
  // Puste miejsce ramki zwykle przepuszcza kliknięcia do okna gry (pointer-events: none);
  // w czasie przeciągania (z panelu albo z okienka) przyjmuje upuszczenie.
  const onDragStart = () => {
    if (store.editMode && store.drag) root.setAttribute("data-drop", "");
  };
  const onDragEnd = () => {
    root.removeAttribute("data-drop");
    clearTargets();
    endDrag(doc);
    store.drag = null;
  };
  // Poza panelem i okienkami kategorii nie ma gdzie upuścić: znacznik znika, element wraca.
  const onDragOver = (e: Event) => {
    if (!store.drag) return;
    const t = e.target as Element | null;
    if (t && (root.contains(t) || t.closest?.(".pp-pop"))) return;
    clearPlaceholder(doc);
    clearTargets();
  };
  doc.addEventListener("dragstart", onDragStart);
  doc.addEventListener("dragend", onDragEnd);
  doc.addEventListener("drop", onDragEnd);
  doc.addEventListener("dragover", onDragOver);

  const placeHandle = () => {
    // Pasek narzędzi nad ramką; gdy nad nią nie ma miejsca, pod nią.
    const handle = root.querySelector(".pp-toolbar");
    if (!handle) return;
    const r = root.getBoundingClientRect();
    const vh = doc.documentElement.clientHeight;
    const need = (handle.getBoundingClientRect().height || 26) + 20;
    // Bez wysokości okna (np. w testach) stara reguła: pod ramką, gdy panel jest przy górze.
    const below = vh > 0 ? r.top < need && vh - r.bottom >= need : r.top < 30;
    // Ani nad, ani pod ramką nie ma miejsca: pasek wewnątrz ramki, u góry.
    const inside = vh > 0 && r.top < need && vh - r.bottom < need;
    handle.classList.toggle("pp-below", below);
    handle.classList.toggle("pp-inside", inside);
    // Uchwyt wysokości (układ pionowy) po tej samej stronie co pasek: pasek odsuwa się od niego.
    const grip = root.querySelector(".pp-grip--y");
    const sameSide = !!grip && grip.classList.contains(below ? "pp-end" : "pp-start");
    handle.classList.toggle("pp-clear-grip", sameSide);
    fitToolbar(handle as HTMLElement);
  };

  /** Pasek w całości w oknie przeglądarki: przesuwa się w poziomie, a gdy jest szerszy od okna, zawija się. */
  const fitToolbar = (bar: HTMLElement) => {
    const margin = 4;
    const vw = doc.documentElement.clientWidth;
    bar.style.left = "";
    bar.style.maxWidth = vw > 0 ? `${vw - 2 * margin}px` : "";
    if (!(vw > 0)) return;
    const r = bar.getBoundingClientRect();
    let dx = 0;
    if (r.right > vw - margin) dx = vw - margin - r.right;
    if (r.left + dx < margin) dx = margin - r.left;
    if (dx) bar.style.left = `${-4 + dx}px`;
  };

  /**
   * Przełącznik w osi układu (z boku przycisków przy wyrównaniu do środka) ma długość obrysu
   * przycisków, nie stałej ramki, w której przyciski są wyśrodkowane.
   */
  const fitToggle = () => {
    const t = root.querySelector<HTMLElement>(":scope > .pp-toggle");
    if (!t) return;
    t.style.top = t.style.height = t.style.left = t.style.width = "";
    const side = root.getAttribute("data-toggle");
    const vertical = root.getAttribute("data-orient") === "v";
    const alongMain = vertical ? side === "start" || side === "end" : side === "top" || side === "bottom";
    if (!alongMain) return;
    const btns = Array.from(root.querySelectorAll(":scope > .pp-btn")).map((b) => b.getBoundingClientRect());
    if (!btns.length) return;
    const r = root.getBoundingClientRect();
    if (vertical) {
      const top = Math.min(...btns.map((b) => b.top));
      const bottom = Math.max(...btns.map((b) => b.top + b.height));
      t.style.top = `${Math.round(top - r.top)}px`;
      t.style.height = `${Math.round(bottom - r.top) - Math.round(top - r.top)}px`;
    } else {
      const left = Math.min(...btns.map((b) => b.left));
      const right = Math.max(...btns.map((b) => b.left + b.width));
      t.style.left = `${Math.round(left - r.left)}px`;
      t.style.width = `${Math.round(right - r.left) - Math.round(left - r.left)}px`;
    }
  };

  /** Pomiar strony z grubością widocznej ramki okien motywu. */
  const measurePanel = (): PanelMeasure => ({ ...measure(doc), frame: frameOf(doc) });

  const applyStyle = () => {
    const s = store.get().settings;
    const m = measurePanel();
    const css = panelStyle(s, m);
    root.removeAttribute("style");
    for (const [k, v] of Object.entries(css)) root.style.setProperty(k, v);
    if (s.orientation === "vertical") {
      // Kolumny, które nie mieszczą się w szerokości okna, przenosimy niżej: ramka rośnie (najwyżej do okna).
      const { availW, availH } = frameLimits(s, m);
      const start = parseFloat(css.height) || 0;
      const h = fitFrame(start, availH, 24, (hh) => {
        root.style.height = `${hh}px`;
        // Tylko przyciski: uchwyty trybu edycji leżą poza ramką i nie liczą się.
        const left = root.getBoundingClientRect().left;
        let right = left;
        for (const b of Array.from(root.querySelectorAll(".pp-btn"))) right = Math.max(right, b.getBoundingClientRect().right);
        return right - left > availW + 1;
      });
      root.style.height = `${h}px`;
    }
    placeHandle();
    fitToggle();
    actions.onLayout?.();
  };

  /** Przeciąganie elementu wskaźnikiem: `move` dostaje przesunięcie od początku, `end` kończy. */
  const pointerDrag = (el: HTMLElement, start: () => { move(dx: number, dy: number): void; end(): void }) => {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      const x0 = e.clientX;
      const y0 = e.clientY;
      const op = start();
      const move = (ev: PointerEvent) => op.move(ev.clientX - x0, ev.clientY - y0);
      const up = () => {
        doc.removeEventListener("pointermove", move);
        doc.removeEventListener("pointerup", up);
        dragging = false;
        op.end();
      };
      doc.addEventListener("pointermove", move);
      doc.addEventListener("pointerup", up);
    });
  };

  const makeToolbar = (): HTMLElement => {
    const bar = doc.createElement("div");
    bar.className = "pp-toolbar";
    const tool = (label: string, title: string, onClick: () => void) => {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "pp-tool";
      b.textContent = label;
      b.title = title;
      b.addEventListener("click", onClick);
      return b;
    };
    bar.append(
      makeHandle(),
      tool("+ Przycisk", "Dodaj przycisk na końcu panelu", () => {
        const id = newId();
        store.update((c) => addMainButton(c, id));
        actions.editButton({ kind: "main", id });
      }),
      tool("Anuluj", "Cofnij wszystkie zmiany od wejścia w tryb edycji i zakończ tryb edycji", () => store.cancelEdit()),
      tool("Gotowe", "Zakończ tryb edycji (zmiany zostają)", () => store.setEditMode(false)),
    );
    return bar;
  };

  const makeHandle = (): HTMLElement => {
    const handle = doc.createElement("span");
    handle.className = "pp-tool pp-move";
    handle.textContent = "✥ Przesuń";
    handle.title = "Przeciągnij, żeby przesunąć panel";
    pointerDrag(handle, () => {
      const r = root.getBoundingClientRect();
      return {
        move(dx, dy) {
          root.style.right = "auto";
          root.style.bottom = "auto";
          root.style.transform = "none";
          root.style.left = `${r.left + dx}px`;
          root.style.top = `${r.top + dy}px`;
          placeHandle();
          actions.onLayout?.();
        },
        end() {
          const a = anchorFromRect(root.getBoundingClientRect(), refRect(store.get().settings, measurePanel()));
          store.update((c) => ({ ...c, settings: { ...c.settings, ...a, offXUnit: "px", offYUnit: "px" } }));
        },
      };
    });
    return handle;
  };

  const makeGrip = (): HTMLElement => {
    const s = store.get().settings;
    const vertical = s.orientation === "vertical";
    // Uchwyt po stronie przeciwnej do kotwicy: tam ramka rośnie.
    const pos = vertical ? anchorRow(s.anchor) : anchorCol(s.anchor);
    const atStart = pos === 2;
    const grip = doc.createElement("span");
    grip.className = `pp-grip ${vertical ? "pp-grip--y" : "pp-grip--x"} ${atStart ? "pp-start" : "pp-end"}`;
    grip.title = vertical ? "Przeciągnij, żeby zmienić wysokość panelu" : "Przeciągnij, żeby zmienić szerokość panelu";
    pointerDrag(grip, () => {
      const r = root.getBoundingClientRect();
      const start = vertical ? r.height : r.width;
      // Kotwica na środku: ramka rośnie w obie strony, więc ruch liczy się podwójnie.
      const factor = (pos === 1 ? 2 : 1) * (atStart ? -1 : 1);
      let size = start;
      return {
        move(dx, dy) {
          size = Math.max(40, start + (vertical ? dy : dx) * factor);
          root.style.setProperty(vertical ? "height" : "width", `${size}px`);
          placeHandle();
          actions.onLayout?.();
        },
        end() {
          const cur = store.get().settings;
          const value = sizeFromPx(size, cur, refRect(cur, measurePanel()));
          store.update((c) => ({ ...c, settings: { ...c.settings, maxSize: value } }));
        },
      };
    });
    return grip;
  };

  /** Przełącznik pokaż/ukryj: pierwszy w ramce, zostaje widoczny po schowaniu przycisków. */
  type ToggleSide = "top" | "bottom" | "start" | "end";
  /**
   * Strona przełącznika: po stronie wyrównania w osi układu (pionowo góra/dół, poziomo lewa/prawa).
   * Przy środku w tej osi przełącznik stoi z boku przycisków, po stronie wyrównania w drugiej osi.
   */
  const toggleSide = (vertical: boolean, anchor: Config["settings"]["anchor"]): ToggleSide => {
    const row = anchorRow(anchor);
    const col = anchorCol(anchor);
    if (vertical) return row === 0 ? "top" : row === 2 ? "bottom" : col === 0 ? "start" : "end";
    return col === 0 ? "start" : col === 2 ? "end" : row === 2 ? "bottom" : "top";
  };
  const ARROWS: Record<ToggleSide, [string, string]> = { top: ["▴", "▾"], bottom: ["▾", "▴"], start: ["◂", "▸"], end: ["▸", "◂"] };

  /** Przełącznik pokaż/ukryj: przy przyciskach, zostaje widoczny po schowaniu przycisków. */
  const makeToggle = (side: ToggleSide): HTMLElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "pp-toggle";
    const shown = !store.hidden;
    // Strzałka „ukryj” wskazuje krawędź, do której przyciski się chowają.
    b.textContent = ARROWS[side][shown ? 0 : 1];
    b.title = shown ? "Ukryj przyciski" : "Pokaż przyciski";
    b.setAttribute("aria-label", b.title);
    b.setAttribute("aria-expanded", String(shown));
    b.addEventListener("click", () => store.setHidden(shown));
    return b;
  };

  const render = () => {
    const config = store.get();
    const edit = store.editMode;
    const read = themeReader(doc);
    root.replaceChildren();
    if (edit) root.setAttribute("data-edit", "");
    else root.removeAttribute("data-edit");

    root.setAttribute("data-orient", config.settings.orientation === "vertical" ? "v" : "h");
    if (edit) root.append(makeToolbar(), makeGrip());
    const vertical = config.settings.orientation === "vertical";
    // Poziomo przy wyrównaniu do prawej przełącznik stoi po prawej, za przyciskami.
    const tSide = toggleSide(vertical, config.settings.anchor);
    const toggleEnd = tSide === "end" || tSide === "bottom";
    const toggle = !edit && store.showToggle && config.buttons.length > 0 ? makeToggle(tSide) : null;
    if (toggle && !toggleEnd) root.appendChild(toggle);
    const hidden = store.hidden && !edit;
    // Poziomo przy wyrównaniu do boku przełącznik leży poza przepływem, na całą wysokość wszystkich
    // rzędów (ramka rezerwuje na niego miejsce). Schowany panel ma tylko przełącznik: wtedy w przepływie.
    const side = toggle && !hidden ? tSide : null;
    if (side) root.setAttribute("data-toggle", side);
    else root.removeAttribute("data-toggle");
    if (hidden) root.setAttribute("data-hidden", "");
    else root.removeAttribute("data-hidden");
    if (hidden) {
      if (toggle) root.appendChild(toggle);
      applyStyle();
      return;
    }
    if (config.buttons.length === 0 && edit) {
      const hint = doc.createElement("span");
      hint.className = "pp-hint";
      hint.textContent = "Dodaj przyciski w oknie Przyciski+";
      root.appendChild(hint);
    }

    config.buttons.forEach((b, i) => {
      const el = doc.createElement("button");
      el.type = "button";
      el.className = "pp-btn";
      el.textContent = b.label || "(bez nazwy)";
      el.dataset.id = b.id;
      applyButtonColor(el, [b.color, config.settings.buttonColor], read, b.textTone);
      const category = b.kind === "category" ? config.categories.find((c) => c.id === b.categoryId) : undefined;
      if (b.kind === "category" && !category) el.disabled = true;
      if (category) el.setAttribute("aria-expanded", String(actions.isCategoryOpen(category.id)));
      if (b.kind === "command") el.title = b.command;
      if (b.id === store.landed) el.classList.add("pp-landed");

      el.addEventListener("click", () => {
        // W trybie edycji przycisk kategorii otwiera okienko (żeby edytować jego zawartość), komenda nic nie wysyła.
        if (store.editMode && b.kind !== "category") return;
        if (b.kind === "category") {
          if (category) actions.toggleCategory(category.id, b.id);
          return;
        }
        const cmd = b.command.trim();
        if (cmd) actions.runCommand(cmd);
      });

      onContextMenu(el, actions.buttonMenu && ((x, y) => actions.buttonMenu!({ kind: "main", id: b.id }, x, y)));
      if (edit) {
        addPen(doc, el, () => actions.editButton({ kind: "main", id: b.id }));
        el.draggable = true;
        el.addEventListener("dragstart", (e) => {
          store.drag = { kind: "main", id: b.id };
          startDrag(el);
          const dt = (e as DragEvent).dataTransfer;
          if (dt) {
            dt.effectAllowed = "move";
            dt.setData("text/plain", b.label);
          }
        });
      }
      root.appendChild(el);
    });
    if (toggle && toggleEnd) root.appendChild(toggle);
    applyStyle();
  };

  const off = store.subscribe(render);
  render();

  // Okno gry zmienia się wraz z układem klienta i wielkością strony: panel idzie za nim.
  // Zmiana motywu zmienia kolory z palety motywu: wtedy rysujemy przyciski od nowa.
  let themeClass = doc.body.className;
  const reposition = () => {
    if (dragging || store.drag) return;
    if (doc.body.className !== themeClass) {
      themeClass = doc.body.className;
      render();
    } else applyStyle();
  };
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(reposition) : null;
  let observed: Element | null = null;
  const watch = () => {
    const el = doc.getElementById(GAME_ID);
    if (!ro || el === observed) return;
    if (observed) ro.unobserve(observed);
    observed = el;
    if (el) ro.observe(el);
  };
  ro?.observe(doc.documentElement);
  watch();
  const timer = setInterval(() => {
    watch();
    reposition();
  }, 2000);

  return {
    refresh: render,
    destroy() {
      clearInterval(timer);
      ro?.disconnect();
      doc.removeEventListener("dragstart", onDragStart);
      doc.removeEventListener("dragend", onDragEnd);
      doc.removeEventListener("drop", onDragEnd);
      doc.removeEventListener("dragover", onDragOver);
      off();
      root.remove();
      style.remove();
    },
  };
}
