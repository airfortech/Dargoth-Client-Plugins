import { GAME_ID, anchorCol, anchorRow, measure } from "../../../shared/placement";
import { buttonVars, type TextTone, type VarReader } from "./colors";
import { anchorFromRect, fitFrame, frameLimits, frameOf, panelStyle, refRect, sizeFromPx, type PanelMeasure } from "./layout";
import { PANEL_CSS, PANEL_ID, PANEL_STYLE_ID } from "./panelCss";
import type { EditTarget } from "./buttonEditor";
import { addMainButton } from "./editorOps";
import { newId } from "./model";
import { moveItem } from "./reorder";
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

  let dragFrom = -1;
  let dragging = false;

  const placeHandle = () => {
    // Pasek narzędzi nad ramką; gdy nad nią nie ma miejsca, pod nią.
    const handle = root.querySelector(".pp-toolbar");
    if (!handle) return;
    const below = root.getBoundingClientRect().top < 30;
    handle.classList.toggle("pp-below", below);
    // Uchwyt wysokości (układ pionowy) po tej samej stronie co pasek: pasek odsuwa się od niego.
    const grip = root.querySelector(".pp-grip--y");
    const sameSide = !!grip && grip.classList.contains(below ? "pp-end" : "pp-start");
    handle.classList.toggle("pp-clear-grip", sameSide);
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
      tool("Gotowe", "Zakończ tryb edycji", () => store.setEditMode(false)),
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

  const render = () => {
    const config = store.get();
    const edit = store.editMode;
    const read = themeReader(doc);
    root.replaceChildren();
    if (edit) root.setAttribute("data-edit", "");
    else root.removeAttribute("data-edit");

    if (edit) root.append(makeToolbar(), makeGrip());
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
          dragFrom = i;
          (e as DragEvent).dataTransfer?.setData("text/plain", String(i));
        });
        el.addEventListener("dragover", (e) => {
          e.preventDefault();
          el.classList.add("pp-over");
        });
        el.addEventListener("dragleave", () => el.classList.remove("pp-over"));
        el.addEventListener("drop", (e) => {
          e.preventDefault();
          el.classList.remove("pp-over");
          const from = dragFrom;
          dragFrom = -1;
          if (from < 0 || from === i) return;
          store.update((c) => ({ ...c, buttons: moveItem(c.buttons, from, i) }));
        });
      }
      root.appendChild(el);
    });
    applyStyle();
  };

  const off = store.subscribe(render);
  render();

  // Okno gry zmienia się wraz z układem klienta i wielkością strony: panel idzie za nim.
  // Zmiana motywu zmienia kolory z palety motywu: wtedy rysujemy przyciski od nowa.
  let themeClass = doc.body.className;
  const reposition = () => {
    if (dragging) return;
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
      off();
      root.remove();
      style.remove();
    },
  };
}
