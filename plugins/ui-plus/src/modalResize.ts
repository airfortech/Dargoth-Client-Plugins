/**
 * Ręczna zmiana rozmiaru dużych okien klienta (Ustawienia, Wtyczki, Klawisze,
 * Skrypty, Miejsca).
 *
 * Okno ma stałą szerokość (do 1140 / 1400 px) i wysokość z treści, a klient nie
 * pozwala jej zmienić. Plugin dokłada w prawym dolnym rogu okna uchwyt; przeciąganie
 * ustawia szerokość i wysokość okna, a rozmiar jest pamiętany osobno dla każdego
 * okna. Okno jest wyśrodkowane w poziomie, więc szerokość rośnie symetrycznie
 * (przesunięcie kursora ×2), dzięki czemu uchwyt idzie za kursorem.
 *
 * Rozmiar trafia do arkusza stylu pluginu (reguła na id okna), a nie do `style`
 * elementu klienta. Dwuklik uchwytu przywraca rozmiar domyślny.
 */
import { BIG_DIALOG, MODAL } from "./modalCollapse";

export const RESIZE_CLASS = "ui-resize";
export const MIN_WIDTH = 360;
export const MIN_HEIGHT = 200;
const MAX_SIZE = 6000;

export interface Size {
  w: number;
  h: number;
}
export type ModalSizes = Record<string, Size>;

const ID = /^[A-Za-z][\w-]*$/;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

export function clampSize(size: Size): Size {
  return { w: clamp(size.w, MIN_WIDTH, MAX_SIZE), h: clamp(size.h, MIN_HEIGHT, MAX_SIZE) };
}

/** Rozmiary z pamięci przeglądarki: tylko poprawne id i liczby, w granicach. */
export function sanitizeSizes(raw: unknown): ModalSizes {
  const out: ModalSizes = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const v = value as { w?: unknown; h?: unknown } | null;
    if (!ID.test(id) || !v || typeof v.w !== "number" || typeof v.h !== "number") continue;
    if (!Number.isFinite(v.w) || !Number.isFinite(v.h)) continue;
    out[id] = clampSize({ w: v.w, h: v.h });
  }
  return out;
}

const COLLAPSED = `:not(:has(> .app-modal__dialog > .app-modal__header > .ui-collapse[aria-pressed="true"]))`;

/**
 * Styl uchwytu i zapamiętanych rozmiarów. `:not(#ui-plus)` podbija specyficzność
 * ponad reguły klienta i motywów. Rozmiar nie dotyczy zwiniętego okna (jego pasek
 * ma własny styl) ani telefonu, gdzie klient pokazuje okno na cały ekran.
 */
export function modalResizeCss(sizes: ModalSizes): string {
  const dialog = "body .app-modal > .app-modal__dialog";
  const rules = Object.entries(sizes)
    .filter(([id]) => ID.test(id))
    .map(([id, s]) => {
      const { w, h } = clampSize(s);
      return `  body #${id}.app-modal${COLLAPSED}:not(#ui-plus) > .app-modal__dialog {\n    width: ${w}px;\n    max-width: 100%;\n    height: ${h}px;\n    max-height: 100%;\n  }\n`;
    })
    .join("");
  return `
${dialog} > .${RESIZE_CLASS}:not(#ui-plus) {
  position: absolute;
  right: 0;
  bottom: 0;
  z-index: 5;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--popup-text-dim, currentColor);
  opacity: 0.55;
  cursor: nwse-resize;
  touch-action: none;
}
${dialog} > .${RESIZE_CLASS}:not(#ui-plus):hover {
  opacity: 1;
}
body .app-modal:not(#ui-plus) > .app-modal__dialog:has(> .${RESIZE_CLASS}) {
  position: relative;
}
@media (max-width: 767.98px) {
  ${dialog} > .${RESIZE_CLASS}:not(#ui-plus) {
    display: none;
  }
}
@media (min-width: 768px) {
${rules}}
`;
}

const GRIP =
  '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M15 6L6 15M15 11l-4 4"/></svg>';

