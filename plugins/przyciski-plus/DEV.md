# Przyciski+: uwagi techniczne

## Uruchomienie lokalnie

```bash
cd ../.. && node dev.mjs
```

W kliencie: Wtyczki → Dodaj plugin → Z adresu URL →
`http://localhost:5177/przyciski-plus/plugin.js`. Nowy plugin wymaga restartu
`my-plugins/dev.mjs`.

W katalogu pluginu: `yarn install`, `yarn typecheck`, `yarn test`, `yarn build`.

## Zależności od klienta i uwagi

- Okna klienta w niektórych motywach (Kuźnia) mają ciemną krawędź i widoczną ramkę kilka
  pikseli w głąb. Plugin odczytuje jej grubość z motywu (`::after` okna klienta): odsunięcie
  panelu „względem okna gry” liczy się od tej widocznej ramki, a okienko kategorii stoi tak,
  żeby jego widoczna ramka była równo z przyciskami. W motywach bez takiej ramki nic się nie zmienia.
- Okno gry plugin znajduje po id `main_text_output_msg_wrapper` (jak Atlas domen);
  gdy klient go nie pokazuje, panel liczy położenie od przeglądarki. Kod położenia
  jest wspólny z Atlasem: `my-plugins/shared/placement.ts`.
- Starsze ustawienia (róg + marginesy) są przeliczane na wyrównanie względem przeglądarki.
- Przyciski sprzed układów (wersje do 0.8) stają się własnym układem „Mój układ”.
- Okienko kategorii używa klas okien klienta (`managed-panel`, `floating-panel`,
  `managed-panel__header`, `managed-panel__title`), więc ramkę, płytę, nagłówek
  i tytuł bierze z motywu, jak okno Atlasu. Tło treści jest takie jak panel boczny
  Atlasu (`--popup-section-bg`).
- Wygląd przycisków liczy się ze zmiennych motywu klienta (`--theme-*`, `--popup-*`),
  więc zmienia się razem z motywem. Klient ma globalne `button { opacity: .75 }`;
  plugin je nadpisuje, żeby przyciski były pełne. Jeśli autor klienta zmieni te
  zmienne albo reguły, wygląd trzeba będzie poprawić.
- Gdy klient pokazuje okno logowania (klasa `auth-open` na `body`), panel i okienka są
  ukryte. To klasa klienta, którą autor może zmienić.
