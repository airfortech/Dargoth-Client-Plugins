/**
 * Zwijanie dużych okien klienta (Ustawienia, Wtyczki, Klawisze, Skrypty, Miejsca)
 * do samego nagłówka.
 *
 * Takie okno zakrywa całą stronę przyciemnionym tłem, więc zmiany w ustawieniach
 * widać dopiero po jego zamknięciu. Plugin dokłada w nagłówku okna przycisk,
 * który zwija je do paska z tytułem w prawym górnym rogu: tło znika, kliknięcia
 * przechodzą do gry, a przycisk rozwija okno z powrotem.
 *
 * Obok drugi przycisk włącza i wyłącza przezroczystość okna (wartość krycia
 * z ustawień), żeby widzieć grę przez otwarte okno.
 *
 * Stan jest na własnych przyciskach (`aria-pressed`), nie na elementach klienta
 * (klient przebudowuje klasy). Styl: `modalCollapseCss`, `modalFadeCss`.
 */
import type { Anchor, StackItem } from "./modalCollapseCss";

export const MODAL = ".app-modal";
export const BIG_DIALOG = ".app-modal__dialog--xl, .app-modal__dialog--keys, .app-modal__dialog--automation";
const HEADER = ".app-modal__header";
export const COLLAPSE_CLASS = "ui-collapse";
export const FADE_CLASS = "ui-fade";
const HIDDEN_EVENT = "app-modal:hidden";

const ICON_UP =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const ICON_DOWN =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

// Koło o dwóch połówkach: pełna (nieprzezroczyste) i obrys (przezroczyste).
const ICON_FADE_OFF =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/></svg>';
const ICON_FADE_ON =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor"/></svg>';

const TITLE_COLLAPSE = "Zwiń okno do nagłówka";
const TITLE_EXPAND = "Rozwiń okno";

function paintFade(button: Element, faded: boolean): void {
  button.setAttribute("aria-pressed", String(faded));
  button.setAttribute("title", faded ? "Okno nieprzezroczyste" : "Okno przezroczyste");
  button.innerHTML = faded ? ICON_FADE_ON : ICON_FADE_OFF;
}

function paint(button: Element, collapsed: boolean): void {
  button.setAttribute("aria-pressed", String(collapsed));
  button.setAttribute("title", collapsed ? TITLE_EXPAND : TITLE_COLLAPSE);
  button.innerHTML = collapsed ? ICON_DOWN : ICON_UP;
}

/** Które przyciski mają być w nagłówkach i skąd brać stan przezroczystości okien. */
export interface ModalToolsOptions {
  collapse: boolean;
  fade: boolean;
  /** Czy okno o tym id ma włączoną przezroczystość (pamięć pluginu). */
  isFaded(id: string): boolean;
  setFaded(id: string, faded: boolean): void;
}

function makeButton(doc: Document, cls: string): HTMLButtonElement {
  const button = doc.createElement("button");
  button.type = "button";
  // Wygląd przycisku zamknij z klienta; bez `data-modal-dismiss`, więc niczego nie zamyka.
  button.className = `app-modal__close ${cls}`;
  return button;
}

/** Doprowadza nagłówek dużego okna do stanu z opcji: dokłada brakujące przyciski, zdejmuje zbędne. */
function enhance(modal: Element, doc: Document, opts: ModalToolsOptions): void {
  const dialog = modal.querySelector(":scope > .app-modal__dialog");
  if (!dialog?.matches(BIG_DIALOG)) return;
  const header = dialog.querySelector(`:scope > ${HEADER}`);
  if (!header) return;
  const own = (cls: string) => header.querySelector(`:scope > .${cls}`);
  const close = header.querySelector(":scope > .app-modal__close:not(.ui-collapse):not(.ui-fade)");

  const collapse = own(COLLAPSE_CLASS);
  if (opts.collapse && !collapse) {
    const button = makeButton(doc, COLLAPSE_CLASS);
    paint(button, false);
    header.insertBefore(button, close);
  } else if (!opts.collapse && collapse) {
    collapse.remove();
  }

  const fade = own(FADE_CLASS);
  if (opts.fade && !fade) {
    const button = makeButton(doc, FADE_CLASS);
    paintFade(button, opts.isFaded(modal.id));
    header.insertBefore(button, own(COLLAPSE_CLASS) ?? close);
  } else if (!opts.fade && fade) {
    fade.remove();
  }
}

