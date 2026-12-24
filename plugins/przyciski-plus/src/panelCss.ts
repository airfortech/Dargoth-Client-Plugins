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
  /* Tekst i obramowanie jak przyciski motywu (popup-btn): bez koloru przygaszony tekst
     motywu; z kolorem jasny albo ciemny tekst motywu (--pp-fg). */
  color: var(--pp-fg, var(--popup-text-medium, var(--popup-text)));
  background: linear-gradient(rgba(255,255,255,.10), rgba(0,0,0,.20)),
    var(--pp-bg, color-mix(in srgb, var(--theme-ground, #161a24), var(--theme-text, #f1f5f9) 14%));
  border: 1px solid var(--popup-border-control, color-mix(in srgb, var(--theme-accent, #6da7da) 40%, transparent));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 1px 2px rgba(0,0,0,.5);
  text-shadow: 0 1px 1px rgba(0,0,0,.35);
`;
const BTN_HOVER = `filter: brightness(1.15); color: var(--pp-fg, var(--popup-text-strong, var(--popup-text)));
  border-color: var(--control-rim-hover, var(--popup-accent-border, var(--theme-accent, #6da7da)));`;
const BTN_ACTIVE = `filter: brightness(.92); transform: translateY(1px);`;

export const PANEL_CSS = `
/* Warstwa tuż nad tekstem gry: okna klienta (100), powiadomienia (1104) i okienka innych
   pluginów z jakąkolwiek warstwą leżą nad przyciskami. */
#${PANEL_ID} { z-index: 1; box-sizing: border-box; pointer-events: none; }
#${PANEL_ID} > * { pointer-events: auto; }
#${PANEL_ID}[data-drop] { pointer-events: auto; }
#${PANEL_ID} .pp-btn { ${BTN} }
#${PANEL_ID} .pp-btn:hover:not([disabled]) { ${BTN_HOVER} }
#${PANEL_ID} .pp-btn:active:not([disabled]) { ${BTN_ACTIVE} }
#${PANEL_ID} .pp-btn[aria-expanded="true"] { border-color: var(--theme-accent, #6da7da); box-shadow: 0 0 0 1px var(--theme-accent, #6da7da), 0 1px 2px rgba(0,0,0,.5); }
#${PANEL_ID} .pp-btn[disabled] { opacity: .5; cursor: not-allowed; }
#${PANEL_ID}[data-edit] { outline: 1px dashed color-mix(in srgb, var(--theme-accent, #6da7da) 70%, transparent); outline-offset: 3px; }
#${PANEL_ID}[data-edit] .pp-btn { cursor: grab; }
#${PANEL_ID} .pp-hint { font-size: 12px; opacity: .75; padding: 2px 6px; color: var(--popup-text); }

/* Uchwyty trybu edycji leżą poza ramką (position: absolute), więc nie przestawiają przycisków. */
#${PANEL_ID} .pp-toolbar, #${PANEL_ID} .pp-grip { position: absolute; box-sizing: border-box; user-select: none; touch-action: none; z-index: 1; }
#${PANEL_ID} .pp-toolbar { left: -4px; bottom: calc(100% + 6px); display: flex; flex-wrap: wrap; gap: 4px; width: max-content; white-space: nowrap; }
#${PANEL_ID} .pp-toolbar.pp-below { bottom: auto; top: calc(100% + 6px); }
#${PANEL_ID} .pp-toolbar.pp-clear-grip { bottom: calc(100% + 16px); }
#${PANEL_ID} .pp-toolbar.pp-below.pp-clear-grip { bottom: auto; top: calc(100% + 16px); }
#${PANEL_ID} .pp-toolbar.pp-inside { bottom: auto; top: 4px; }
#${PANEL_ID} .pp-toolbar.pp-inside.pp-clear-grip { top: 14px; }
#${PANEL_ID} .pp-move { cursor: move; touch-action: none; }
#${PANEL_ID} .pp-grip {
  background: color-mix(in srgb, var(--theme-ground, #161a24), var(--theme-accent, #6da7da) 35%);
  border: 1px solid var(--theme-accent, #6da7da); box-shadow: 0 1px 3px rgba(0,0,0,.6);
}
#${PANEL_ID} .pp-grip { border-radius: 3px; }
#${PANEL_ID} .pp-grip--x { top: 50%; width: 8px; height: 28px; margin-top: -14px; cursor: ew-resize; }
#${PANEL_ID} .pp-grip--x.pp-end { left: calc(100% + 4px); }
#${PANEL_ID} .pp-grip--x.pp-start { right: calc(100% + 4px); }
#${PANEL_ID} .pp-grip--y { left: 50%; width: 28px; height: 8px; margin-left: -14px; cursor: ns-resize; }
#${PANEL_ID} .pp-grip--y.pp-end { top: calc(100% + 4px); }
#${PANEL_ID} .pp-grip--y.pp-start { bottom: calc(100% + 4px); }

/* Przełącznik pokaż/ukryj: pierwszy w ramce, cienki pasek (pionowo) albo wąska kolumna (poziomo). */
#${PANEL_ID} .pp-toggle {
  all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  min-width: 18px; min-height: 16px; padding: 0 4px; border-radius: 4px; font-size: 10px; line-height: 1; pointer-events: auto;
  /* Pełne tło: tekst gry pod spodem nie prześwituje. */
  color: color-mix(in srgb, var(--theme-text, #f1f5f9) 75%, var(--theme-ground, #161a24));
  background: var(--theme-ground, #161a24);
  border: 1px solid color-mix(in srgb, var(--theme-accent, #6da7da) 45%, var(--theme-ground, #161a24));
  box-shadow: 0 1px 3px rgba(0,0,0,.6);
  transition: color .15s, border-color .15s;
}
#${PANEL_ID}[data-orient="h"] .pp-toggle { align-self: stretch; }
/* Poziomo przy wyrównaniu do boku: przełącznik na całą wysokość rzędów, ramka robi mu miejsce. */
#${PANEL_ID}[data-toggle] .pp-toggle { position: absolute; }
#${PANEL_ID}[data-toggle="end"] .pp-toggle, #${PANEL_ID}[data-toggle="start"] .pp-toggle { top: 0; bottom: 0; width: 18px; }
#${PANEL_ID}[data-toggle="end"] .pp-toggle { right: 0; }
#${PANEL_ID}[data-toggle="start"] .pp-toggle { left: 0; }
/* Pionowo: nad kolumnami (u dołu przy wyrównaniu do dołu), na całą ich szerokość. */
#${PANEL_ID}[data-toggle="top"] .pp-toggle, #${PANEL_ID}[data-toggle="bottom"] .pp-toggle { left: 0; right: 0; height: 16px; }
#${PANEL_ID}[data-toggle="top"] .pp-toggle { top: 0; }
#${PANEL_ID}[data-toggle="bottom"] .pp-toggle { bottom: 0; }
#${PANEL_ID}[data-toggle="top"] { padding-top: calc(16px + var(--pp-gap, 4px)); }
#${PANEL_ID}[data-toggle="bottom"] { padding-bottom: calc(16px + var(--pp-gap, 4px)); }
#${PANEL_ID}[data-toggle="end"] { padding-right: calc(18px + var(--pp-gap, 4px)); }
#${PANEL_ID}[data-toggle="start"] { padding-left: calc(18px + var(--pp-gap, 4px)); }
#${PANEL_ID} .pp-toggle:hover, #${PANEL_ID} .pp-toggle:focus-visible, #${PANEL_ID}[data-hidden] .pp-toggle { color: var(--theme-text, #f1f5f9); border-color: var(--theme-accent, #6da7da); }
#${PANEL_ID}[data-hidden] .pp-toggle { min-width: 22px; min-height: 22px; font-size: 12px; }

/* Narzędzia trybu edycji (pasek panelu, przyciski sekcji w okienku). */
#${PANEL_ID} .pp-tool, #${POPOVERS_ID} .pp-tool {
  all: unset; opacity: 1; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  height: 22px; padding: 0 8px; border-radius: 4px; font-size: 12px; line-height: 1; white-space: nowrap;
  color: var(--theme-text, #f1f5f9); background: color-mix(in srgb, var(--theme-ground, #161a24), var(--theme-accent, #6da7da) 35%);
  border: 1px solid var(--theme-accent, #6da7da); box-shadow: 0 1px 3px rgba(0,0,0,.6);
}
#${PANEL_ID} .pp-tool:hover, #${POPOVERS_ID} .pp-tool:hover { filter: brightness(1.2); }
#${PANEL_ID} .pp-move { cursor: move; }
/* Znaczek ✎ w rogu przycisku (tryb edycji). */
#${PANEL_ID} .pp-btn, #${POPOVERS_ID} .pp-btn { position: relative; }
#${PANEL_ID}[data-edit] .pp-btn, #${POPOVERS_ID}[data-edit] .pp-btn { padding-right: 24px; }
.pp-pen {
  position: absolute; top: 50%; right: 3px; width: 18px; height: 18px; margin-top: -9px; display: grid; place-items: center;
  border-radius: 3px; font-size: 11px; line-height: 1; cursor: pointer; text-shadow: none;
  color: var(--theme-text, #f1f5f9); background: color-mix(in srgb, var(--theme-ground, #161a24) 70%, transparent);
  border: 1px solid color-mix(in srgb, var(--theme-accent, #6da7da) 70%, transparent);
}
.pp-pen:hover { background: var(--theme-accent, #6da7da); color: var(--theme-ground, #161a24); }

/* Okienka kategorii przy przyciskach. */
/* Sama warstwa nie tworzy kontekstu warstw: okienka kategorii leżą nisko (jak panel), a menu
   i formularz przycisku, chwilowe, wysoko nad oknami klienta. */
#${POPOVERS_ID} { position: static; pointer-events: none; }
/* Powiadomienie klienta leży w warstwie tekstu gry, pod panelem: przykryte przyciski i okienka
   robią się prawie przezroczyste i przepuszczają kliknięcia do powiadomienia. */
#${PANEL_ID} > [data-under-toast], #${POPOVERS_ID} .pp-pop[data-under-toast] { opacity: .12; pointer-events: none; transition: opacity .2s; }
/* Ramka, tło płyty, nagłówek i tytuł daje motyw przez klasy okien klienta
   (managed-panel, floating-panel, managed-panel__header, managed-panel__title),
   więc okienko wygląda jak okno Atlasu i zmienia się z motywem. Tu tylko położenie,
   rozmiar i treść. */
#${POPOVERS_ID} .pp-pop { position: fixed; pointer-events: auto; box-sizing: border-box; z-index: 2; min-width: 0; min-height: 0; }
#${POPOVERS_ID} .pp-pop-head { cursor: default; }
/* Okienko dobiera szerokość do treści, a odstępy nagłówka w Kuźni liczą się w % szerokości okna
   (przy liczeniu szerokości dają 0): przy jednym przycisku okienko wychodziło węższe od nagłówka.
   W okienku jest tylko ✕, więc odstępy są stałe, a tytuł się nie skraca: okienko jest co najmniej
   tak szerokie jak nagłówek. */
#${POPOVERS_ID} .pp-pop-title { flex: none; }
body.theme-forged #${POPOVERS_ID} .pp-pop-head { gap: 9px; padding: 5px 12px 0 15px; }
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
#${POPOVERS_ID} .pp-pop-sec-head { display: flex; align-items: center; gap: 4px; }
#${POPOVERS_ID} .pp-sec-grip { flex: none; cursor: grab; user-select: none; padding: 0 2px; font-size: 14px; line-height: 1; color: var(--popup-text-subtle); }
#${POPOVERS_ID} .pp-sec-grip:hover { color: var(--theme-accent, #6da7da); }
#${POPOVERS_ID} .pp-pop-sec-input, #${POPOVERS_ID} .pp-pop-title-input { flex: 1 1 auto; min-width: 0; height: 24px; font-size: 12px; box-sizing: border-box; }
#${POPOVERS_ID} .pp-pop-title-input { position: relative; z-index: 4; }
#${POPOVERS_ID}[data-edit] .pp-pop-row { min-height: 26px; border: 1px dashed color-mix(in srgb, var(--theme-accent, #6da7da) 35%, transparent); border-radius: 4px; padding: 2px; }
#${POPOVERS_ID} .pp-sec-new { align-self: flex-start; }
/* Menu pod prawym kliknięciem: kolory okien motywu. */
#${POPOVERS_ID} .pp-menu {
  position: fixed; pointer-events: auto; z-index: 10100; min-width: 180px; box-sizing: border-box; padding: 4px;
  display: flex; flex-direction: column; border-radius: 6px;
  background: var(--theme-ground, #161a24); color: var(--popup-text);
  border: 1px solid color-mix(in srgb, var(--theme-accent, #6da7da) 55%, transparent);
  box-shadow: 0 6px 20px rgba(0,0,0,.6);
}
#${POPOVERS_ID} .pp-menu-item {
  all: unset; opacity: 1; box-sizing: border-box; cursor: pointer; padding: 6px 10px; border-radius: 4px;
  font-size: 13px; line-height: 1.2; white-space: nowrap; color: var(--popup-text);
}
#${POPOVERS_ID} .pp-menu-item:hover, #${POPOVERS_ID} .pp-menu-item:focus-visible { background: color-mix(in srgb, var(--theme-accent, #6da7da) 22%, transparent); }
#${POPOVERS_ID} .pp-menu-item.is-danger { color: var(--theme-danger, #de5555); }
#${POPOVERS_ID} .pp-menu-item.is-danger:hover { background: color-mix(in srgb, var(--theme-danger, #de5555) 22%, transparent); }
/* Pozycja z podmenu („Przenieś”): strzałka, podświetlona, gdy podmenu jest rozwinięte. */
#${POPOVERS_ID} .pp-menu-item.has-sub { display: flex; align-items: center; gap: 16px; }
#${POPOVERS_ID} .pp-menu-item.has-sub::after { content: "›"; margin-left: auto; font-size: 15px; line-height: 1; color: var(--popup-text-subtle, currentColor); }
#${POPOVERS_ID} .pp-menu-item[aria-expanded="true"] { background: color-mix(in srgb, var(--theme-accent, #6da7da) 22%, transparent); }
#${POPOVERS_ID} .pp-submenu { z-index: 1; max-height: 60vh; overflow-y: auto; }
/* Formularz przycisku (tryb edycji): okno w stylu okien klienta, nad okienkami kategorii. */
#${POPOVERS_ID} .pp-edit { position: fixed; pointer-events: auto; box-sizing: border-box; z-index: 1041; width: 290px; min-height: 0; overflow: visible; }
#${POPOVERS_ID} .pp-edit-body {
  padding: 10px 12px 12px; overflow: visible;
  background: linear-gradient(180deg, var(--popup-section-bg), color-mix(in srgb, var(--popup-bg) 96%, black));
}
body.theme-forged #${POPOVERS_ID} .pp-edit-body { margin: 0 5px 5px; border-radius: 0 0 4px 4px; }
#${POPOVERS_ID} .pp-edit-form { display: flex; flex-direction: column; gap: 8px; }
#${POPOVERS_ID} .pp-edit-form .popup-input { width: 100%; box-sizing: border-box; }
#${POPOVERS_ID} .pp-edit-foot { display: flex; justify-content: flex-end; }
#${POPOVERS_ID} .pp-pop-empty { font-size: 12px; font-style: italic; color: var(--popup-text-subtle); }
#${POPOVERS_ID} .pp-btn { ${BTN} }
/* W okienkach kategorii obramowanie tylko po najechaniu (szerokość zostaje, więc nic nie skacze). */
#${POPOVERS_ID} .pp-btn { border-color: transparent; }
#${POPOVERS_ID} .pp-btn:hover { ${BTN_HOVER} }
#${POPOVERS_ID} .pp-btn:active { ${BTN_ACTIVE} }
#${POPOVERS_ID}[data-edit] .pp-btn { cursor: grab; }

/* Przeciąganie w trybie edycji: znacznik miejsca (.pp-ph) świeci kolorem akcentu motywu,
   przeciągany element znika ze swojego miejsca, a upuszczony krótko rozbłyska. */
#${PANEL_ID} .pp-ph, #${POPOVERS_ID} .pp-ph {
  flex: none; box-sizing: border-box; border-radius: 4px; pointer-events: auto;
  border: 1px dashed var(--theme-accent, #6da7da);
  background: color-mix(in srgb, var(--theme-accent, #6da7da) 16%, transparent);
  box-shadow: 0 0 8px color-mix(in srgb, var(--theme-accent, #6da7da) 40%, transparent),
    inset 0 0 8px color-mix(in srgb, var(--theme-accent, #6da7da) 25%, transparent);
  animation: pp-ph-in 160ms ease-out, pp-ph-pulse 1.1s ease-in-out 160ms infinite alternate;
}
#${POPOVERS_ID} .pp-ph--sec { width: auto; border-width: 2px; }
#${PANEL_ID} .pp-drag-src.pp-hidden, #${POPOVERS_ID} .pp-drag-src.pp-hidden { display: none; }
#${PANEL_ID} .pp-btn.pp-target {
  border-color: var(--theme-accent, #6da7da);
  box-shadow: 0 0 0 2px var(--theme-accent, #6da7da), 0 0 14px color-mix(in srgb, var(--theme-accent, #6da7da) 70%, transparent);
  filter: brightness(1.2);
}
#${PANEL_ID} .pp-landed, #${POPOVERS_ID} .pp-landed { animation: pp-landed 650ms ease-out; }
@keyframes pp-ph-in { from { opacity: 0; transform: scale(.85); } }
@keyframes pp-ph-pulse {
  to { background: color-mix(in srgb, var(--theme-accent, #6da7da) 26%, transparent);
    box-shadow: 0 0 14px color-mix(in srgb, var(--theme-accent, #6da7da) 65%, transparent),
      inset 0 0 10px color-mix(in srgb, var(--theme-accent, #6da7da) 35%, transparent); }
}
@keyframes pp-landed {
  from { box-shadow: 0 0 0 2px var(--theme-accent, #6da7da), 0 0 16px color-mix(in srgb, var(--theme-accent, #6da7da) 80%, transparent); }
}
@media (prefers-reduced-motion: reduce) {
  #${PANEL_ID} .pp-ph, #${POPOVERS_ID} .pp-ph, #${PANEL_ID} .pp-landed, #${POPOVERS_ID} .pp-landed { animation: none; }
}
/* Okno logowania klienta (body.auth-open): panel i okienka chowają się pod nim. */
body.auth-open #${PANEL_ID}, body.auth-open #${POPOVERS_ID} { visibility: hidden; }
`;
