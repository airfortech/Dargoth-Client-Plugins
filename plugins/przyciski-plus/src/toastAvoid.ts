/**
 * Powiadomienia klienta leżą w oknie gry, w tej samej warstwie co tekst gry (okno gry ma maskę,
 * która zamyka je w swojej warstwie), więc żadna warstwa (z-index) panelu nie postawi ich nad
 * przyciskami. Zamiast tego przyciski i okienka, na które wchodzi powiadomienie, dostają znacznik:
 * CSS robi je prawie przezroczystymi i przepuszcza kliknięcia do powiadomienia.
 *
 * Opiera się na elementach klienta `#notification-center` i `.toast-stack` (tylko odczyt).
 */

/** Atrybut na własnych elementach pluginu, przykrytych przez powiadomienie. */
export const UNDER_TOAST = "data-under-toast";

const CENTER_ID = "notification-center";
const TOASTS = `#${CENTER_ID} .toast-stack > *`;

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0 &&
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Ustawia znacznik na elementach, na które wchodzi któreś powiadomienie, i zdejmuje z pozostałych. */
export function markUnderToasts(doc: Document, targets: Element[]): void {
  const toasts = Array.from(doc.querySelectorAll(TOASTS)).map((t) => t.getBoundingClientRect());
  for (const el of targets) {
    const r = el.getBoundingClientRect();
    const under = toasts.some((t) => overlaps(t, r));
    if (under) el.setAttribute(UNDER_TOAST, "");
    else el.removeAttribute(UNDER_TOAST);
  }
}

/**
 * Pilnuje powiadomień: przelicza przy każdej zmianie w obszarze powiadomień (pojawienie się,
 * zniknięcie, rozwinięcie) i jeszcze dwa razy po niej, bo powiadomienie wjeżdża z animacją.
 * Co 2 s sprawdza, czy obszar powiadomień nie powstał od nowa (zmiana układu klienta).
 */
export function watchToasts(doc: Document, targets: () => Element[]): () => void {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const update = () => markUnderToasts(doc, targets());
  const schedule = () => {
    update();
    for (const ms of [250, 700]) {
      const t = setTimeout(() => {
        timers.delete(t);
        update();
      }, ms);
      timers.add(t);
    }
  };
  const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(schedule) : null;
  let observed: Element | null = null;
  const attach = () => {
    const el = doc.getElementById(CENTER_ID);
    if (!mo || el === observed) return;
    mo.disconnect();
    observed = el;
    if (el) mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
    update();
  };
  attach();
  const poll = setInterval(() => {
    attach();
    update();
  }, 2000);
  return () => {
    mo?.disconnect();
    clearInterval(poll);
    for (const t of timers) clearTimeout(t);
    timers.clear();
    for (const el of targets()) el.removeAttribute(UNDER_TOAST);
  };
}
