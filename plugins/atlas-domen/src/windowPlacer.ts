/**
 * Przykłada położenie z ustawień do pływającego okna atlasu.
 *
 * Klient ustawia oknu `left/top/width/height` w atrybucie `style` (React),
 * więc jedyne, co wygrywa bez zmiany elementów klienta, to własny `<style>`
 * z `!important`. Okno znajdujemy po naszej treści (`:has(.ad-root)`);
 * okno zadokowane (przypięte do boku) nie ma klasy `floating-panel`, więc
 * zostaje nietknięte. Zależy od klas klienta `floating-panel`,
 * `floating-panel__edge` i od id `main_text_output_msg_wrapper` (tekst gry).
 */
import { computeRect, type Rect, type WindowPos } from "./windowPos";

export const PLACER_STYLE_ID = "atlas-domen-pos";
export const GAME_ID = "main_text_output_msg_wrapper";
const PANEL = ".floating-panel.floating-panel:has(.ad-root)";

export interface Measure {
  view: { width: number; height: number };
  /** Okno gry; null, gdy klient go nie pokazuje. */
  game: Rect | null;
}

export function measure(doc: Document): Measure {
  const root = doc.documentElement;
  const view = { width: root.clientWidth, height: root.clientHeight };
  const el = doc.getElementById(GAME_ID);
  const r = el?.getBoundingClientRect();
  const game = r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
  return { view, game };
}

/** Prostokąt okna albo null (tryb swobodny). Bez okna gry liczymy od strony. */
export function targetRect(pos: WindowPos, m: Measure): Rect | null {
  if (pos.mode === "free") return null;
  const page = { left: 0, top: 0, ...m.view };
  return computeRect(pos, pos.mode === "game" ? (m.game ?? page) : page, m.view);
}

export function placerCss(r: Rect | null): string {
  if (!r) return "";
  return `${PANEL} { left: ${r.left}px !important; top: ${r.top}px !important; width: ${r.width}px !important; height: ${r.height}px !important; max-height: none !important; }
${PANEL} > .floating-panel__edge { display: none; }`;
}

export function createWindowPlacer(doc: Document, get: () => WindowPos) {
  const style = doc.createElement("style");
  style.id = PLACER_STYLE_ID;
  doc.head.appendChild(style);

  const update = () => {
    const css = placerCss(targetRect(get(), measure(doc)));
    if (style.textContent !== css) style.textContent = css;
  };

  // Okno gry zmienia się, gdy zmienisz układ klienta albo wielkość strony.
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => update()) : null;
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
  // Zapas na zmiany, których obserwator nie widzi (np. nowy element okna gry).
  const timer = setInterval(() => {
    watch();
    update();
  }, 2000);
  update();

  return {
    update,
    dispose() {
      clearInterval(timer);
      ro?.disconnect();
      style.remove();
    },
  };
}
