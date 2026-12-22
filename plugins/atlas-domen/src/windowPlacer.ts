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
import { GAME_ID, measure, type Measure } from "../../../shared/placement";
import { computeRect, type Rect, type WindowPos } from "./windowPos";

export { GAME_ID, measure };
export type { Measure };

export const PLACER_STYLE_ID = "atlas-domen-pos";
const PANEL = ".floating-panel.floating-panel:has(.ad-root)";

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
