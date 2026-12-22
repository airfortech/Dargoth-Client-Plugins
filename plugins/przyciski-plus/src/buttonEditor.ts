import type { PluginApi } from "@arkadia/plugin-types";
import { createRoot, type Root } from "react-dom/client";
import type { Rect } from "../../../shared/placement";
import type { TextTone } from "./colors";
import * as ops from "./editorOps";
import { createFields } from "./fields";
import { newId } from "./model";
import { PANEL_ID, POPOVERS_ID } from "./panelCss";
import type { Store } from "./store";

/** Który przycisk edytujemy: główny (na panelu) albo w sekcji kategorii. */
export type EditTarget = { kind: "main"; id: string } | { kind: "cat"; catId: string; secId: string; id: string };

const GAP = 6;
const MARGIN = 4;
const NEW_CATEGORY = "__nowa__";

/**
 * Miejsce formularza w oknie przeglądarki:
 * - "below" (przyciski w okienkach): pod przyciskiem, a gdy brak miejsca, nad nim;
 * - "beside" (przyciski panelu): obok przycisku, po stronie z większą ilością miejsca,
 *   równo z jego górą, żeby nie zasłaniać paska narzędzi pod albo nad panelem.
 */
export function editorPosition(
  anchor: Rect,
  size: { width: number; height: number },
  view: { width: number; height: number },
  mode: "below" | "beside" = "below",
): { left: number; top: number } {
  const clamp = (v: number, s: number, full: number) => Math.round(Math.max(MARGIN, Math.min(full - s - MARGIN, v)));
  if (mode === "beside") {
    const spaceLeft = anchor.left;
    const spaceRight = view.width - (anchor.left + anchor.width);
    const left = spaceLeft > spaceRight ? anchor.left - GAP - size.width : anchor.left + anchor.width + GAP;
    return { left: clamp(left, size.width, view.width), top: clamp(anchor.top, size.height, view.height) };
  }
  let top = anchor.top + anchor.height + GAP;
  if (top + size.height > view.height - MARGIN) top = anchor.top - GAP - size.height;
  return { left: clamp(anchor.left, size.width, view.width), top: clamp(top, size.height, view.height) };
}

