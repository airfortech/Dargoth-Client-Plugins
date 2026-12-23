// Style okna Atlasu. Ramka i panel biorą kolory z motywu (--popup-*); trasy,
// punkty i podpisy leżą na pergaminie grafiki, więc mają stałe kolory.
export const ATLAS_CSS = `
.ad-root {
  --ad-ship: #1d5a78; --ad-cart: #8a2f17; --ad-ink: #24180c; --ad-paper: #efe0bd; --ad-sel: #b8352a;
  --ad-ship-ui: #6fb0d0; --ad-cart-ui: #d98466;
  /* linie tras: jaśniejsze i nasycone, żeby odcinały się od mapy */
  --ad-ship-line: #0a66a2; --ad-cart-line: #9c230a;
  --ad-head-font: "Cinzel", Georgia, serif; --ad-body-font: "EB Garamond", Georgia, serif;
  --ad-line: color-mix(in srgb, var(--popup-accent) 40%, transparent);
  --ad-line-soft: color-mix(in srgb, var(--popup-accent) 22%, transparent);
  /* tekst na tle akcentu (w motywie Kuźnia --popup-bg jest przezroczyste) */
  --ad-on-accent: color-mix(in srgb, var(--popup-accent) 12%, #0d0b08);
  container-type: inline-size;
  height: 100%; box-sizing: border-box; display: flex; flex-direction: column; min-height: 0;
  color: var(--popup-text); outline: none; font-family: var(--ad-body-font);
}
.ad-root *, .ad-root *::before, .ad-root *::after { box-sizing: border-box; }
.ad-root svg { flex: none; }

/* pasek narzędzi: mapy z lewej, wyszukiwarka na środku, przełączniki z prawej */
.ad-bar { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 16px;
  padding: 8px 12px 8px 14px; border-bottom: 1px solid color-mix(in srgb, var(--popup-accent) 50%, transparent);
  background: linear-gradient(180deg, color-mix(in srgb, var(--popup-section-bg) 100%, white 4%), var(--popup-section-bg));
  box-shadow: 0 1px 0 rgba(0,0,0,.6); position: relative; z-index: 3; }
.ad-bar-l, .ad-bar-r { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ad-bar-r { justify-content: flex-end; gap: 6px; }
.ad-brand { display: flex; color: var(--popup-accent); }
.ad-brand svg { width: 22px; height: 22px; }

.ad-tabs { display: flex; border: 1px solid var(--ad-line); border-radius: 4px; overflow: hidden; flex: none; }
.ad-tab { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; height: 26px;
  /* Cinzel to same wersaliki z dużym zapasem nad literami, więc tekst siedzi
     ok. 1,25 px za wysoko; górny margines 2,5 px przesuwa go na środek. */
  padding: 2.5px 14px 0;
  font: 600 11.5px/1 var(--ad-head-font); letter-spacing: .12em; text-transform: uppercase; color: color-mix(in srgb, var(--popup-text) 65%, transparent); white-space: nowrap; }
.ad-tab + .ad-tab { border-left: 1px solid var(--ad-line); }
.ad-tab[aria-selected="true"] { color: var(--ad-on-accent); background: var(--popup-accent); }
.ad-tab:not([aria-selected="true"]):hover { color: var(--popup-text); background: color-mix(in srgb, var(--popup-accent) 14%, transparent); }
.ad-tab:focus-visible, .ad-chip:focus-visible, .ad-btn:focus-visible, .ad-zoom button:focus-visible { outline: 1px solid var(--popup-accent); outline-offset: 1px; }

.ad-search-box { justify-self: center; display: flex; align-items: center; gap: 7px; width: 100%; max-width: 300px; min-width: 140px; padding: 5px 12px;
  border: 1px solid var(--ad-line); border-radius: 999px; color: var(--popup-text-subtle);
  background: color-mix(in srgb, var(--popup-bg) 70%, black); }
.ad-search-box:focus-within { border-color: var(--popup-accent); color: var(--popup-accent); }
.ad-search-box svg { width: 15px; height: 15px; }
.ad-root .ad-search { all: unset; flex: 1; min-width: 0; font: 15px/1.2 var(--ad-body-font); color: var(--popup-text); }
/* klient rysuje ramkę i cień każdemu input[type=search]:focus; tu ramką jest .ad-search-box */
.ad-root .ad-search-box input.ad-search:is(:focus, :focus-visible) { outline: none; border: 0; box-shadow: none; background: transparent; }
.ad-root .ad-search::placeholder { color: var(--popup-text-subtle); font-style: italic; }
.ad-root .ad-search::-webkit-search-cancel-button { filter: grayscale(1); opacity: .6; }

.ad-chip { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px 5px 9px;
  border-radius: 999px; border: 1px solid var(--ad-line-soft); font: 500 14px/1 var(--ad-body-font); color: var(--popup-text);
  white-space: nowrap; transition: opacity .15s, background .15s, border-color .15s; }
.ad-chip:hover { background: color-mix(in srgb, var(--popup-accent) 12%, transparent); border-color: var(--ad-line); }
.ad-chip svg { width: 15px; height: 15px; }
.ad-chip i { display: inline-block; width: 18px; height: 0; border-top: 2px solid; }
.ad-chip[data-f="ship"] i { border-color: #5fa3c4; border-top-style: dashed; }
.ad-chip[data-f="carriage"] i { border: 0; height: 2px; background: repeating-linear-gradient(90deg, #d0704f 0 3px, transparent 3px 5px); }
.ad-toggle[aria-pressed="false"] { opacity: .45; }
.ad-toggle[aria-pressed="false"] i { border-color: currentColor; }
.ad-edit[aria-pressed="true"] { color: var(--ad-on-accent); background: var(--popup-accent); border-color: var(--popup-accent); }

/* treść */
.ad-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 300px; position: relative; }
.ad-stage { position: relative; overflow: hidden; min-width: 0; min-height: 0; touch-action: none;
  background: #0d0b08; cursor: grab; user-select: none; }
.ad-stage.is-panning { cursor: grabbing; }
.ad-root.is-edit .ad-stage { cursor: crosshair; }
/* świat ma rozmiar obrazu mapy (2× układu mapy), żeby przeglądarka rysowała go
   w pełnej rozdzielczości, a nie powiększała obrazu 1920 px przy zoomie */
.ad-world { position: absolute; left: 0; top: 0; width: 3840px; height: 2330px; transform-origin: 0 0; }
.ad-world img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; pointer-events: none; -webkit-user-drag: none; }
.ad-world svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ad-shade { position: absolute; inset: 0; pointer-events: none;
  box-shadow: inset 0 0 60px 10px rgba(30,15,0,.45), inset 0 0 0 1px rgba(0,0,0,.6); }

.ad-zoom { position: absolute; right: 12px; bottom: 12px; display: flex; flex-direction: column; z-index: 2;
  border: 1px solid var(--ad-line); border-radius: 4px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,.5); }
.ad-zoom button { all: unset; cursor: pointer; width: 32px; height: 30px; display: grid; place-items: center;
  font: 18px/1 var(--ad-body-font); color: var(--popup-text); background: color-mix(in srgb, var(--popup-section-bg) 92%, transparent); }
.ad-zoom button + button { border-top: 1px solid var(--ad-line-soft); }
.ad-zoom button:hover { color: var(--popup-accent); background: color-mix(in srgb, var(--popup-accent) 16%, var(--popup-section-bg)); }

/* punkty miast */
.ad-dim { fill: #1b1206; opacity: 0; transition: opacity .2s; pointer-events: none; }
.ad-root.has-sel:not(.is-edit) .ad-dim { opacity: .16; }
.ad-city { cursor: pointer; }
.ad-city .hit { fill: transparent; }
.ad-city .o { fill: var(--ad-paper); stroke: var(--ad-ink); stroke-width: 1.6; }
.ad-city .i { fill: var(--ad-ink); }
.ad-city.hub .i { fill: #7a5a1c; }
.ad-city text { font: 600 13px "Cinzel", "EB Garamond", Georgia, serif; fill: var(--ad-ink);
  paint-order: stroke; stroke: var(--ad-paper); stroke-width: 3.5px; stroke-linejoin: round; pointer-events: none; }
.ad-city.approx .o { fill: rgba(239,224,189,.6); stroke-dasharray: 2 2; }
.ad-city.approx .i { r: 1.5; }
.ad-city.approx text { font: italic 500 14px "EB Garamond", Georgia, serif; }
.ad-city.edited .o { stroke: #5a3d8a; stroke-dasharray: none; stroke-width: 2.2; }
.ad-city.own .o { fill: var(--ad-paper); stroke: #2f5d3a; stroke-width: 2; stroke-dasharray: none; }
.ad-city.own .i { fill: #2f5d3a; }
.ad-city:hover .o { r: 8; }
.ad-root.no-labels .ad-city:not(:hover):not(.sel):not(.dest) text { display: none; }
.ad-root.has-sel:not(.is-edit) .ad-city:not(.sel):not(.dest) { opacity: .5; }
.ad-root.has-sel:not(.is-edit) .ad-city:not(.sel):not(.dest):hover { opacity: 1; }
.ad-city.sel .o { r: 8.5; fill: #fff4d6; stroke: #000; stroke-width: 2; stroke-dasharray: none; }
.ad-city.sel .i { fill: var(--ad-sel); r: 3; }
.ad-city.sel text { font-size: 16px; font-weight: 700; }
.ad-city.dest.ship .o { stroke: var(--ad-ship); stroke-width: 2.6; stroke-dasharray: none; }
.ad-city.dest.carriage .o { stroke: var(--ad-cart); stroke-width: 2.6; stroke-dasharray: none; }
.ad-city.dest.ship.carriage .o { stroke: #4b3a1c; }
.ad-city .pulse { fill: none; stroke: var(--ad-sel); stroke-width: 2; opacity: 0; pointer-events: none; }
.ad-city.sel .pulse { animation: ad-pulse 1.8s ease-out infinite; }
.ad-root.is-edit .ad-city.sel .pulse { stroke: #5a3d8a; }
.ad-city.dragging { cursor: grabbing; }
@keyframes ad-pulse { 0% { r: 8; opacity: .9; } 100% { r: 26; opacity: 0; } }

/* trasy: mapę powiększa CSS transform, więc grubość linii dzielimy przez skalę
   (--ad-k = 1 / skala, ustawia widok); vector-effect tu nie działa. */
.ad-route { fill: none; stroke-linecap: round; pointer-events: none; }
/* Jasna poświata pod liniami: widać je i na ciemnych lasach, i na jasnym papierze. */
.ad-routes { filter: drop-shadow(0 0 calc(1.6px * var(--ad-k, 1)) rgba(255, 246, 222, .95)); }
.ad-route.ship { stroke: var(--ad-ship-line); stroke-width: calc(2.6px * var(--ad-k, 1));
  stroke-dasharray: calc(9px * var(--ad-k, 1)) calc(6px * var(--ad-k, 1)); animation: ad-flow 1.2s linear infinite; }
/* dyliżanse: krótsze kreski, płyną z tą samą prędkością co statki (9 px w 0,72 s = 15 px w 1,2 s) */
.ad-route.carriage { stroke: var(--ad-cart-line); stroke-width: calc(3px * var(--ad-k, 1));
  stroke-dasharray: calc(5px * var(--ad-k, 1)) calc(4px * var(--ad-k, 1)); animation: ad-flow-cart .72s linear infinite; }
/* podświetlenie po najechaniu na cel: trochę grubsza linia, bez dodatkowej obwódki */
.ad-route.ship.hl { stroke-width: calc(3.4px * var(--ad-k, 1)); }
.ad-route.carriage.hl { stroke-width: calc(3.8px * var(--ad-k, 1)); }
.ad-route.fade { opacity: .22; }
/* GPS: kropka „tu jesteś” (niebieska, żeby nie myliła się z miastami) */
/* edycja GPS: kalibracje jako romby, miasta przygaszone i nieklikalne */
.ad-root.is-gps .ad-city { opacity: .45; pointer-events: none; }
.ad-root.is-gps .ad-routes { display: none; }
/* edycja obszaru z miastami: miasta klikalne, miasta obszaru wyróżnione */
.ad-root.is-gps.is-area-places .ad-city { opacity: .7; pointer-events: auto; cursor: pointer; }
.ad-root.is-gps .ad-city.in-area { opacity: 1; }
.ad-root.is-gps .ad-city.in-area .o { stroke: #3b82c4; stroke-width: 3; stroke-dasharray: none; r: 8.5; }
.ad-areapt { pointer-events: none; }
.ad-areapt .halo { fill: rgba(59,130,196,.18); stroke: #3b82c4; stroke-width: 1.5; stroke-dasharray: 4 3; }
.ad-areapt .c { fill: #3b82c4; stroke: #f4ead2; stroke-width: 1.5; }
.ad-achips { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 8px; }
.ad-achip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 4px 2px 10px; border-radius: 999px;
  border: 1px solid #3b82c4; font: 14px var(--ad-body-font); color: var(--popup-text); }
.ad-root .ad-achip button { all: unset; cursor: pointer; width: 18px; height: 18px; display: grid; place-items: center; border-radius: 50%;
  color: var(--popup-text-subtle); font-size: 15px; line-height: 1; }
.ad-root .ad-achip button:hover { color: var(--popup-text); background: color-mix(in srgb, var(--popup-accent) 18%, transparent); }
.ad-aadd-wrap { margin-bottom: 6px; }
.ad-aadd { width: 100%; margin-bottom: 6px; padding: 5px 8px; border-radius: 4px; border: 1px solid var(--ad-line-soft);
  background: var(--popup-section-bg); color: var(--popup-text); font: 14px var(--ad-body-font); }
.ad-anchor { cursor: grab; }
.ad-anchor .hit { fill: transparent; }
.ad-anchor .d { fill: #3b82c4; stroke: #f4ead2; stroke-width: 1; }
.ad-anchor:hover .d { fill: #5b9ad6; }
.ad-anchor.is-sel .d { fill: #f4ead2; stroke: #1f5f9e; stroke-width: 1.4; transform: rotate(45deg) scale(1.35); }
.ad-anchor.is-lost .d { fill: #8a8a8a; stroke-dasharray: 2 2; }
.ad-anchor.dragging { cursor: grabbing; }
.ad-probe { pointer-events: none; }
.ad-probe .ring { fill: none; stroke: #b8352a; stroke-width: 2.5; }
.ad-probe .pulse { fill: none; stroke: #b8352a; stroke-width: 2; opacity: 0; animation: ad-pulse 1.6s ease-out infinite; }
.ad-me { pointer-events: none; }
.ad-me .dot { fill: #3b82c4; stroke: #f4ead2; stroke-width: 2; }
.ad-me .ring { fill: none; stroke: #3b82c4; stroke-width: 2; opacity: .6; }
.ad-me .pulse { fill: #3b82c4; opacity: 0; animation: ad-me-pulse 2s ease-out infinite; }
/* punkt obszaru („gdzieś tutaj”): duża przerywana obwódka */
.ad-me.q-point .ring { r: 22; stroke-dasharray: 4 3; opacity: .9; fill: rgba(59,130,196,.14); }
.ad-me.q-point .dot { fill: #6f9fcc; }
@keyframes ad-me-pulse { 0% { r: 6; opacity: .55; } 100% { r: 26; opacity: 0; } }
.ad-zoom button:disabled { opacity: .35; cursor: default; }
.ad-gps { display: flex; align-items: center; gap: 8px; margin-top: 8px; font: 14px/1.3 var(--ad-body-font); color: var(--popup-text-dim); }
.ad-gps-txt { flex: 1; min-width: 0; }
.ad-gps-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; background: #3b82c4; box-shadow: 0 0 0 2px color-mix(in srgb, #3b82c4 35%, transparent); }
.ad-gps-dot.off { background: var(--popup-text-subtle); box-shadow: none; }
.ad-gps .ad-btn { padding: 2px 10px; }
/* kolejność połączeń */
.ad-sort { display: flex; align-items: center; gap: 4px; margin-top: 8px; font: italic 13px var(--ad-body-font); color: var(--popup-text-subtle); }
.ad-sort > span { margin-right: 4px; }
.ad-root .ad-sort button { all: unset; cursor: pointer; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--ad-line-soft);
  font: 13px/1.4 var(--ad-body-font); color: var(--popup-text-dim); }
.ad-root .ad-sort button:hover { border-color: var(--ad-line); color: var(--popup-text); }
.ad-root .ad-sort button[aria-pressed="true"] { background: var(--popup-accent); border-color: var(--popup-accent); color: var(--ad-on-accent); }
.ad-root .ad-sort button:focus-visible { outline: 1px solid var(--popup-accent); outline-offset: 1px; }
.ad-root .ad-x { all: unset; cursor: pointer; padding: 0 4px 0 10px; font-size: 16px; line-height: 1; color: var(--popup-text-subtle); }
.ad-root .ad-x:hover { color: #c0594a; }
@keyframes ad-flow { to { stroke-dashoffset: calc(-15px * var(--ad-k, 1)); } }
@keyframes ad-flow-cart { to { stroke-dashoffset: calc(-9px * var(--ad-k, 1)); } }

/* panel */
.ad-panel { border-left: 1px solid color-mix(in srgb, var(--popup-accent) 45%, transparent);
  background: linear-gradient(180deg, var(--popup-section-bg), color-mix(in srgb, var(--popup-bg) 96%, black));
  display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.ad-head { padding: 18px 18px 14px; border-bottom: 1px solid var(--ad-line-soft); }
.ad-kicker { font: 500 11px/1 var(--ad-head-font); letter-spacing: .16em; text-transform: uppercase; color: var(--popup-text-subtle); }
.ad-name { margin: 7px 0 0; font: 700 24px/1.1 var(--ad-head-font); letter-spacing: .04em; color: var(--popup-accent); }
.ad-sum { margin-top: 6px; font: italic 15px/1.3 var(--ad-body-font); color: color-mix(in srgb, var(--popup-text) 75%, transparent); }
.ad-note { margin-top: 9px; padding: 6px 9px; border-left: 2px dashed var(--popup-accent);
  font: italic 14px/1.35 var(--ad-body-font); color: color-mix(in srgb, var(--popup-text) 80%, transparent); }
.ad-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 0 16px; }
.ad-sec { padding: 10px 14px 4px; }
.ad-sec h3 { margin: 0 4px 8px; display: flex; align-items: center; gap: 8px; font: 600 12px/1 var(--ad-head-font);
  letter-spacing: .14em; text-transform: uppercase; color: var(--popup-text-medium); }
.ad-sec.ship h3 { color: var(--ad-ship-ui); }
.ad-sec.carriage h3 { color: var(--ad-cart-ui); }
.ad-sec h3 svg { width: 18px; height: 18px; }
.ad-sec h3 .n { margin-left: auto; font: 500 12px var(--ad-body-font); letter-spacing: 0; color: var(--popup-text-subtle); }
.ad-list { list-style: none; margin: 0; padding: 0; }
.ad-item { all: unset; box-sizing: border-box; width: 100%; display: block; padding: 6px 8px; border-radius: 4px;
  cursor: pointer; font: 500 16px/1.2 var(--ad-body-font); color: var(--popup-text); }
.ad-item.is-sel { background: color-mix(in srgb, #3b82c4 26%, transparent); box-shadow: inset 2px 0 0 #3b82c4; }
.ad-item.is-lost .ad-nm { text-decoration: line-through; color: var(--popup-text-medium); }
.ad-dia { width: 7px; height: 7px; flex: none; align-self: center; transform: rotate(45deg); background: #3b82c4; border: 1px solid #f4ead2; }
.ad-item.is-lost .ad-dia { background: #8a8a8a; }
.ad-here { font: italic 500 12px var(--ad-body-font); letter-spacing: 0; text-transform: none; color: #6fa6d8; }
/* zakładki trybu edycji */
.ad-etabs { display: flex; gap: 4px; padding: 10px 14px 0; border-bottom: 1px solid var(--ad-line-soft); }
.ad-root .ad-etabs button { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 14px;
  margin-bottom: -1px; border: 1px solid transparent; border-radius: 4px 4px 0 0;
  font: 600 12px/1 var(--ad-head-font); letter-spacing: .12em; text-transform: uppercase; color: var(--popup-text-subtle); }
.ad-root .ad-etabs button:hover { color: var(--popup-text); }
.ad-root .ad-etabs button[aria-selected="true"] { color: var(--popup-text); border-color: var(--ad-line-soft); border-bottom-color: transparent;
  background: color-mix(in srgb, var(--popup-accent) 8%, transparent); }
.ad-root .ad-etabs button:focus-visible { outline: 1px solid var(--popup-accent); outline-offset: -2px; }
.ad-gtabs { padding-top: 8px; }
.ad-root .ad-gtabs button { height: 26px; padding: 0 10px; white-space: nowrap; }
.ad-root .ad-form .ad-actions.tight { padding: 0; }
/* Pole nazwy punktu kontrolnego: wygląda jak „+ Dodaj miasto…”, lista nad treścią pod spodem. */
.ad-combo-field { display: flex; flex-direction: column; gap: 3px; }
.ad-combo-field > .ad-combo-lbl { font: 600 11px/1.4 var(--ad-head-font); letter-spacing: .1em; text-transform: uppercase; color: var(--popup-text-subtle); }
.ad-combo { position: relative; }
.ad-root .ad-combo-in { box-sizing: border-box; margin: 0; padding-right: 26px; outline: none;
  background: var(--popup-section-bg) no-repeat right 9px center / 10px 6px
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23998f7c' stroke-width='1.5'/%3E%3C/svg%3E"); }
/* Bez poświaty i złotej ramki przy kliknięciu (jak „+ Dodaj miasto…”). */
.ad-root .ad-combo .ad-combo-in:is(:focus, :focus-visible) { outline: none; box-shadow: none; border-color: var(--ad-line-soft); }
.ad-suggest { position: absolute; z-index: 5; top: calc(100% - 1px); left: 0; right: 0; list-style: none; margin: 0; padding: 3px;
  border: 1px solid var(--ad-line-soft); border-radius: 0 0 4px 4px;
  /* Kolor motywu bywa półprzezroczysty: pod nim pełne tło, żeby nie prześwitywała treść. */
  background: linear-gradient(var(--popup-section-bg), var(--popup-section-bg)), #15120e;
  max-height: 240px; overflow-y: auto; }
.ad-root .ad-suggest button { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; display: flex; justify-content: space-between; gap: 8px;
  padding: 4px 8px; border-radius: 3px; font: 14px var(--ad-body-font); color: var(--popup-text); }
.ad-root .ad-suggest button:is(:hover, :focus-visible) { background: color-mix(in srgb, var(--popup-accent) 22%, transparent); outline: none; }
.ad-etabs .n { font: 500 12px/1 var(--ad-body-font); letter-spacing: 0; color: var(--popup-text-subtle); }
.ad-item:hover, .ad-item:focus-visible { background: color-mix(in srgb, var(--popup-accent) 14%, transparent); }
.ad-item[aria-disabled="true"] { cursor: default; color: var(--popup-text-medium); }
.ad-item[aria-disabled="true"]:hover { background: none; }
.ad-row { display: flex; align-items: baseline; gap: 10px; }
.ad-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; align-self: center; }
.ad-sec.ship .ad-dot { background: #5fa3c4; }
.ad-sec.carriage .ad-dot { background: #d0704f; }
.ad-tag { font: italic 13px var(--ad-body-font); color: var(--popup-text-subtle); white-space: nowrap; }
.ad-nm { flex: 1; min-width: 0; }
.ad-tag.jump { color: var(--popup-accent); }
.ad-time { font: 13px var(--ad-body-font); font-variant-numeric: tabular-nums; color: var(--popup-text-medium); }
.ad-sub { margin: 2px 0 0 17px; font: italic 13px/1.3 var(--ad-body-font); color: var(--popup-text-dim); }
.ad-empty { padding: 4px 8px; font: italic 14px var(--ad-body-font); color: var(--popup-text-subtle); }
.ad-hint { padding: 22px 18px; font: italic 16px/1.45 var(--ad-body-font); color: color-mix(in srgb, var(--popup-text) 70%, transparent); }
.ad-sec .ad-hint { padding: 2px 18px 8px; font-size: 14px; }
.ad-abody { padding: 4px 18px 0; }
.ad-abody > .ad-sort { margin-top: 10px; }
.ad-actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 18px; }
.ad-actions.tight { padding: 0 4px; }
.ad-btn { all: unset; cursor: pointer; padding: 5px 12px; border-radius: 4px; border: 1px solid var(--ad-line);
  font: 500 14px/1.1 var(--ad-body-font); color: var(--popup-text); }
.ad-btn:hover { background: color-mix(in srgb, var(--popup-accent) 14%, transparent); border-color: var(--popup-accent); }
.ad-btn[disabled] { opacity: .4; cursor: default; pointer-events: none; }
.ad-btn.danger { color: var(--popup-danger-light, #e07a6a); border-color: color-mix(in srgb, var(--popup-danger, #c0392b) 50%, transparent); }
.ad-labelpos { display: flex; gap: 12px; align-items: flex-start; padding: 12px 18px 2px; }
.ad-lp-grid { display: grid; grid-template-columns: repeat(3, 24px); grid-template-rows: repeat(3, 24px); gap: 3px; flex: none; }
.ad-lp { all: unset; cursor: pointer; display: grid; place-items: center; border-radius: 3px; border: 1px solid var(--ad-line-soft);
  font: 600 11px/1 var(--ad-head-font); color: var(--popup-text-subtle); }
.ad-lp:hover { border-color: var(--popup-accent); background: color-mix(in srgb, var(--popup-accent) 14%, transparent); }
.ad-lp[data-label="5"] { border-radius: 50%; }
.ad-lp.is-auto { border-style: dashed; border-color: var(--popup-accent); }
.ad-lp.is-on { background: var(--popup-accent); border-color: var(--popup-accent); color: var(--ad-on-accent); }
.ad-nudge { font-size: 13px; line-height: 1; color: var(--popup-text-dim); }
.ad-nudge:active { background: var(--popup-accent); color: var(--ad-on-accent); }
.ad-nudge-c { cursor: default; border-radius: 50%; border-color: #3b82c4; background: color-mix(in srgb, #3b82c4 35%, transparent); }
.ad-sec .ad-labelpos { padding: 4px 18px 10px; }
.ad-lp:focus-visible { outline: 1px solid var(--popup-accent); outline-offset: 1px; }
.ad-lp-text { font: italic 13px/1.35 var(--ad-body-font); color: var(--popup-text-medium); }
.ad-lp-text b { font: 600 11px/1.6 var(--ad-head-font); font-style: normal; letter-spacing: .1em; text-transform: uppercase; color: var(--popup-text-subtle); }
.ad-foot { padding: 10px 18px; border-top: 1px solid var(--ad-line-soft); display: flex; gap: 14px; flex-wrap: wrap;
  font: 13px var(--ad-body-font); color: var(--popup-text-subtle); }
.ad-foot span { display: flex; align-items: center; gap: 6px; }
.ad-foot i { display: inline-block; }
.ad-foot .s i { width: 20px; border-top: 3px dashed #5fa3c4; }
.ad-foot .c i { width: 20px; height: 3px; background: repeating-linear-gradient(90deg, #d0704f 0 4px, transparent 4px 7px); }
.ad-foot .w i { width: 11px; height: 11px; border: 2px solid #4f8a5c; border-radius: 50%; }

/* formularz własnego miejsca */
.ad-form { display: flex; flex-direction: column; gap: 8px; padding: 10px 18px 4px; }
.ad-form label { display: flex; flex-direction: column; gap: 3px; }
.ad-form label > span { font: 600 11px/1.4 var(--ad-head-font); letter-spacing: .1em; text-transform: uppercase; color: var(--popup-text-subtle); }
.ad-root .ad-form .ad-input { all: unset; box-sizing: border-box; width: 100%; padding: 5px 9px; border-radius: 4px;
  border: 1px solid var(--ad-line); background: color-mix(in srgb, var(--popup-bg) 70%, black);
  font: 15px/1.3 var(--ad-body-font); color: var(--popup-text); }
.ad-root .ad-form textarea.ad-input { resize: vertical; min-height: 54px; white-space: pre-wrap; }
.ad-root .ad-form select.ad-input { appearance: auto; cursor: pointer; }
.ad-root .ad-form select.ad-input option { background: #1a1714; color: #cdbfa3; }
/* klient rysuje ramkę i cień polom po kliknięciu; tu wystarczy złota obwódka */
.ad-root .ad-form .ad-input:is(:focus, :focus-visible) { outline: none; box-shadow: none; border-color: var(--popup-accent);
  background: color-mix(in srgb, var(--popup-bg) 70%, black); }
.ad-form-hint { margin-top: -4px; font: italic 13px/1.3 var(--ad-body-font); color: var(--popup-text-dim); }
.ad-own-note { white-space: pre-wrap; font-style: normal; }
.ad-export { display: block; margin: 8px 18px 0; width: calc(100% - 36px); height: 120px; resize: vertical;
  font: 11px/1.3 var(--output-font-family, monospace); color: var(--popup-text);
  background: color-mix(in srgb, var(--popup-bg) 70%, black); border: 1px solid var(--ad-line-soft); border-radius: 4px; }

/* wąskie okno: wyszukiwarka w drugim wierszu, panel jako szuflada na dole */
@container (max-width: 860px) {
  .ad-bar { grid-template-columns: auto minmax(0, 1fr); row-gap: 8px; padding: 8px 10px; }
  .ad-search-box { grid-column: 1 / -1; grid-row: 2; max-width: none; }
  .ad-chip span { display: none; }
  .ad-chip { padding: 6px 9px; }
}
@container (max-width: 720px) {
  .ad-brand { display: none; }
  .ad-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; }
  /* z wyborem, wyszukiwaniem albo w edycji: mapa 58%, panel 42% wysokości */
  .ad-root:is(.has-sel, .is-edit, .is-search) .ad-body { grid-template-rows: minmax(0, 58fr) minmax(0, 42fr); }
  .ad-panel { border-left: 0; border-top: 1px solid color-mix(in srgb, var(--popup-accent) 55%, transparent);
    box-shadow: 0 -10px 30px rgba(0,0,0,.5); }
  .ad-head { padding: 12px 16px; }
  .ad-abody { padding: 4px 16px 0; }
  .ad-name { font-size: 20px; }
  .ad-root:not(.has-sel):not(.is-edit):not(.is-search) .ad-panel .ad-scroll,
  .ad-panel .ad-foot { display: none; }
}

/* przycisk Atlas w stopce i w widżecie (własny element pluginu) */
.ad-launch { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 5px;
  padding: 2px 9px; border-radius: 999px; border: 1px dashed color-mix(in srgb, var(--popup-accent, #b8965a) 55%, transparent);
  font-family: inherit; font-size: 12.5px; font-weight: 500; line-height: 1.4; color: var(--popup-text, #cdbfa3); white-space: nowrap;
  background: color-mix(in srgb, var(--popup-section-bg, #1a1714) 80%, transparent); }
.ad-launch svg { width: 14px; height: 14px; color: var(--popup-accent, #b8965a); }
.ad-launch:hover { border-color: var(--popup-accent, #b8965a); }
.ad-launch[aria-pressed="true"] { border-style: solid; border-color: var(--popup-accent, #b8965a);
  background: color-mix(in srgb, var(--popup-accent, #b8965a) 22%, transparent); }
.ad-launch:focus-visible { outline: 1px solid var(--popup-accent, #b8965a); outline-offset: 1px; }

/* okno ustawień: położenie okna atlasu (poza .ad-root, więc kolory wprost z motywu) */
.ad-pos-presets { display: flex; flex-wrap: wrap; gap: 6px; }
.ad-pos-prev { position: relative; width: 100%; max-height: 220px; box-sizing: border-box; overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--popup-accent) 35%, transparent); border-radius: 4px;
  background: color-mix(in srgb, var(--popup-text) 5%, transparent); }
.ad-pos-prev-lbl { position: absolute; right: 6px; bottom: 3px; font-size: 10px; color: var(--popup-text-subtle); }
.ad-pos-game, .ad-pos-atlas { position: absolute; box-sizing: border-box; border-radius: 2px; transition: all .15s ease; }
.ad-pos-game { border: 1px dashed color-mix(in srgb, var(--popup-text) 45%, transparent); }
.ad-pos-game span, .ad-pos-atlas span { position: absolute; left: 4px; top: 2px; font-size: 10px; white-space: nowrap; }
.ad-pos-game span { color: var(--popup-text-subtle); }
.ad-pos-atlas { border: 2px solid var(--popup-accent); background: color-mix(in srgb, var(--popup-accent) 28%, transparent); }
.ad-pos-atlas span { color: var(--popup-text); font-weight: 600; }
.ad-pos-free { position: absolute; inset: 0; display: grid; place-items: center; font-size: 12px; font-style: italic; color: var(--popup-text-subtle); }
.ad-pos-anchor { display: flex; gap: 12px; align-items: center; }
.ad-pos-grid { display: grid; grid-template-columns: repeat(3, 26px); grid-template-rows: repeat(3, 26px); gap: 3px; flex: none; }
.ad-pos-grid button { all: unset; cursor: pointer; display: grid; place-items: center; font-size: 13px; border-radius: 3px;
  border: 1px solid color-mix(in srgb, var(--popup-accent) 30%, transparent); color: var(--popup-text-medium); }
.ad-pos-grid button:hover { border-color: var(--popup-accent); background: color-mix(in srgb, var(--popup-accent) 14%, transparent); }
.ad-pos-grid button.is-on { background: var(--popup-accent); border-color: var(--popup-accent); color: color-mix(in srgb, var(--popup-accent) 12%, #0d0b08); }
.ad-pos-grid button:focus-visible { outline: 1px solid var(--popup-accent); outline-offset: 1px; }
.ad-pos-anchor-txt { font-size: 12px; line-height: 1.4; color: var(--popup-text-medium); }
.ad-pos-anchor-txt b { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--popup-text-subtle); }
.ad-pos-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: end; }
.ad-pos-num { display: flex; gap: 6px; }
.ad-pos-num > input.popup-input { flex: 1 1 auto; min-width: 0; width: auto; }
.ad-pos-num > select.popup-input { flex: 0 0 64px; width: 64px; min-width: 0; }
/* okno ustawień: kopia danych */
.ad-file-btn { position: relative; display: inline-flex; align-items: center; cursor: pointer; padding: 6px 12px; border-radius: 4px;
  border: 1px solid color-mix(in srgb, var(--popup-accent) 40%, transparent); font-size: 13px; color: var(--popup-text); }
.ad-file-btn:hover { background: color-mix(in srgb, var(--popup-accent) 14%, transparent); border-color: var(--popup-accent); }
.ad-file-btn:focus-within { outline: 1px solid var(--popup-accent); outline-offset: 1px; }
.ad-file-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
.ad-restore { display: grid; gap: 6px; padding: 8px 10px; border-radius: 4px; font-size: 13px; line-height: 1.4; color: var(--popup-text);
  border: 1px solid color-mix(in srgb, var(--popup-accent) 45%, transparent); background: color-mix(in srgb, var(--popup-accent) 8%, transparent); }
.ad-restore-warn { color: #d98466; }
/* okno zestawu z pluginu */
.ad-pk { padding: 10px 12px 0; box-sizing: border-box; font-size: 13px; line-height: 1.45; color: var(--popup-text); }
.ad-pk-intro { color: var(--popup-text-medium); }
.ad-pk-sum { display: flex; flex-wrap: wrap; gap: 6px; }
.ad-pk-chip { padding: 2px 9px; border-radius: 999px; font-size: 12px; color: var(--popup-text-medium);
  border: 1px solid color-mix(in srgb, var(--ad-pk-c) 55%, transparent); background: color-mix(in srgb, var(--ad-pk-c) 12%, transparent); }
.ad-pk-chip b { color: var(--popup-text); }
.ad-pk-chip.add, .ad-pk-tag.add { --ad-pk-c: #6fae6a; }
.ad-pk-chip.update, .ad-pk-tag.update { --ad-pk-c: #5fa3c4; }
.ad-pk-chip.remove, .ad-pk-tag.remove { --ad-pk-c: #d0704f; }
.ad-pk-chip.choice { --ad-pk-c: var(--popup-accent); }
.ad-pk-sec { gap: 6px; }
.ad-pk-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px;
  font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--popup-text-subtle); }
.ad-pk-all { all: unset; cursor: pointer; font-size: 12px; letter-spacing: 0; text-transform: none; color: var(--popup-accent); }
.ad-pk-all:hover { text-decoration: underline; }
.ad-pk-all:focus-visible { outline: 1px solid var(--popup-accent); outline-offset: 2px; }
.ad-pk-hint { font-size: 12px; color: var(--popup-text-subtle); }
.ad-pk-row { padding: 6px 0; border-top: 1px solid color-mix(in srgb, var(--popup-text-subtle) 18%, transparent); }
.ad-pk-row label { align-items: flex-start; }
.ad-pk-opt { display: grid; gap: 1px; min-width: 0; }
.ad-pk-opt b { font-weight: 600; color: var(--popup-text); }
.ad-pk-opt > span { font-size: 12px; color: var(--popup-text-medium); overflow-wrap: anywhere; }
.ad-pk-tag { margin-left: 8px; padding: 0 6px; border-radius: 3px; font-size: 10px; line-height: 16px; font-weight: 600; font-style: normal; letter-spacing: .06em;
  text-transform: uppercase; vertical-align: 1px; color: color-mix(in srgb, var(--ad-pk-c) 70%, var(--popup-text));
  background: color-mix(in srgb, var(--ad-pk-c) 16%, transparent); }
.ad-pk-row.choice { display: grid; gap: 6px; }
.ad-pk-name { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-weight: 600; }
.ad-pk-name small { font-weight: 400; font-size: 11px; color: var(--popup-text-subtle); white-space: nowrap; }
.ad-pk-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.ad-pk-opts > label { padding: 6px 8px; border-radius: 4px; border: 1px solid color-mix(in srgb, var(--popup-text-subtle) 25%, transparent); cursor: pointer; }
.ad-pk-opts > label:has(input:checked) { border-color: color-mix(in srgb, var(--popup-accent) 70%, transparent);
  background: color-mix(in srgb, var(--popup-accent) 10%, transparent); }
.ad-pk-foot { position: sticky; bottom: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px; margin: 0 -12px; padding: 10px 12px 12px;
  border-top: 1px solid color-mix(in srgb, var(--popup-text-subtle) 22%, transparent);
  background: rgba(10, 10, 9, .88); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
@media (max-width: 520px) { .ad-pk-opts { grid-template-columns: 1fr; } }
`;
