export const EDITOR_STYLE_ID = "przyciski-plus-editor-style";

// Okno ustawień leży poza panelem, więc kolory biorą się wprost ze zmiennych motywu (--popup-*).
export const EDITOR_CSS = `
.pp-row2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; align-items: end; }
.pp-line { display: grid; gap: 8px; align-items: end; }
.pp-line--main { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.25fr) minmax(0, 1.5fr) minmax(0, 1.1fr) auto; }
.pp-line--cat { grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1.1fr) auto; }
.pp-line--head { grid-template-columns: minmax(0, 1fr) auto; }
.pp-line .popup-input, .pp-row2 .popup-input, .pp-line input, .pp-line select { width: 100%; min-width: 0; box-sizing: border-box; }
.pp-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
/* Wybór układu na górze okna. */
.pp-layout-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
.pp-layout-row > .pp-layout-select { flex: 1 1 220px; min-width: 0; }
.pp-layout-row > div:first-child:not(.pp-actions) { flex: 1 1 220px; min-width: 0; }
.pp-layout-name { width: 100%; box-sizing: border-box; }
/* Przycisk trybu edycji wł./wył. */
.pp-edit-row { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
.pp-edit-toggle { display: inline-flex; align-items: center; gap: 8px; }
.pp-edit-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--popup-text-subtle, #888); flex: none; }
.pp-edit-toggle[aria-pressed="true"] { border-color: var(--theme-accent, #6da7da); box-shadow: 0 0 0 1px var(--theme-accent, #6da7da); }
.pp-edit-toggle[aria-pressed="true"] .pp-edit-dot { background: var(--theme-accent, #6da7da); box-shadow: 0 0 6px var(--theme-accent, #6da7da); }
.pp-all-lbl { font-size: 12px; color: var(--popup-text-subtle, var(--popup-text)); }
.pp-layout-note { font-size: 12px; line-height: 1.4; color: var(--popup-text-subtle, var(--popup-text)); }
.pp-line > .pp-actions { flex-wrap: nowrap; }
.pp-num { display: flex; gap: 6px; }
.pp-num > input.popup-input { flex: 1 1 auto; min-width: 0; width: auto; }
.pp-num > select.popup-input { flex: 0 0 72px; width: 72px; min-width: 0; }
.pp-prev { position: relative; width: 100%; max-height: 220px; box-sizing: border-box; overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--popup-accent) 35%, transparent); border-radius: 4px;
  background: color-mix(in srgb, var(--popup-text) 5%, transparent); }
.pp-prev-lbl { position: absolute; right: 6px; bottom: 3px; font-size: 10px; color: var(--popup-text-subtle); }
.pp-prev-game, .pp-prev-panel { position: absolute; box-sizing: border-box; border-radius: 2px; transition: all .15s ease; }
.pp-prev-game { border: 1px dashed color-mix(in srgb, var(--popup-text) 45%, transparent); }
.pp-prev-game span, .pp-prev-panel span { position: absolute; left: 4px; top: 2px; font-size: 10px; white-space: nowrap; }
.pp-prev-game span { color: var(--popup-text-subtle); }
.pp-prev-panel { min-width: 6px; min-height: 4px; border: 2px solid var(--popup-accent); background: color-mix(in srgb, var(--popup-accent) 28%, transparent); }
.pp-prev-panel span { color: var(--popup-text); font-weight: 600; }
.pp-prev-none { position: absolute; inset: 0; display: grid; place-items: center; font-size: 12px; font-style: italic; color: var(--popup-text-subtle); }
.pp-anchor { display: flex; gap: 12px; align-items: center; }
.pp-grid { display: grid; grid-template-columns: repeat(3, 26px); grid-template-rows: repeat(3, 26px); gap: 3px; flex: none; }
.pp-grid button { all: unset; cursor: pointer; display: grid; place-items: center; font-size: 13px; border-radius: 3px;
  border: 1px solid color-mix(in srgb, var(--popup-accent) 30%, transparent); color: var(--popup-text-medium); }
.pp-grid button:hover { border-color: var(--popup-accent); background: color-mix(in srgb, var(--popup-accent) 14%, transparent); }
.pp-grid button.is-on { background: var(--popup-accent); border-color: var(--popup-accent); color: color-mix(in srgb, var(--popup-accent) 12%, #0d0b08); }
.pp-grid button:focus-visible { outline: 1px solid var(--popup-accent); outline-offset: 1px; }
.pp-anchor-txt { font-size: 12px; line-height: 1.4; color: var(--popup-text-medium); }
.pp-anchor-txt b { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--popup-text-subtle); }
.pp-color { position: relative; }
.pp-color-btn { display: flex !important; align-items: center; gap: 6px; cursor: pointer; text-align: left; width: 100%; }
.pp-color-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pp-sw { all: unset; box-sizing: border-box; width: 22px; height: 22px; border-radius: 4px; cursor: pointer; flex: none;
  border: 1px solid color-mix(in srgb, var(--popup-text) 35%, transparent); box-shadow: inset 0 1px 0 rgba(255,255,255,.15); }
.pp-sw:hover { outline: 1px solid var(--popup-accent); outline-offset: 1px; }
.pp-sw.is-on { outline: 2px solid var(--popup-text); outline-offset: 1px; }
.pp-sw--sm { width: 16px; height: 16px; cursor: inherit; }
.pp-sw--default { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--popup-text) 30%, transparent) 0 3px, transparent 3px 6px); }
.pp-palette { position: absolute; right: 0; top: calc(100% + 4px); z-index: 20; width: 248px; box-sizing: border-box; padding: 8px 10px;
  display: flex; flex-direction: column; gap: 6px; background: var(--theme-ground, #161a24); border: 1px solid var(--popup-accent); border-radius: 6px;
  box-shadow: 0 6px 20px rgba(0,0,0,.55); }
.pp-palette-lbl { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--popup-text-subtle); }
.pp-palette-row { display: grid; grid-template-columns: repeat(8, 22px); gap: 5px; }
/* „Importuj plik”: etykieta z klasami przycisku klienta (popup-btn), w środku ukryte pole pliku. */
.pp-file-btn { position: relative; }
.pp-file-btn:focus-within { outline: 1px solid var(--popup-accent); outline-offset: 1px; }
.pp-file-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
.pp-confirm { display: grid; gap: 6px; padding: 8px 10px; border-radius: 4px; font-size: 13px; line-height: 1.4; color: var(--popup-text);
  border: 1px solid color-mix(in srgb, var(--popup-danger, #de5555) 50%, transparent); background: color-mix(in srgb, var(--popup-danger, #de5555) 8%, transparent); }
.pp-tone { display: flex; gap: 0; }
.pp-tone button { all: unset; flex: 1; text-align: center; cursor: pointer; font-size: 12px; padding: 4px 0;
  color: var(--popup-text-medium); border: 1px solid color-mix(in srgb, var(--popup-accent) 40%, transparent); }
.pp-tone button + button { border-left: 0; }
.pp-tone button:first-child { border-radius: 4px 0 0 4px; }
.pp-tone button:last-child { border-radius: 0 4px 4px 0; }
.pp-tone button:hover { color: var(--popup-text); background: color-mix(in srgb, var(--popup-accent) 14%, transparent); }
.pp-tone button.is-on { color: color-mix(in srgb, var(--popup-accent) 12%, #0d0b08); background: var(--popup-accent); }
.pp-palette-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; margin-top: 2px; padding-top: 6px; border-top: 1px solid color-mix(in srgb, var(--popup-accent) 30%, transparent); }
.pp-palette-custom { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--popup-text-medium); }
.pp-palette-custom input { width: 34px; height: 24px; padding: 0; border: 1px solid var(--popup-border); background: none; cursor: pointer; }
`;
