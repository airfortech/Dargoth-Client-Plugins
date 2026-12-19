/**
 * Styl zwiniętego dużego okna (przycisk w modalCollapse.ts ma aria-pressed="true"):
 * tylko pasek nagłówka, bez przyciemnienia, a kliknięcia poza paskiem przechodzą
 * do gry. Pasek jest przypięty do prawego górnego rogu okna głównego (obszaru
 * tekstu gry), a gdy go nie ma, do rogu strony.
 *
 * `:not(#ui-plus)` podbija specyficzność o selektor z id, bo klient i motywy
 * (Kuźnia) stylizują okno własnymi regułami. Jedyny `!important` to `z-index`:
 * klient ustawia go inline (1055, 1065... dla kolejnych okien), a zwinięty pasek
 * ma leżeć pod każdym pełnym oknem, także otwartym wcześniej.
 */
const COLLAPSED = `body .app-modal:has(> .app-modal__dialog > .app-modal__header > .ui-collapse[aria-pressed="true"]):not(#ui-plus)`;

/** Prostokąt okna głównego względem okna przeglądarki (px). */
export interface Anchor {
  top: number;
  /** Odległość prawej krawędzi okna głównego od prawej krawędzi okna przeglądarki. */
  right: number;
  width: number;
}

/** Zwinięty pasek w stosie: id okna i odsunięcie od góry okna głównego (px). */
export interface StackItem {
  id: string;
  offset: number;
}

export const BAR_WIDTH = 360;

/** Tuż pod pierwszym oknem klienta (1055); zob. BASE_Z w appModal.ts. */
export const COLLAPSED_Z = 1054;

export function modalCollapseCss(anchor: Anchor | null, stack: StackItem[] = []): string {
  const place = anchor
    ? `  position: fixed;
  top: ${Math.round(anchor.top)}px;
  right: ${Math.round(anchor.right)}px;
  width: min(${BAR_WIDTH}px, ${Math.max(1, Math.round(anchor.width))}px);
  max-width: min(${BAR_WIDTH}px, ${Math.max(1, Math.round(anchor.width))}px);`
    : `  width: min(${BAR_WIDTH}px, 100%);
  max-width: min(${BAR_WIDTH}px, 100%);`;
  return `
${COLLAPSED} {
  z-index: ${COLLAPSED_Z} !important;
  justify-content: flex-end;
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  pointer-events: none;
}
${COLLAPSED} > .app-modal__dialog {
  pointer-events: auto;
${place}
  height: auto;
  max-height: none;
}
${COLLAPSED} > .app-modal__dialog > :not(.app-modal__header) {
  display: none;
}
${stackRules(anchor, stack)}`;
}

/**
 * Kilka zwiniętych okien układa się jedno pod drugim (w kolejności zwijania),
 * zamiast nakładać się w tym samym rogu. Reguła na id okna wygrywa z ogólną.
 */
function stackRules(anchor: Anchor | null, stack: StackItem[]): string {
  const base = anchor ? Math.round(anchor.top) : 0;
  return stack
    .filter((item) => item.offset > 0 && /^[A-Za-z][\w-]*$/.test(item.id))
    .map(
      (item) =>
        `body #${item.id}.app-modal:has(> .app-modal__dialog > .app-modal__header > .ui-collapse[aria-pressed="true"]):not(#ui-plus) > .app-modal__dialog {\n  top: ${base + Math.round(item.offset)}px;\n}\n`,
    )
    .join("");
}
