/**
 * Główny przycisk akcji klienta (`.popup-btn--solid`: Dodaj, Zapisz, Przywróć,
 * Prowadź...) ma akcentowe tło i pisze na nim kolorem `--popup-bg`. Kuźnia robi
 * to tło przezroczystym w całym oknie, więc tekst znika. Dajemy mu ciemny kolor
 * płyty (jak Kuźnia robi to w przeglądarce logów). Selektor jest dłuższy niż
 * reguła klienta (także dla :hover), więc wygrywa bez `!important`.
 */
export const ACTION_BUTTON_CSS = `body.theme-forged .managed-panel .popup-btn.popup-btn--solid,
body.theme-forged .managed-panel .popup-btn.popup-btn--solid:hover {
  color: #15120d;
}
`;
