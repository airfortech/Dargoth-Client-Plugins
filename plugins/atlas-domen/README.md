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
- **Pokazuj na atlasie, gdzie jest postać:** kropka GPS (domyślnie włączona).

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
- **Kolejność połączeń** (pod nazwą miasta): *czas* (najkrótszy przejazd na
  górze), *nazwa* (alfabetycznie) albo *trasa* (linia po linii, przystanki
  w kolejności kursu; gdy kurs staje w mieście dwa razy, następny przystanek
  liczy się w obie strony). Wybór jest pamiętany.

## Położenie okna atlasu

Menu → Wtyczki → Atlas domen → „Położenie okna atlasu”:

- **Szybkie ustawienia:** całe okno gry, prawa albo dolna połowa gry, środek
  przeglądarki, cała przeglądarka, swobodnie.
- **Względem czego:** swobodnie (okno przesuwasz myszą, jak dotąd), względem
  okna gry (tekstu gry; dopasowuje się po zmianie układu klienta) albo
  względem całej przeglądarki.
- **Wyrównanie:** siatka 3×3 jak na klawiaturze numerycznej (rogi, boki, środek).
- **Odsunięcie** od wybranej krawędzi do środka (przy środku: przesunięcie),
  w px albo w % (szerokości lub wysokości okna gry albo przeglądarki).
- **Szerokość i wysokość** w % albo w px.
  Zmiana jednostki przelicza wartość, więc okno nie skacze. Liczby działają
  już w trakcie pisania; wartość spoza granic zostaje przycięta po wyjściu
  z pola.
- **Schemat** pokazuje przeglądarkę, okno gry i miejsce atlasu na żywo.
  Prawdziwe okno też zmienia się od razu, jeśli jest otwarte: przypnij atlas,
  bo nieprzypięte okno zamyka się przy otwieraniu ustawień.

Gdy położenie ustawia plugin, okna nie przesuniesz ani nie zmienisz myszą
(znikają uchwyty krawędzi). Okno zawsze mieści się w przeglądarce i ma co
najmniej 320×240 px. Okno przypięte do boku klienta (zadokowane) zostaje
tam, gdzie jest.

Zależność od klienta: okno gry to `#main_text_output_msg_wrapper`, okno
atlasu to `.floating-panel` z treścią `.ad-root`. Klient ustawia położenie
okna w atrybucie `style`, więc plugin nadpisuje je własnym `<style>`
z `!important` (inaczej się nie da). Gdy autor klienta zmieni te nazwy,
ustawianie położenia przestanie działać (atlas zostanie tam, gdzie był).

## Kopia danych

Wszystko, co atlas zapamiętuje (kalibracje GPS, poprawione punkty i napisy
miast, własne miejsca, ustawienia, wybrana mapa i filtry), jest zapisane
tylko w tej przeglądarce. Menu → Wtyczki → Atlas domen → „Kopia danych”:

- **Zapisz kopię do pliku** pobiera `atlas-domen-kopia-RRRR-MM-DD.json`.
- **Wczytaj kopię z pliku…** pokazuje, co jest w kopii (ile kalibracji,
  miejsc itd.), i dopiero po „Zastąp moje dane” zastępuje dane w tej
  przeglądarce. Zmiany działają od razu, bez przeładowania.

Kalibracje są zapisane z `internal_id` lokacji, więc po przeniesieniu
znajdują swoje lokacje nawet wtedy, gdy mapa w drugiej przeglądarce ma inne
numery lokacji.

## GPS: gdzie jest postać

Niebieska kropka pokazuje przybliżone położenie postaci; zmienia się przy
każdym kroku na mapie klienta. Przycisk ◎ (przy przybliżaniu) albo „Pokaż”
w panelu przełącza mapę i centruje na kropce.

Mapa klienta ma kilkadziesiąt obszarów, każdy z własnym układem kratek, które
nie łączą się ze sobą. Dlatego każdy obszar dostaje własne przeliczenie
kratek na punkt atlasu (przesunięcie i skala), liczone z kotwic. Twoje
kalibracje i przystanki liczą się razem i oba są pinezkami, które poprawiają
okolicę. Rodzaje kotwic, od najlepszej:

1. **Twoja kalibracja** (zakładka GPS w trybie edycji, opis niżej).
   Kalibracja to pinezka: w tej lokacji kropka trafia dokładnie w wskazany
   punkt, a poprawka działa w okolicy (w ok. 15 krokach słabnie do połowy,
   dalej zanika). Kilka kalibracji w jednym obszarze się sumuje: wzdłuż traktu
   poprawiaj kropkę co kilkanaście kroków, a między pinezkami przechodzi
   płynnie. Nowa kalibracja zastępuje starą tylko w promieniu 2–3 kroków.
2. **Przystanek** statku albo dyliżansu w mieście z punktem na atlasie.
   Też jest pinezką: na przystanku kropka stoi dokładnie w mieście, nawet gdy
   obszar ma kilka przystanków, których jedno przeliczenie nie trafia naraz
   (np. Północna Tilea). Kalibracja w tej samej lokacji ma pierwszeństwo.
   Miasto stawia się po przystankach dyliżansu; port liczy się tylko
   w mieście bez dyliżansu (port bywa na skraju miasta albo za rzeką).
