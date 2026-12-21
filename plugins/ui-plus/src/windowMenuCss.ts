/**
 * Styl do windowMenu.ts, w każdym motywie: tylko zmienne kolorów klienta
 * (`--popup-*`, które definiuje każdy motyw) z neutralnymi wartościami zapasowymi.
 * Przyciski okna są zwinięte, dopóki przycisk ⋯ nie ma aria-expanded="true".
 * Selektory z `body` i `:has` mają pierwszeństwo przed regułami zwężonego
 * nagłówka klienta (`.managed-panel__header--stacked ...`).
 *
 * Tryb „narrow”: to samo, ale tylko w nagłówkach, które klient uznał za za wąskie
 * (klasa `managed-panel__header--stacked`: tytuł i przyciski nad własnymi
 * przyciskami okna). Klient mierzy to bez tej klasy, więc zwinięte przyciski
 * nie zaburzają pomiaru.
 *
 * `keepClose`: obok ⋯ zostaje po prawej przycisk zamknięcia (kopia z windowMenu.ts),
 * a w rozwiniętym pasku nie ma go drugi raz.
 */
export type FoldCssMode = "narrow" | "always";

const STACKED = ".managed-panel__header--stacked";

export function windowMenuCss(mode: FoldCssMode, keepClose = false): string {
  const only = mode === "narrow" ? STACKED : "";
  // `:not(#ui-plus)` dodaje selektor z id: wygrywa z regułami innych pluginów i
  // motywów, także tych dla wąskiego nagłówka (np. `.theme-forged ... --stacked
  // .managed-panel__window-buttons`, 5 klas), bez `!important`.
  const H = `body .managed-panel .managed-panel__header:has(> .ui-more)${only}:not(#ui-plus)`;
  const OPEN = ':has(> .ui-more[aria-expanded="true"])';
  const close = keepClose
    ? `${H} > .ui-close {
  display: inline-block;
  flex: 0 0 auto;
  margin-left: 2px;
}
body .managed-panel .managed-panel__header:has(> .ui-more)${STACKED}:not(#ui-plus) > .ui-close {
  grid-area: buttons;
  justify-self: end;
  align-self: center;
}
body .managed-panel .managed-panel__header:has(> .ui-close)${STACKED}:not(#ui-plus) > .ui-more {
  margin-right: calc(var(--panel-btn-size, 20px) + 4px);
}
${H} .managed-panel__window-buttons > .panel-button--close {
  display: none;
}
`
    : "";
  return `
.ui-more, .ui-close { display: none; }
${H} { position: relative; }
${H} > .ui-more {
  display: inline-flex;
  flex: 0 0 auto;
  margin-left: 4px;
}
body .managed-panel .managed-panel__header:has(> .ui-more)${STACKED}:not(#ui-plus) > .ui-more {
  grid-area: buttons;
  justify-self: end;
}
${H} .managed-panel__window-buttons {
  display: none;
}
${H}${OPEN} { z-index: 50; }
${H}${OPEN} .managed-panel__window-buttons {
  display: flex;
  position: absolute;
  /* Nagłówek w układzie siatki (wąskie okno) ustawia pasek w swoim polu; pasek
     ma wisieć pod całym nagłówkiem. */
  grid-area: auto;
  top: calc(100% - 2px);
  right: 8px;
  z-index: 40;
  align-items: center;
  gap: 2px;
  padding: 4px 6px;
  background:
    linear-gradient(var(--popup-control-bg, #252525), var(--popup-control-bg, #252525)),
    var(--popup-bg, #1a1a1a);
  border: 1px solid var(--popup-border, #555);
  border-radius: 4px;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
}

/* Kuźnia ma przezroczyste tło okien (obraz pod spodem): pasek dostaje własne, pełne. */
body.theme-forged .managed-panel .managed-panel__header:has(> .ui-more[aria-expanded="true"])${only}:not(#ui-plus) .managed-panel__window-buttons {
  background: var(--iron, #1c1a17);
  border-color: var(--bronze-dim, #6b5a3a);
}
${close}`;
}