/** Identyfikatory okien w kolejności, w jakiej je zwinięto. */
let collapseOrder: string[] = [];
const BAR_GAP = 6;

const modalOf = (el: Element) => el.closest(MODAL);

/**
 * Zwinięte okna z odsunięciem od góry okna głównego: pierwsze zwinięte u góry,
 * każde kolejne pod poprzednim (z zmierzoną wysokością paska).
 */
export function collapsedStack(doc: Document): StackItem[] {
  const items: StackItem[] = [];
  let offset = 0;
  for (const id of collapseOrder) {
    const modal = doc.getElementById(id);
    const pressed = modal?.querySelector(`.${COLLAPSE_CLASS}[aria-pressed="true"]`);
    const dialog = modal?.querySelector(":scope > .app-modal__dialog");
    if (!modal || modal.hasAttribute("hidden") || !pressed || !dialog) continue;
    items.push({ id, offset });
    offset += dialog.getBoundingClientRect().height + BAR_GAP;
  }
  return items;
}

const MAIN_OUTPUT_ID = "main_text_output_msg_wrapper";

/** Prawy górny róg okna głównego (tekstu gry) względem okna przeglądarki; null, gdy go nie ma. */
export function mainAnchor(doc: Document): Anchor | null {
  const el = doc.getElementById(MAIN_OUTPUT_ID);
  const view = doc.defaultView;
  if (!el || !view) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { top: r.top, right: view.innerWidth - r.right, width: r.width };
}

/**
 * Rusza dokładanie przycisków (opcje czytane na bieżąco); zwraca funkcję, która
 * wszystko cofa. `onScan` woła się przy każdym przeglądzie (m.in. do śledzenia
 * położenia okna głównego) i po każdej zmianie stanu okna.
 */
export function startModalCollapse(doc: Document, getOptions: () => ModalToolsOptions, onScan?: () => void): () => void {
  collapseOrder = [];
  const scan = () => {
    const opts = getOptions();
    doc.querySelectorAll(MODAL).forEach((m) => enhance(m, doc, opts));
    onScan?.();
  };
  scan();
  // Okna klienta są stałe (tylko `hidden`), ale ich zawartość mountuje się leniwie
  // i potrafi przebudować nagłówek, więc sprawdzamy od czasu do czasu.
  const timer = setInterval(scan, 400);

  const onClick = (event: Event) => {
    const target = event.target as Element | null;
    const fadeButton = target?.closest?.(`.${FADE_CLASS}`);
    if (fadeButton) {
      const faded = fadeButton.getAttribute("aria-pressed") !== "true";
      paintFade(fadeButton, faded);
      const modalId = modalOf(fadeButton)?.id;
      if (modalId) getOptions().setFaded(modalId, faded);
      onScan?.();
      return;
    }
    const button = target?.closest?.(`.${COLLAPSE_CLASS}`);
    if (!button) return;
    const collapsed = button.getAttribute("aria-pressed") !== "true";
    paint(button, collapsed);
    const id = modalOf(button)?.id;
    if (id) collapseOrder = collapsed ? [...collapseOrder.filter((x) => x !== id), id] : collapseOrder.filter((x) => x !== id);
    onScan?.();
  };
  // Zamknięte okno otwiera się rozwinięte (inaczej wyglądałoby na zepsute).
  // Zdarzenie klienta nie bąbelkuje, więc nasłuch w fazie przechwytywania.
  const onHidden = (event: Event) => {
    const button = (event.target as Element | null)?.querySelector?.(`.${COLLAPSE_CLASS}`);
    if (button) paint(button, false);
    const id = (event.target as Element).id;
    collapseOrder = collapseOrder.filter((x) => x !== id);
    onScan?.();
  };
  doc.addEventListener("click", onClick, true);
  doc.addEventListener(HIDDEN_EVENT, onHidden, true);

  return () => {
    clearInterval(timer);
    collapseOrder = [];
    doc.removeEventListener("click", onClick, true);
    doc.removeEventListener(HIDDEN_EVENT, onHidden, true);
    doc.querySelectorAll(`.${COLLAPSE_CLASS}, .${FADE_CLASS}`).forEach((el) => el.remove());
  };
}
