/**
 * Poprawki nagłówków okien w motywie Kuźnia (`.theme-forged`).
 *
 * Klient zwęża nagłówek okna, gdy brakuje miejsca: dokłada klasę
 * `managed-panel__header--stacked` (tytuł i przyciski okna u góry, własne
 * przyciski okna w osobnym wierszu poniżej, z zawijaniem). Kuźnia nadpisuje
 * jednak `display`, `height` i `padding` nagłówka bardziej szczegółowym
 * selektorem, więc ten tryb przestaje działać: wysokość zostaje 38 px
 * i przyciski wychodzą poza ramkę albo nachodzą na siebie.
 *
 * Poniższe reguły przywracają tryb „stacked” w Kuźni. Selektor ma jedną klasę
 * więcej niż reguła Kuźni, więc wygrywa bez `!important`.
 */
const HEADER = ".theme-forged .managed-panel .managed-panel__header.managed-panel__header--stacked";

export const HEADER_CSS = `
${HEADER} {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    "ornament title buttons"
    "custom custom custom";
  align-items: center;
  column-gap: 9px;
  row-gap: 4px;
  height: auto;
  min-height: 38px;
  padding: 5px 12px 7px 15px;
}
${HEADER}::before {
  grid-area: ornament;
}
${HEADER} > .managed-panel__title {
  grid-area: title;
  min-width: 0;
  line-height: 28px;
}
${HEADER} .managed-panel__header-actions {
  display: contents;
}
${HEADER} .managed-panel__window-buttons {
  grid-area: buttons;
  display: flex;
  align-items: center;
  gap: 2px;
}
${HEADER} .managed-panel__custom-actions {
  grid-area: custom;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: 0;
}
`;
