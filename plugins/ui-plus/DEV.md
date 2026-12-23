# UI+: uwagi techniczne

## Uruchomienie lokalnie

```bash
cd ../.. && node dev.mjs
```

W kliencie: Wtyczki → Dodaj plugin →
Z adresu URL → `http://localhost:5177/ui-plus/plugin.js`.

W katalogu pluginu: `yarn install`, `yarn typecheck`, `yarn test`, `yarn build`.

## Zależności od klienta

`PluginApi` nie daje dostępu do silnika przewijania, więc plugin dokłada
`<style>` do `document` (nie `window`) i tylko obserwuje przeciąganie linii;
samego przeciągania nie przejmuje. Reguły opierają się na elementach klienta:
w głównym oknie `#split-bottom`, `#split-handle`, `#main_text_output_msg_wrapper`,
w oknach pobocznych `.popup-split-bottom`, `.popup-split-handle` oraz kontenerach
`.combat-popup__messages` i `.chat-popup__messages`; po zmianie ich nazw w kliencie
trzeba je poprawić. Zwijanie okien opiera się na `.app-modal`, `.app-modal__dialog`, `.app-modal__header` i zdarzeniu `app-modal:hidden`. Uchwyt zmiany rozmiaru to dodatkowy przycisk w `.app-modal__dialog`, a rozmiary trafiają do arkusza pluginu (reguły na id okna).
Schowany panel jest tylko niewidoczny (`visibility`), jego
wysokość zostaje, bo klient zapisuje ją jako preferowaną. Okna wyniesione do osobnej karty przeglądarki mogą nie dostać stylu.

Tryb „Tylko w wąskim oknie” zawija nagłówki z klasą klienta
`managed-panel__header--stacked`.
