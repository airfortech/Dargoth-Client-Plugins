/**
 * Forge na czas logowania chowa grę (`#main-container { visibility: hidden }`),
 * ale okna pływające (przypięte okna pluginów) i warstwa widgetów leżą na
 * `body`, poza tym kontenerem. Gdy tło strony jest włączone, ekran logowania
 * nie ma własnego tła, więc te okna widać na nim, pod polami logowania. W innych
 * motywach przykrywa je półprzezroczysta nakładka, więc tam nie przeszkadzają.
 */
export const LOGIN_CSS = `body.theme-forged.auth-open :is(.floating-window-root, .widget-layer) { visibility: hidden; }
`;