3. **Środek obszaru** nazwanego jak miasto (np. obszar Brugge).
4. **Sąsiad:** obszar bez kotwic bierze przeliczenie od sąsiedniego obszaru
   przez przejścia graniczne (kropka z przerywaną obwódką). To najmniej
   dokładne, warto tu skalibrować.

### Edycja kalibracji (Edycja → zakładka GPS)

- **Na atlasie** kalibracje to niebieskie romby; miasta są wtedy przygaszone
  i nie da się ich przesunąć. **Na mapie klienta** lokacje kalibracji są
  podświetlone na niebiesko (tylko gdy zakładka GPS jest otwarta).
- **Lista** pod spodem: kalibracje pogrupowane po obszarach, obszar, w którym
  stoisz, pierwszy; przy każdej nazwa lokacji (albo numer) i liczba kroków.
- **Kliknięcie** rombu albo pozycji na liście zaznacza kalibrację, przybliża
  do niej atlas i **ustawia mapę klienta w jej lokacji** (lokalnie, jak
  `/ustaw`; nic nie idzie do gry). Przycisk „Wróć do mojej lokacji” cofa to,
  a pierwszy prawdziwy krok w grze i tak ustawia mapę na nowo.
- **Poprawianie** zaznaczonej: przeciągnij romb, kliknij atlas w nowym
  miejscu, użyj strzałek w panelu albo na klawiaturze (2 px, z Shiftem 10 px).
  Do tego „Prowadź” (droga na mapie klienta, jak jej „Prowadź”) i „Usuń”.
  Esc odznacza.
- **Nowa:** „Jestem tutaj”, potem kliknięcie atlasu tam, gdzie stoi postać.
  Bez zaznaczenia strzałki przesuwają kropkę tam, gdzie stoisz (tworzą
  kalibrację albo poprawiają najbliższą).
- **Z mapy klienta** (prawy przycisk na lokacji → Pluginy):
  „Atlas: pokaż na atlasie” otwiera atlas w miejscu tej lokacji (czerwone
  kółko przez kilka sekund), „Atlas: kalibruj tę lokację” ustawia w niej mapę
  klienta i od razu włącza „Jestem tutaj”.
- Lokacja, której nie ma już na mapie klienta, jest szara i przekreślona:
  usuń ją albo zrób nową.

Piksele są w układzie grafiki atlasu (1920×1165), więc wielkość okna
i przybliżenie nie zmieniają zapisanych położeń.

Panel pisze np. „Jesteś: obszar Urbimo · położenie dobre”. „Obszar” to nazwa
obszaru z mapy klienta (nie miasto), a ocena odpowiada kotwicy: *dokładne*
(1), *dobre* (2), *średnie* (3), *zgrubne* (4). Po najechaniu myszą na napis
widać, skąd położenie się wzięło.

Lokacje pod ziemią liczą się jak powierzchnia tego samego obszaru (poziom
mapy jest pomijany). Obszar, którego nie da się powiązać z atlasem (np. Ziemie
Czaszki), pokazuje tylko nazwę; kalibracja nada mu położenie.

Na mapie klienta z grudnia 2026 typowy błąd to kilkadziesiąt pikseli atlasu
(sprawdzane przez zgadywanie miast bez ich własnych kotwic: mediana 58 px,
najwięcej ok. 190 px), a położenie ma ok. 88% lokacji.

**Zmiany mapy klienta.** Gdy gracze przerabiają mapę, numery lokacji mogą się
zmienić. Przeliczenia liczą się zawsze od nowa z aktualnej mapy klienta
(po jej wczytaniu i przyciskiem „Przelicz położenia”). Przystanki i Twoje
kalibracje są szukane po stałym identyfikatorze lokacji (`internal_id`), a gdy
go zabraknie, po nazwie obszaru i zapisanych kratkach. Panel GPS w edycji
mówi, ile kalibracji albo przystanków się nie odnalazło.

## Położenia miast

| Znacznik | Skąd |
|---|---|
| pełny punkt | punkt z dawnego skryptu Mudleta albo ikona miasta wydrukowana na grafice |
| kropkowany punkt, nazwa kursywą | położenie przybliżone (z czasów przejazdu albo z mapy gry) |
| fioletowa obwódka | położenie ustawione przez Ciebie |
| zielona obwódka | własne miejsce |

**Tryb edycji** (przycisk Edycja, zakładka Miejsca): przeciągnij punkt w nowe miejsce albo wybierz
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
- Lokacje przystanków dla GPS: `src/data/stopRooms.json` (numer lokacji →
  `internal_id` i obszar). Po `yarn data` uruchom
  `yarn stop-rooms /ścieżka/mapExport.json` z mapą klienta
  (https://delwing.github.io/arkadia-mapa/data/mapExport.json).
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
stałe kolory, bo leżą na pergaminie grafiki. GPS czyta mapę klienta przez
`api.map` (`getAreas`, `getRoom`) i zdarzenia `enterLocation` (zwykły krok), `mapMove` (ustawienie pozycji) i `mapReady`.

## Rozwój

```bash
yarn install
yarn typecheck
yarn test
yarn build
```
