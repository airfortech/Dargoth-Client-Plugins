export const PANEL_STYLE_ID = "przyciski-plus-style";
export const PANEL_ID = "przyciski-plus-panel";
export const POPOVERS_ID = "przyciski-plus-popovers";

/*
 * Wygląd przycisków panelu i okienek kategorii. Kolory biorą się ze zmiennych
 * motywu (--theme-*, --popup-*), więc pasują do każdego motywu; kolor przycisku
 * przychodzi w --pp-bg / --pp-fg ustawianych na samym przycisku.
 * Reguły zaczynają się od id, więc wygrywają z regułami motywu dla .popup-btn.
 */
// Klient ma globalne `button { opacity: .75 }`: przyciski mają być pełne, więc opacity: 1.
const BTN = `
  opacity: 1;
  box-sizing: border-box; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  padding: 4px 12px; border-radius: 4px; font: inherit; font-size: 13px; line-height: 1.3; cursor: pointer;
  color: var(--pp-fg, var(--popup-text));
  background: linear-gradient(rgba(255,255,255,.10), rgba(0,0,0,.20)),
    var(--pp-bg, color-mix(in srgb, var(--theme-ground, #161a24), var(--theme-text, #f1f5f9) 14%));
  border: 1px solid color-mix(in srgb, var(--pp-bg, var(--theme-accent, #6da7da)) 55%, #000 45%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 1px 2px rgba(0,0,0,.5);
  text-shadow: 0 1px 1px rgba(0,0,0,.35);
`;
const BTN_HOVER = `filter: brightness(1.15); border-color: var(--theme-accent, #6da7da);`;
const BTN_ACTIVE = `filter: brightness(.92); transform: translateY(1px);`;

