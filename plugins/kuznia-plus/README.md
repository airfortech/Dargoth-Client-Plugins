# Kuźnia+

Poprawki motywu **Kuźnia** w kliencie. Działa tylko, gdy Kuźnia jest włączona.

## Co robi (0.2.1)

- **Przyciski okna pod ⋯.** Ustawienia, reset, blokada, pin, osobne okno i zamknij są schowane pod jednym przyciskiem ⋯ w nagłówku. Klik rozwija pasek z nimi pod nagłówkiem. Zwija się po kliknięciu poza nim, po Escape i po użyciu przycisku.
- **Nagłówki w wąskich oknach.** Gdy okno jest za wąskie na tytuł i przyciski
  w jednym wierszu, przyciski okna (Swoja, Drużyny, Innych…) przechodzą do
  osobnego wiersza pod tytułem i zawijają się, zamiast wychodzić poza ramkę.

## Uruchomienie lokalnie

```bash
cd ../.. && node dev.mjs
```

Jeden serwer dla wszystkich pluginów z `my-plugins/`. W kliencie: Wtyczki →
Dodaj plugin → Z adresu URL → `http://localhost:5177/kuznia-plus/plugin.js`.

## Uwagi techniczne

`PluginApi` nie ma wstrzykiwania stylów, więc plugin dokłada `<style>` do
`document` (nie używa `window`). Reguły opierają się na klasach klienta
(`managed-panel__header--stacked` itd.); po zmianie ich nazw w kliencie trzeba je
poprawić. Okna wyniesione do osobnej karty przeglądarki mogą nie dostać stylu.
