# Forge+

Poprawki motywu **Kuźnia** w kliencie. Działa tylko, gdy Kuźnia jest włączona.

## Co robi (0.5.0)

- **Zawijaj toolbar (przyciski okna pod ⋯).** Ustawienia, reset, blokada, pin, osobne okno i zamknij są schowane pod jednym przyciskiem ⋯ w nagłówku. Klik rozwija pasek z nimi pod nagłówkiem. Zwija się po kliknięciu poza nim, po Escape i po użyciu przycisku.
- **Liczbowe wartości zamiast kafelków (stan postaci w stopce).** Zamiast wysokich kamieni:
  „HP 7/7”, z krótkimi nazwami (HP, ZM, GLO, OBC, PRA, MANA, POS, FOR, UPI, KAC,
  PAN) i kolorową wartością. Tło miga w tych samych momentach co kamienie
  Kuźni (klasy poziomu klienta). Czcionka większa przy ciasnych odstępach, żeby stopka nie rosła. Po N w wierszu (ustawienie układu „Arkadia”
  albo własnego) i w kolejności pasków z ustawień klienta.
- **Nagłówki w wąskich oknach.** Gdy okno jest za wąskie na tytuł i przyciski
  w jednym wierszu, przyciski okna (Swoja, Drużyny, Innych…) przechodzą do
  osobnego wiersza pod tytułem i zawijają się, zamiast wychodzić poza ramkę.

## Uruchomienie lokalnie

```bash
cd ../.. && node dev.mjs
```

Jeden serwer dla wszystkich pluginów z `my-plugins/`. W kliencie: Wtyczki →
Dodaj plugin → Z adresu URL → `http://localhost:5177/forge-plus/plugin.js`.

## Uwagi techniczne

`PluginApi` nie ma wstrzykiwania stylów, więc plugin dokłada `<style>` do
`document` (nie używa `window`). Reguły opierają się na klasach klienta
(`managed-panel__header--stacked` itd.); po zmianie ich nazw w kliencie trzeba je
poprawić. Okna wyniesione do osobnej karty przeglądarki mogą nie dostać stylu.
