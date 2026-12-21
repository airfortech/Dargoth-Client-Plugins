/**
 * Przyciski okna (ustawienia, reset, blokada, pin, osobne okno, zamknij)
 * schowane pod jednym przyciskiem ⋯ w nagłówku okna. Rozwijają się po jego
 * kliknięciu, jako pasek pod nagłówkiem, i zwijają się po kliknięciu poza nim,
 * po Escape albo po użyciu przycisku (poza ustawieniami, które mają własne menu).
 *
 * Przyciski zostają tymi samymi elementami klienta, więc działają jak zawsze;
 * plugin tylko dokłada przycisk ⋯. Stan (otwarte/zwinięte) jest na nim samym
 * (`aria-expanded`), bo klient ustawia `class` nagłówka od nowa przy zmianie
 * układu i kasuje cudze klasy. Styl: windowMenuCss.ts.
 */
const HEADER = ".managed-panel__header";
const BUTTONS = ".managed-panel__window-buttons";
const TOGGLE_CLASS = "ui-more";
/** Kopia przycisku zamknięcia obok ⋯ (widoczna tylko w wariancie „⋯ i ×”, zob. CSS). */
const CLOSE_CLASS = "ui-close";
const REAL_CLOSE = `${BUTTONS} > .panel-button--close`;

const ELLIPSIS =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">' +
  '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';

/** Nagłówek pojedynczego okna z przyciskami okna; pasek kart ma własny układ. */
function isWindowHeader(header: Element): boolean {
  return header.matches(HEADER) && !header.classList.contains("tab-group-tabbar") && header.querySelector(BUTTONS) !== null;
}

/**
 * W Kuźni, gdy Forge+ ma włączone własne zawijanie (jego przycisk ⋯, klasa
 * `kp-more`), rządzi on i ustępujemy, żeby nie było dwóch przycisków. Poza
 * Kuźnią przycisk Forge+ jest niewidoczny, więc nie przeszkadza.
 */
function forgeOwns(header: Element, doc: Document): boolean {
  return doc.body.classList.contains("theme-forged") && header.querySelector(":scope > .kp-more") !== null;
}

function enhance(header: Element, doc: Document): void {
  if (!isWindowHeader(header)) return;
  const own = header.querySelector(`:scope > .${TOGGLE_CLASS}`);
  if (forgeOwns(header, doc)) {
    own?.remove();
    header.querySelector(`:scope > .${CLOSE_CLASS}`)?.remove();
    return;
  }
  if (!own) addToggle(header, doc);
  syncClose(header, doc);
}

function addToggle(header: Element, doc: Document): void {
  const toggle = doc.createElement("button");
  toggle.type = "button";
  toggle.className = `panel-button panel-button--more ${TOGGLE_CLASS}`;
  toggle.title = "Przyciski okna";
  toggle.setAttribute("aria-haspopup", "true");
  toggle.setAttribute("aria-expanded", "false");
  toggle.innerHTML = ELLIPSIS;
  header.appendChild(toggle);
}

/**
 * Własny przycisk × za ⋯, który klika prawdziwy (ten zostaje w zwiniętym
 * pasku). Kopia, bo prawdziwy leży w kontenerze klienta i nie da się go
 * przestawić za ⋯ samym CSS. Okno bez zamykania nie dostaje ×.
 */
function syncClose(header: Element, doc: Document): void {
  const own = header.querySelector(`:scope > .${CLOSE_CLASS}`);
  const real = header.querySelector(REAL_CLOSE);
  if (!real) {
    own?.remove();
    return;
  }
  if (own) return;
  const button = doc.createElement("button");
  button.type = "button";
  button.className = `panel-button panel-button--close ${CLOSE_CLASS}`;
  button.title = real.getAttribute("title") ?? "Zamknij";
  header.appendChild(button);
}

const toggleOf = (header: Element) => header.querySelector(`:scope > .${TOGGLE_CLASS}`);
const isOpen = (header: Element) => toggleOf(header)?.getAttribute("aria-expanded") === "true";

function setOpen(header: Element, open: boolean): void {
  toggleOf(header)?.setAttribute("aria-expanded", String(open));
}

function closeAll(doc: Document, except?: Element | null): void {
  doc.querySelectorAll(`${HEADER} > .${TOGGLE_CLASS}[aria-expanded="true"]`).forEach((t) => {
    if (t.parentElement !== except) setOpen(t.parentElement!, false);
  });
}

/** Nagłówek, w którym jest nasz ⋯ (najbliższy przodek elementu). */
const headerOf = (el: Element) => el.closest(`${HEADER}:has(> .${TOGGLE_CLASS})`);

/** Rusza obserwację nagłówków; zwraca funkcję, która wszystko cofa. */
export function startWindowMenu(doc: Document): () => void {
  const scan = () => doc.querySelectorAll(HEADER).forEach((h) => enhance(h, doc));
  scan();

  // Klient dokłada i wymienia nagłówki (okna otwierane, układ przebudowany).
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => { scheduled = false; scan(); });
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  // Zmiana motywu (klasa na body) zmienia, kto rządzi w nagłówkach.
  const themeObserver = new MutationObserver(scan);
  themeObserver.observe(doc.body, { attributes: true, attributeFilter: ["class"] });

  const onClick = (event: Event) => {
    const target = event.target as Element | null;
    if (!target?.closest) return;
    const toggle = target.closest(`.${TOGGLE_CLASS}`);
    if (toggle) {
      const header = toggle.parentElement;
      if (!header) return;
      const open = !isOpen(header);
      closeAll(doc, header);
      setOpen(header, open);
      return;
    }
    const close = target.closest(`.${CLOSE_CLASS}`);
    if (close) {
      close.parentElement?.querySelector<HTMLElement>(REAL_CLOSE)?.click();
      return;
    }
    const header = headerOf(target);
    const insideButtons = header && target.closest(BUTTONS);
    if (insideButtons && target.closest("button") && !target.closest(".panel-button--settings, .popup-menu__toggle")) {
      // Użyty przycisk (blokada, pin, osobne okno, zamknij): pasek już niepotrzebny.
      setOpen(header, false);
      return;
    }
    // Własne menu ustawień okna jest poza nagłówkiem; kliknięcie w nie nie zwija paska.
    if (!header && !target.closest(".popup-popover, .popup-menu")) closeAll(doc);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") closeAll(doc);
  };
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("keydown", onKey);

  return () => {
    observer.disconnect();
    themeObserver.disconnect();
    doc.removeEventListener("click", onClick, true);
    doc.removeEventListener("keydown", onKey);
    doc.querySelectorAll(`.${TOGGLE_CLASS}, .${CLOSE_CLASS}`).forEach((el) => el.remove());
  };
}
