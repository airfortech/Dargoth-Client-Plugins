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
`document` (nie używa `window`). Reguły opierają się na klasach klienta
(`managed-panel__header--stacked` itd.); po zmianie ich nazw w kliencie trzeba je
poprawić. Okna wyniesione do osobnej karty przeglądarki mogą nie dostać stylu.

Stan postaci w stopce miga przez klasy poziomu, które klient nadaje kamieniom
Kuźni; liczba w wierszu bierze się z ustawienia układu stopki („Arkadia” albo
własnego).
