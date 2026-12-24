/**
 * Własny rysunek stanu postaci w stopce, niezależny od trybu stopki w kliencie
 * (liczbowy, paski, kafelki). Plugin dokłada jeden własny element tuż przed
 * blokiem statystyk klienta i go odświeża; klienta chowa CSS przez sąsiedztwo
 * (`.fp-vitals + blok klienta`), więc gdy wstawienie się nie uda, zostaje
 * statystyka klienta. Elementów klienta nie ruszamy.
 */
import { visibleVitals, type CharState } from "./vitalsModel";

export const CONTAINER_CLASS = "fp-vitals";

export interface OwnVitalsInput {
  state: CharState;
  form: number | undefined;
  order: readonly string[] | undefined;
}

interface Doc {
  readonly body: HTMLElement;
  querySelector(selector: string): Element | null;
  createElement(tag: string): HTMLElement;
}

/** Najbardziej zewnętrzny blok statystyk klienta w stopce, przed którym wstawiamy swój. */
export function findAnchor(doc: Pick<Doc, "querySelector">): Element | null {
  const inner = doc.querySelector("#footer-layout #char-state-vitals, #footer-layout .footer-vitals");
  if (!inner) return null;
  return inner.closest("#footer-layout .footer-vitals") ?? inner;
}

export function startOwnVitals(doc: Doc, getInput: () => OwnVitalsInput): { refresh(): void; stop(): void } {
  let container: HTMLElement | null = null;
  const items = new Map<string, HTMLElement>();

  const paint = () => {
    const box = container;
    if (!box) return;
    const input = getInput();
    const readings = visibleVitals(input.state, input.order, input.form);
    const seen = new Set<string>();
    readings.forEach((r, i) => {
      seen.add(r.key);
      let el = items.get(r.key);
      if (!el) {
        el = doc.createElement("span");
        el.dataset.vital = r.key;
        const name = doc.createElement("span");
        name.className = "fp-vital__name";
        name.textContent = r.short;
        const value = doc.createElement("span");
        value.className = "fp-vital__value";
        el.append(name, value);
        items.set(r.key, el);
        box.appendChild(el);
      }
      // Tylko zmiany, żeby nie restartować animacji migania przy każdej ramce GMCP.
      const cls = `fp-vital fp-vital--${r.level}${r.alert ? " fp-vital--alert" : ""}${r.unknown ? " fp-vital--unknown" : ""}`;
      if (el.className !== cls) el.className = cls;
      const text = `${r.unknown ? "–" : r.value}/${r.max}`;
      const valueEl = el.lastElementChild as HTMLElement;
      if (valueEl.textContent !== text) valueEl.textContent = text;
      const title = r.unknown ? `${r.name}: brak danych z gry` : `${r.name}: ${text}`;
      if (el.title !== title) el.title = title;
      el.style.order = String(i);
    });
    for (const [key, el] of items) {
      if (!seen.has(key)) {
        el.remove();
        items.delete(key);
      }
    }
  };

  /** Pilnuje, żeby element był przed blokiem klienta (klient potrafi przebudować stopkę). */
  const ensure = () => {
    const forged = doc.body.classList.contains("theme-forged");
    const anchor = forged ? findAnchor(doc) : null;
    if (!anchor) {
      container?.remove();
      return;
    }
    if (!container) {
      container = doc.createElement("div");
      container.className = CONTAINER_CLASS;
    }
    if (container.nextElementSibling !== anchor || container.parentElement !== anchor.parentElement) anchor.parentElement?.insertBefore(container, anchor);
    paint();
  };

  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      ensure();
    });
  };
  const observer = new MutationObserver(schedule);
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  ensure();

  return {
    refresh: ensure,
    stop() {
      observer.disconnect();
      container?.remove();
      container = null;
      items.clear();
    },
  };
}