/** Element przycisku na stronie (panel albo okienko kategorii). */
export function targetElement(doc: Document, t: EditTarget): HTMLElement | null {
  const esc = (v: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(v) : v.replace(/"/g, '\\"'));
  return t.kind === "main"
    ? doc.querySelector<HTMLElement>(`#${PANEL_ID} .pp-btn[data-id="${esc(t.id)}"]`)
    : doc.querySelector<HTMLElement>(`#${POPOVERS_ID} .pp-btn[data-btn-id="${esc(t.id)}"]`);
}

/** Czy przycisk z celu nadal istnieje w konfiguracji. */
export function targetExists(store: Store, t: EditTarget): boolean {
  const c = store.get();
  if (t.kind === "main") return c.buttons.some((b) => b.id === t.id);
  return !!c.categories.find((k) => k.id === t.catId)?.sections.find((s) => s.id === t.secId)?.buttons.some((b) => b.id === t.id);
}

export interface ButtonEditor {
  open(t: EditTarget): void;
  close(): void;
  current(): EditTarget | null;
  reposition(): void;
  destroy(): void;
}

/**
 * Formularz przycisku w trybie edycji: małe okno (w stylu okien klienta) przy przycisku.
 * Zmiany zapisują się od razu. Zamyka je ✕, Esc, usunięcie przycisku albo wyjście z trybu edycji.
 */
export function createButtonEditor(api: PluginApi, doc: Document, store: Store, layer: () => HTMLElement | null): ButtonEditor {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Button } = api.ui.components;
  const { Field, Text, ColorField } = createFields(api);

  let target: EditTarget | null = null;
  let el: HTMLElement | null = null;
  let root: Root | null = null;

  const close = () => {
    root?.unmount();
    root = null;
    el?.remove();
    el = null;
    target = null;
  };

  // Odmontowanie Reacta z wnętrza jego własnego zdarzenia (np. „Usuń”) odkładamy na następny takt.
  const closeSoon = () => setTimeout(close, 0);

  const sel = (label: string, value: string, options: [string, string][], onChange: (v: string) => void) =>
    h(Field, { label },
      h("select", { className: "popup-input popup-input--control", value, onChange: (e: { target: { value: string } }) => onChange(e.target.value) },
        ...options.map(([v, l]) => h("option", { key: v, value: v }, l))));

  function Form({ t }: { t: EditTarget }) {
    const [, setTick] = useState(0);
    useEffect(() => store.subscribe(() => setTick((n: number) => n + 1)), []);
    const c = store.get();
    if (t.kind === "main") {
      const b = c.buttons.find((x) => x.id === t.id);
      if (!b) return null;
      const patch = (p: Parameters<typeof ops.patchMainButton>[2]) => store.update((x) => ops.patchMainButton(x, b.id, p));
      const pickCategory = (v: string) => {
        if (v !== NEW_CATEGORY) return patch({ categoryId: v });
        const id = newId();
        store.update((x) => ops.patchMainButton(ops.addCategory(x, id), b.id, { categoryId: id }));
      };
      return h("div", { className: "pp-edit-form" },
        h(Text, { label: "Nazwa", value: b.label, onCommit: (v: string) => patch({ label: v }) }),
        sel("Rodzaj", b.kind, [["command", "Komenda / alias"], ["category", "Kategoria (okienko)"]], (v) => patch({ kind: v as "command" | "category" })),
        b.kind === "command"
          ? h(Text, { label: "Komenda lub alias", value: b.command, mono: true, onCommit: (v: string) => patch({ command: v }) })
          : sel("Kategoria", b.categoryId, [["", "(wybierz)"], ...c.categories.map((k) => [k.id, k.title || "(bez nazwy)"] as [string, string]), [NEW_CATEGORY, "+ nowa kategoria"]], pickCategory),
        h(ColorField, { label: "Kolor", value: b.color, defaultLabel: "Domyślny", onChange: (v: string) => patch({ color: v }), tone: b.textTone, onTone: (tt: TextTone) => patch({ textTone: tt }) }),
        h("div", { className: "pp-edit-foot" },
          h(Button, { variant: "danger", onClick: () => { store.update((x) => ops.removeMainButton(x, b.id)); closeSoon(); } }, "Usuń przycisk")));
    }
    const b = c.categories.find((k) => k.id === t.catId)?.sections.find((s) => s.id === t.secId)?.buttons.find((x) => x.id === t.id);
    if (!b) return null;
    const patch = (p: { label?: string; command?: string; color?: string; textTone?: TextTone }) => store.update((x) => ops.patchCatButton(x, t.catId, t.secId, b.id, p));
    return h("div", { className: "pp-edit-form" },
      h(Text, { label: "Nazwa", value: b.label, onCommit: (v: string) => patch({ label: v }) }),
      h(Text, { label: "Komenda lub alias", value: b.command, mono: true, onCommit: (v: string) => patch({ command: v }) }),
      h(ColorField, { label: "Kolor", value: b.color, defaultLabel: "Domyślny", onChange: (v: string) => patch({ color: v }), tone: b.textTone, onTone: (tt: TextTone) => patch({ textTone: tt }) }),
      h("div", { className: "pp-edit-foot" },
        h(Button, { variant: "danger", onClick: () => { store.update((x) => ops.removeCatButton(x, t.catId, t.secId, b.id)); closeSoon(); } }, "Usuń przycisk")));
  }

  const reposition = () => {
    if (!el || !target) return;
    const a = targetElement(doc, target);
    // Przycisk zniknął ze strony (np. zamknięte okienko kategorii): formularz też.
    if (!a) return closeSoon();
    const ar = a.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const view = { width: doc.documentElement.clientWidth || doc.defaultView?.innerWidth || 0, height: doc.documentElement.clientHeight || doc.defaultView?.innerHeight || 0 };
    const p = editorPosition({ left: ar.left, top: ar.top, width: ar.width, height: ar.height }, { width: r.width, height: r.height }, view, target.kind === "main" ? "beside" : "below");
    el.style.left = `${p.left}px`;
    el.style.top = `${p.top}px`;
  };

  // Formularz można otworzyć też bez trybu edycji (menu pod prawym kliknięciem); zamyka go
  // dopiero wyjście z trybu edycji (przejście włączony → wyłączony), nie sam brak trybu.
  let wasEdit = store.editMode;
  const off = store.subscribe(() => {
    const left = wasEdit && !store.editMode;
    wasEdit = store.editMode;
    if (!target) return;
    if (left || !targetExists(store, target)) closeSoon();
    else reposition();
  });

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && el) close();
  };
  doc.addEventListener("keydown", onKey);

  return {
    open(t) {
      close();
      const host = layer();
      if (!host || !targetExists(store, t)) return;
      target = t;
      el = doc.createElement("div");
      el.className = "pp-edit managed-panel floating-panel";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Edycja przycisku");
      const head = doc.createElement("div");
      head.className = "pp-pop-head managed-panel__header";
      const title = doc.createElement("span");
      title.className = "pp-pop-title managed-panel__title";
      title.textContent = "Edycja przycisku";
      const x = doc.createElement("button");
      x.type = "button";
      x.className = "pp-pop-close";
      x.textContent = "✕";
      x.title = "Zamknij";
      x.setAttribute("aria-label", "Zamknij");
      x.addEventListener("click", close);
      head.append(title, x);
      const body = doc.createElement("div");
      body.className = "pp-edit-body";
      el.append(head, body);
      host.appendChild(el);
      root = createRoot(body);
      root.render(h(Form, { t }));
      // Po narysowaniu: miejsce przy przycisku i kursor w polu nazwy.
      setTimeout(() => {
        reposition();
        body.querySelector<HTMLInputElement>("input")?.focus();
      }, 0);
    },
    close,
    current: () => target,
    reposition,
    destroy() {
      off();
      doc.removeEventListener("keydown", onKey);
      close();
    },
  };
}
