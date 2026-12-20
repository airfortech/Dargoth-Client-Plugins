# Atlas domen

Mapy Ishtar i Starego Świata z połączeniami statków i dyliżansów.

## Otwieranie

- przycisk **Atlas** (włącza i wyłącza okno; świeci, gdy okno jest otwarte),
- komenda `/atlas`,
- klawisz: Klawisze → Pluginy → „Atlas domen: pokaż / ukryj” (domyślnie bez klawisza).

## Ustawienia

Menu główne → Wtyczki → **Atlas domen** otwiera okno ustawień:

- **Gdzie jest przycisk:** obok linii komend (domyślnie), w stopce obok
  plakietek, na oknie gry jako widżet (dodaj go raz: Menu → Widżety → Dodaj →
  Atlas domen; domyślnie trafia w prawy górny róg i można go przesunąć) albo
  bez przycisku.
- **Wielkość kropek i napisów (%):** przy całej mapie w oknie, 60–200.
- **Powiększanie przy przybliżaniu (%):** 0 = kropki i napisy mają zawsze tę
  samą wielkość, 100 = rosną razem z mapą. Domyślnie 40, czyli przy
  największym przybliżeniu są ok. 2 razy większe.

Zmiany działają od razu i są zapisywane w tej przeglądarce.

## Co robi

- Kliknięcie miasta pokazuje trasy wszystkich kursów, które się w nim
  zatrzymują: statki (przerywana, niebieska linia) i dyliżanse (ciągła, rdzawa).
  Linia idzie od przystanku do przystanku, tak jak płynie statek albo jedzie
  dyliżans: kurs Novigrad › Blaviken › Daevon to odcinki Novigrad–Blaviken
  i Blaviken–Daevon, a nie dwa łuki z Novigradu.
- Panel z prawej: cele z przybliżonym czasem podróży, nazwą trasy
  i przystankami po drodze. Najechanie na cel podświetla drogę do niego,
  kliknięcie przenosi do tego miasta (także na drugą mapę).
- Wyszukiwarka miast na obu mapach.
- Przybliżanie: kółko myszy, dwa palce, podwójne kliknięcie, przyciski + / − / ⤢.
  Przeciąganie przesuwa mapę. Esc odznacza miasto.
- Filtry Statki / Dyliżanse / Nazwy pamiętane między sesjami.

## Położenia miast

| Znacznik | Skąd |
|---|---|
| pełny punkt | punkt z dawnego skryptu Mudleta albo ikona miasta wydrukowana na grafice |
| kropkowany punkt, nazwa kursywą | położenie przybliżone (z czasów przejazdu albo z mapy gry) |
| fioletowa obwódka | położenie ustawione przez Ciebie |
| zielona obwódka | własne miejsce |

**Tryb edycji** (przycisk Edycja): przeciągnij punkt w nowe miejsce albo wybierz
miasto i kliknij mapę. Miejsca bez punktu (Mekan, Baccala, Wyspa Miłości,
Bretonia) są na liście w panelu. „Przywróć położenie” cofa zmianę jednego miasta,
„Pokaż JSON” daje wszystkie zmiany do skopiowania (np. żeby wpisać je na stałe
do pluginu). Zmiany zapisują się w tej przeglądarce; telefon i drugi komputer
mają własne.

**Własne miejsca** (tryb edycji → Własne miejsca → „+ Dodaj miejsce”): dowolne
miejsce z gry, z nazwą, mapą i notatką. Punkt na mapie stawiasz po dodaniu
(kliknięcie mapy) albo wcale; miejsce bez punktu i tak jest w wyszukiwarce.
Gdy nazwa jest taka jak przystanek statku albo dyliżansu w danych klienta
(polskie znaki i cudzysłowy nie mają znaczenia), miejsce dostaje połączenia,
np. „Przełęcz” łączy się dyliżansem z Rivią i Scalą. Przy tej samej nazwie co
miasto wbudowane połączenia zostają przy mieście wbudowanym. Wybierz własne
miejsce w edycji, żeby zmienić nazwę, mapę, notatkę albo je usunąć.
„Przywróć wszystkie” nie rusza punktów własnych miejsc.

**Napisy miast** układają się same: każdy napis bierze jedno z 8 miejsc wokół
kropki tak, żeby jak najmniej nachodził na inne napisy i kropki. Układ liczy
się od nowa przy każdym przybliżeniu. W trybie edycji, po wybraniu miasta,
siatka „Położenie napisu” ustawia napis na stałe, jak na klawiaturze
numerycznej (kropka to 5):

```
7 8 9
4 · 6
1 2 3
```

Klawisze 1–9 robią to samo, a 5 (A) przywraca układ automatyczny. Ręcznie
ustawione napisy są też w „Pokaż JSON” (`napisy`); na stałe wpisuje się je
polem `label` w `src/data/placesData.ts`.

## Dane

- Trasy: kopia plików klienta (`src/client/scripts/ships` i `other`)
  w `src/data/transports.json`. Po aktualizacji klienta: `yarn data`.
- Miasta i położenia: `src/data/placesData.ts`. Metody wyznaczenia położeń
  przybliżonych: `docs/mapa-podrozy-punkty.md` w głównym repozytorium.
- Grafiki map: `src/data/mapImages.ts` (WebP w kodzie, bo katalog przyjmuje
  tylko pliki .ts/.js/.json). Tworzy je `yarn images` z map bez nazw miast
  (`mudlet-settings/maps/final`, 3840×2330, czyli 2× układ współrzędnych
  punktów 1920×1165). Plugin waży przez to ok. 3,1 MB.

## Zależności od klienta

Okno ma własne przyciski i pola, a kolory bierze ze zmiennych motywu klienta
(`--popup-*`) i czcionek Cinzel / EB Garamond, które ładuje klient. Gdy autor
klienta zmieni te zmienne, wygląd paska narzędzi i panelu może się rozjechać.
Przycisk Atlas świeci przez stan przycisku w stopce (`atlas-domen-open`);
plugin sprawdza co pół sekundy, czy okno jest otwarte. Trasy, punkty i podpisy na mapie mają
stałe kolory, bo leżą na pergaminie grafiki.

## Rozwój

```bash
yarn install
yarn typecheck
yarn test
yarn build
```
