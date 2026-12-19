/**
 * Kuźnia robi tło okien przezroczystym (`--popup-bg: transparent` na całym
 * oknie), a panel najnowszych linii (`.popup-split-bottom`, pod linią separatora
 * w oknach pobocznych: Walka, Czat, okna pluginów) bierze z niego swoje tło.
 * Bez własnego koloru przewijany tekst prześwituje przez panel i nakłada się na
 * aktualny. Kolor to dno płyty okna Kuźni. W innych motywach reguła nie działa.
 */
export const SPLIT_PANE_CSS = `body.theme-forged .popup-split-bottom { --popup-bg: #0a0a09; }
`;