function addHandle(modal: Element, doc: Document): void {
  const dialog = modal.querySelector(":scope > .app-modal__dialog");
  if (!dialog?.matches(BIG_DIALOG) || dialog.querySelector(`:scope > .${RESIZE_CLASS}`)) return;
  const handle = doc.createElement("button");
  handle.type = "button";
  handle.className = RESIZE_CLASS;
  handle.title = "Przeciągnij, aby zmienić rozmiar okna (dwuklik: rozmiar domyślny)";
  handle.setAttribute("aria-label", "Zmień rozmiar okna");
  handle.tabIndex = -1;
  handle.innerHTML = GRIP;
  dialog.appendChild(handle);
}

/**
 * Rusza dokładanie uchwytów i obsługę przeciągania. `onChange(rozmiary, final)`
 * woła się w trakcie przeciągania (final=false) i po jego zakończeniu lub
 * resecie (final=true); zwraca funkcję, która wszystko cofa.
 */
export function startModalResize(
  doc: Document,
  getSizes: () => ModalSizes,
  onChange: (next: ModalSizes, final: boolean) => void,
): () => void {
  const scan = () => doc.querySelectorAll(MODAL).forEach((m) => addHandle(m, doc));
  scan();
  // Klient mountuje zawartość okien leniwie i potrafi przebudować dialog.
  const timer = setInterval(scan, 400);

  let drag: { id: string; x: number; y: number; w: number; h: number; pointer: number } | null = null;

  const limits = () => {
    const view = doc.defaultView;
    return { w: Math.max(MIN_WIDTH, (view?.innerWidth ?? MAX_SIZE) - 32), h: Math.max(MIN_HEIGHT, (view?.innerHeight ?? MAX_SIZE) - 56) };
  };

  const onDown = (event: Event) => {
    const e = event as PointerEvent;
    const handle = (e.target as Element | null)?.closest?.(`.${RESIZE_CLASS}`);
    const modal = handle?.closest(MODAL);
    const dialog = handle?.parentElement;
    if (!handle || !modal || !dialog || !ID.test(modal.id) || (e.button ?? 0) !== 0) return;
    const r = dialog.getBoundingClientRect();
    drag = { id: modal.id, x: e.clientX, y: e.clientY, w: r.width, h: r.height, pointer: e.pointerId };
    try {
      handle.setPointerCapture?.(e.pointerId);
    } catch {
      // brak przechwytywania nie przeszkadza: słuchamy na całym dokumencie
    }
    e.preventDefault();
  };
  const onMove = (event: Event) => {
    const e = event as PointerEvent;
    if (!drag || e.pointerId !== drag.pointer) return;
    const max = limits();
    const next = clampSize({
      w: Math.min(max.w, drag.w + 2 * (e.clientX - drag.x)),
      h: Math.min(max.h, drag.h + (e.clientY - drag.y)),
    });
    onChange({ ...getSizes(), [drag.id]: next }, false);
  };
  const onUp = (event: Event) => {
    const e = event as PointerEvent;
    if (!drag || e.pointerId !== drag.pointer) return;
    drag = null;
    onChange({ ...getSizes() }, true);
  };
  const onDouble = (event: Event) => {
    const handle = (event.target as Element | null)?.closest?.(`.${RESIZE_CLASS}`);
    const id = handle?.closest(MODAL)?.id;
    if (!id) return;
    const { [id]: _drop, ...rest } = getSizes();
    onChange(rest, true);
  };
  doc.addEventListener("pointerdown", onDown, true);
  doc.addEventListener("pointermove", onMove, true);
  doc.addEventListener("pointerup", onUp, true);
  doc.addEventListener("pointercancel", onUp, true);
  doc.addEventListener("dblclick", onDouble, true);

  return () => {
    clearInterval(timer);
    drag = null;
    doc.removeEventListener("pointerdown", onDown, true);
    doc.removeEventListener("pointermove", onMove, true);
    doc.removeEventListener("pointerup", onUp, true);
    doc.removeEventListener("pointercancel", onUp, true);
    doc.removeEventListener("dblclick", onDouble, true);
    doc.querySelectorAll(`.${RESIZE_CLASS}`).forEach((el) => el.remove());
  };
}