export const PANEL_CSS = `
#${PANEL_ID} { z-index: 900; box-sizing: border-box; pointer-events: none; align-content: flex-start; align-items: flex-start; }
#${PANEL_ID} > * { pointer-events: auto; }
#${PANEL_ID} .pp-btn { ${BTN} }
#${PANEL_ID} .pp-btn:hover:not([disabled]) { ${BTN_HOVER} }
#${PANEL_ID} .pp-btn:active:not([disabled]) { ${BTN_ACTIVE} }
#${PANEL_ID} .pp-btn[aria-expanded="true"] { border-color: var(--theme-accent, #6da7da); box-shadow: 0 0 0 1px var(--theme-accent, #6da7da), 0 1px 2px rgba(0,0,0,.5); }
#${PANEL_ID} .pp-btn[disabled] { opacity: .5; cursor: not-allowed; }
#${PANEL_ID}[data-edit] { outline: 1px dashed color-mix(in srgb, var(--theme-accent, #6da7da) 70%, transparent); outline-offset: 3px; }
#${PANEL_ID}[data-edit] .pp-btn { cursor: grab; }
#${PANEL_ID} .pp-over { outline: 2px solid var(--theme-accent, #6da7da); outline-offset: 1px; }
#${PANEL_ID} .pp-hint { font-size: 12px; opacity: .75; padding: 2px 6px; color: var(--popup-text); }

/* Uchwyty trybu edycji leżą poza ramką (position: absolute), więc nie przestawiają przycisków. */
#${PANEL_ID} .pp-handle, #${PANEL_ID} .pp-grip {
  position: absolute; box-sizing: border-box; user-select: none; touch-action: none; z-index: 1;
  background: color-mix(in srgb, var(--theme-ground, #161a24), var(--theme-accent, #6da7da) 35%);
  border: 1px solid var(--theme-accent, #6da7da); color: var(--theme-text, #f1f5f9);
  box-shadow: 0 1px 3px rgba(0,0,0,.6);
}
#${PANEL_ID} .pp-handle { left: -4px; bottom: calc(100% + 6px); padding: 1px 8px; border-radius: 4px 4px 0 0; font-size: 12px; line-height: 18px; cursor: move; white-space: nowrap; }
#${PANEL_ID} .pp-handle.pp-below { bottom: auto; top: calc(100% + 6px); border-radius: 0 0 4px 4px; }
#${PANEL_ID} .pp-grip { border-radius: 3px; }
#${PANEL_ID} .pp-grip--x { top: 50%; width: 8px; height: 28px; margin-top: -14px; cursor: ew-resize; }
#${PANEL_ID} .pp-grip--x.pp-end { left: calc(100% + 4px); }
#${PANEL_ID} .pp-grip--x.pp-start { right: calc(100% + 4px); }
#${PANEL_ID} .pp-grip--y { left: 50%; width: 28px; height: 8px; margin-left: -14px; cursor: ns-resize; }
#${PANEL_ID} .pp-grip--y.pp-end { top: calc(100% + 4px); }
#${PANEL_ID} .pp-grip--y.pp-start { bottom: calc(100% + 4px); }

/* Okienka kategorii przy przyciskach. */
#${POPOVERS_ID} { position: fixed; inset: 0; z-index: 901; pointer-events: none; }
/* Ramka, tło płyty, nagłówek i tytuł daje motyw przez klasy okien klienta
   (managed-panel, floating-panel, managed-panel__header, managed-panel__title),
   więc okienko wygląda jak okno Atlasu i zmienia się z motywem. Tu tylko położenie,
   rozmiar i treść. */
#${POPOVERS_ID} .pp-pop { position: fixed; pointer-events: auto; box-sizing: border-box; z-index: auto; min-width: 0; min-height: 0; }
#${POPOVERS_ID} .pp-pop-head { cursor: default; }
#${POPOVERS_ID} .pp-pop-title { flex: 0 1 auto; }
#${POPOVERS_ID} .pp-pop-close { all: unset; cursor: pointer; margin-left: auto; flex: none; width: 22px; height: 22px; display: grid; place-items: center; border-radius: 4px;
  color: var(--popup-text-subtle); font-size: 13px; position: relative; z-index: 4; }
#${POPOVERS_ID} .pp-pop-close:hover { color: var(--popup-text); background: color-mix(in srgb, var(--theme-danger, #de5555) 35%, transparent); }
/* Treść: tło jak panel boczny Atlasu; przewija się pod nagłówkiem. */
#${POPOVERS_ID} .pp-pop-body {
  flex: 1 1 auto; min-height: 0; overflow: auto; box-sizing: border-box;
  display: flex; flex-direction: column; gap: 8px; padding: 10px 12px 12px;
  background: linear-gradient(180deg, var(--popup-section-bg), color-mix(in srgb, var(--popup-bg) 96%, black));
}
/* Kuźnia ma wewnętrzną ramkę 4 px od krawędzi okna: treść leży wewnątrz niej, żeby pas
   płyty przy krawędzi był taki sam dookoła jak przy nagłówku. */
body.theme-forged #${POPOVERS_ID} .pp-pop-body { margin: 0 5px 5px; border-radius: 0 0 4px 4px; }
#${POPOVERS_ID} .pp-pop-sec { display: flex; flex-direction: column; gap: 4px; }
#${POPOVERS_ID} .pp-pop-sec-title { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--popup-text-subtle); }
#${POPOVERS_ID} .pp-pop-row { display: flex; flex-wrap: wrap; gap: 4px; }
#${POPOVERS_ID} .pp-pop-empty { font-size: 12px; font-style: italic; color: var(--popup-text-subtle); }
#${POPOVERS_ID} .pp-btn { ${BTN} }
#${POPOVERS_ID} .pp-btn:hover { ${BTN_HOVER} }
#${POPOVERS_ID} .pp-btn:active { ${BTN_ACTIVE} }
#${POPOVERS_ID}[data-edit] .pp-btn { cursor: grab; }
#${POPOVERS_ID} .pp-over { outline: 2px solid var(--theme-accent, #6da7da); outline-offset: 1px; }
`;
