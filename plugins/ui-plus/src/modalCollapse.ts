/**
 * Zwijanie dużych okien klienta (Ustawienia, Wtyczki, Klawisze, Skrypty, Miejsca)
 * do samego nagłówka.
 *
 * Takie okno zakrywa całą stronę przyciemnionym tłem, więc zmiany w ustawieniach
 * widać dopiero po jego zamknięciu. Plugin dokłada w nagłówku okna przycisk,
 * który zwija je do paska z tytułem w prawym górnym rogu: tło znika, kliknięcia
 * przechodzą do gry, a przycisk rozwija okno z powrotem.
 *
 * Stan jest na własnym przycisku (`aria-pressed`), nie na elementach klienta
 * (klient przebudowuje klasy). Styl: `modalCollapseCss`.
 */
import type { Anchor, StackItem } from "./modalCollapseCss";

const MODAL = ".app-modal";
const BIG_DIALOG = ".app-modal__dialog--xl, .app-modal__dialog--keys, .app-modal__dialog--automation";
const HEADER = ".app-modal__header";
export const COLLAPSE_CLASS = "ui-collapse";
const HIDDEN_EVENT = "app-modal:hidden";

const ICON_UP =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const ICON_DOWN =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

const TITLE_COLLAPSE = "Zwiń okno do nagłówka";
const TITLE_EXPAND = "Rozwiń okno";

function paint(button: Element, collapsed: boolean): void {
  button.setAttribute("aria-pressed", String(collapsed));
  button.setAttribute("title", collapsed ? TITLE_EXPAND : TITLE_COLLAPSE);
  button.innerHTML = collapsed ? ICON_DOWN : ICON_UP;
}

/** Dokłada przycisk do dużego okna, jeśli go jeszcze nie ma. */
function enhance(modal: Element, doc: Document): void {
  const dialog = modal.querySelector(":scope > .app-modal__dialog");
  if (!dialog?.matches(BIG_DIALOG)) return;
  const header = dialog.querySelector(`:scope > ${HEADER}`);
  if (!header || header.querySelector(`:scope > .${COLLAPSE_CLASS}`)) return;
  const button = doc.createElement("button");
  button.type = "button";
  // Wygląd przycisku zamknij z klienta; bez `data-modal-dismiss`, więc niczego nie zamyka.
  button.className = `app-modal__close ${COLLAPSE_CLASS}`;
  paint(button, false);
  const close = header.querySelector(":scope > .app-modal__close");
  header.insertBefore(button, close);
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
 * Rusza dokładanie przycisków; zwraca funkcję, która wszystko cofa.
 * `onScan` woła się przy każdym przeglądzie (m.in. do śledzenia położenia okna głównego).
 */
export function startModalCollapse(doc: Document, onScan?: () => void): () => void {
  collapseOrder = [];
  const scan = () => {
    doc.querySelectorAll(MODAL).forEach((m) => enhance(m, doc));
    onScan?.();
  };
  scan();
  // Okna klienta są stałe (tylko `hidden`), ale ich zawartość mountuje się leniwie
  // i potrafi przebudować nagłówek, więc sprawdzamy od czasu do czasu.
  const timer = setInterval(scan, 400);

  const onClick = (event: Event) => {
    const button = (event.target as Element | null)?.closest?.(`.${COLLAPSE_CLASS}`);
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
    doc.querySelectorAll(`.${COLLAPSE_CLASS}`).forEach((el) => el.remove());
  };
}
