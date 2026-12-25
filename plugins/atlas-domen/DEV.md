# Atlas domen: uwagi techniczne

## Uruchomienie i sprawdzanie

```bash
yarn install
yarn typecheck
yarn test
yarn build
```

Lokalnie: `cd ../.. && node dev.mjs`, w kliencie Wtyczki → Dodaj plugin →
Z adresu URL → `http://localhost:5177/atlas-domen/plugin.js`.

## Dane

- Trasy: kopia plików klienta (`src/client/scripts/ships` i `other`)
  w `src/data/transports.json`. Po aktualizacji klienta: `yarn data`.
- Lokacje przystanków dla GPS: `src/data/stopRooms.json` (numer lokacji →
  `internal_id` i obszar). Po `yarn data` uruchom
  `yarn stop-rooms /ścieżka/mapExport.json` z mapą klienta
  (https://delwing.github.io/arkadia-mapa/data/mapExport.json).
- Miasta i położenia: `src/data/placesData.ts` (rodzaje położeń opisuje
  komentarz na początku pliku).
- Grafiki map: `src/data/mapImages.ts` (WebP w kodzie, bo katalog przyjmuje
  tylko pliki .ts/.js/.json). Tworzy je `yarn images` z map bez nazw
  miast w katalogu `maps/` (`ishtar.png` i `old-world.png`, 3840×2330, czyli 2× układ
  współrzędnych punktów 1920×1165). Plugin waży przez to ok. 3,1 MB.

## Zależności od klienta

Okno ma własne przyciski i pola, a kolory bierze ze zmiennych motywu klienta
(`--popup-*`) i czcionek Cinzel / EB Garamond, które ładuje klient. Gdy autor
klienta zmieni te zmienne, wygląd paska narzędzi i panelu może się rozjechać.
Przycisk Atlas świeci przez stan przycisku w stopce (`atlas-domen-open`);
plugin sprawdza co pół sekundy, czy okno jest otwarte. Trasy, punkty i podpisy na mapie mają
stałe kolory, bo leżą na pergaminie grafiki. GPS czyta mapę klienta przez
`api.map` (`getAreas`, `getRoom`) i zdarzenia `enterLocation` (zwykły krok), `mapMove` (ustawienie pozycji) i `mapReady`.

Położenie okna: okno gry to `#main_text_output_msg_wrapper`, okno atlasu to
`.floating-panel` z treścią `.ad-root`. Klient ustawia położenie okna
w atrybucie `style`, więc plugin nadpisuje je własnym `<style>` z `!important`
(inaczej się nie da). Gdy autor klienta zmieni te nazwy, ustawianie położenia
przestanie działać (atlas zostanie tam, gdzie był).

## Identyfikacja lokacji i współrzędne

Punkty kontrolne i przystanki są zapisane z `internal_id` lokacji, a przypisania
po nazwie obszaru, więc po przeniesieniu danych albo zmianie mapy klienta
znajdują swoje lokacje nawet przy innych numerach lokacji. Zestaw z pluginu
porównuje obszar po nazwie, punkt kontrolny po `internal_id`, punkt i napis
miasta po mieście, własne miejsce po id.

Piksele są w układzie grafiki atlasu (1920×1165), więc wielkość okna
i przybliżenie nie zmieniają zapisanych położeń.

Ręcznie ustawione napisy miast są w „Pokaż JSON” (`napisy`); na stałe wpisuje się
je polem `label` w `src/data/placesData.ts`. Tam też trafiają położenia miast
z „Pokaż JSON”.

## Nowy zestaw z pluginu

Nowy zestaw robi się z eksportu: Opcje → „Kopia ustawień” → „Eksportuj do pliku”,
potem w katalogu pluginu:

```bash
yarn zestaw ~/Pobrane/atlas-domen-ustawienia-RRRR-MM-DD_GG-MM-SS.json
```

Skrypt przyjmuje też pliki w dawnym formacie kopii (`atlas-domen-kopia`).

## Kopia ustawień

Eksport i import: `src/backup.ts` na wspólnym nagłówku i plikach
z `my-plugins/shared/` (`settingsBackup.ts`, `fileIo.ts`). W `data` są wszystkie
klucze z `BACKUP_KEYS` (nie tylko opcje). Import zastępuje dane: klucz
nieobecny w pliku jest usuwany. Pliki w dawnym formacie (`atlas-domen-kopia`,
do 0.13.0) nadal się wczytują.

Skrypt zapisuje `src/data/zestaw.json` (bez ustawień, filtrów i widoku mapy).
Przy wydaniu nowej wersji podbij wersję pluginu jak zwykle.
