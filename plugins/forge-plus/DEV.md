# Forge+: uwagi techniczne

## Uruchomienie lokalnie

```bash
cd ../.. && node dev.mjs
```

Jeden serwer dla wszystkich pluginów z `my-plugins/`. W kliencie: Wtyczki →
Dodaj plugin → Z adresu URL → `http://localhost:5177/forge-plus/plugin.js`.

W katalogu pluginu: `yarn install`, `yarn typecheck`, `yarn test`, `yarn build`.

## Zależności od klienta

`PluginApi` nie ma wstrzykiwania stylów, więc plugin dokłada `<style>` do
`document` (nie używa `window`). Reguły opierają się na klasach klienta; po
zmianie ich nazw w kliencie trzeba je poprawić:

- przyciski akcji: `.managed-panel .popup-btn--solid` (`src/actionButtonCss.ts`),
- ekran logowania: `body.auth-open`, `.floating-window-root`, `.widget-layer`
  (`src/loginCss.ts`),
- stopka: `#footer-layout`, `.footer-cell`, `.footer-vitals`,
  `#char-state-vitals`, `.footer-chip-grid`, `.footer-chips--text`,
  `.status-slot`, `.chip`, `.chip__text`, `.chip__lab`, `.chip__val`
  (`src/vitals.ts`, `src/footerText.ts`).

Okna wyniesione do osobnej karty przeglądarki mogą nie dostać stylu.

Wysokość wiersza stopki (`rowHeight`) jest w pełnych pikselach i dotyczy
komórki siatki chipów (`.status-slot`), nie tylko chipa: inaczej wiersz z
wyższą zawartością rozpychał siatkę.

Stan postaci w stopce rysuje własny element (`src/ownVitals.ts`, klasa
`fp-vitals`), wstawiany tuż przed blokiem statystyk klienta (`.footer-vitals`
albo `#char-state-vitals` w `#footer-layout`) i pilnowany przez
MutationObserver. Dane to Char.State z `api.events` (`gmcp.char.state`, forma z
`gmcp.char.options`). Klienta chowa CSS przez sąsiedztwo (`.fp-vitals + blok`),
więc gdy wstawienie się nie uda, zostaje stopka klienta. `src/vitalsModel.ts`
to kopia reguł klienta (zakresy, wartości spoczynkowe, progi kolorów z
`ui/web/footer/vitalsModel.ts` i `web/colors.ts`): po ich zmianie w kliencie
trzeba ją poprawić. Liczba w wierszu bierze się z układu stopki („Arkadia” albo
własnego), kolejność z `barOrder`.

## Kopia ustawień

Format pliku, nazwa i czas są wspólne dla pluginów:
`my-plugins/shared/settingsBackup.ts` (nagłówek) i `my-plugins/shared/fileIo.ts`
(zapis i odczyt pliku przez `document`). `src/backup.ts` zna tylko klucze Forge+
(`ustawienia`) i przepuszcza je przez `sanitize`. Import zastępuje ustawienia:
klucz nieobecny w pliku wraca do domyślnego.
