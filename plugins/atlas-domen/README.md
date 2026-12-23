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

Wszystko, co atlas zapamiętuje (przypisania obszarów i punkty kontrolne GPS, poprawione punkty i napisy
miast, własne miejsca, ustawienia, wybrana mapa i filtry), jest zapisane
tylko w tej przeglądarce. Menu → Wtyczki → Atlas domen → „Kopia danych”:

- **Zapisz kopię do pliku** pobiera `atlas-domen-kopia-RRRR-MM-DD.json`.
- **Wczytaj kopię z pliku…** pokazuje, co jest w kopii (ile punktów, obszarów,
  miejsc itd.), i dopiero po „Zastąp moje dane” zastępuje dane w tej
  przeglądarce. Zmiany działają od razu, bez przeładowania.

**Moje zmiany w atlasie** (w tym samym oknie) usuwają wybrane grupy: punkty
kontrolne GPS, ustawione obszary, własne miejsca, poprawione punkty miast
albo położenia napisów, z potwierdzeniem. „Przywróć domyślne opcje” zmienia
tylko opcje okna ustawień, bez tych danych.

Punkty kontrolne są zapisane z `internal_id` lokacji, a przypisania po nazwie obszaru, więc po przeniesieniu
znajdują swoje lokacje nawet wtedy, gdy mapa w drugiej przeglądarce ma inne
numery lokacji.

## GPS: gdzie jest postać

Niebieska kropka pokazuje, w której części świata jest postać; zmienia się
przy każdym kroku na mapie klienta. Przycisk ◎ (przy przybliżaniu) albo
„Pokaż” w panelu przełącza mapę i centruje na kropce.

Mapa klienta ma ok. 60 obszarów. Każdy obszar ma przypisanie do atlasu:

- **Miasta.** Jedno miasto: kropka stoi w nim w całym obszarze (np. obszar
  Urbimo → Urbimo, obszar Varieno, czyli łąki wokół miasta → Varieno). Kilka
  miast: kropka staje przy mieście najbliższym w krokach po drogach mapy
  klienta (np. Polnocna Tilea → Toscania, Urbimo, Varieno, Viadaza). Kroki
  liczą się do granicy obszaru miasta, gdy mapa klienta ma obszar o jego
  nazwie, a w innym razie do jego przystanku. Linie dyliżansów nazywają
  miastem także rozdroża poza nim (np. przystanek „Urbimo” linii Varieno –
  Campogrotta stoi w Polnocnej Tilei, 2 kroki przed Urbimo).
- **Punkt na atlasie** dla obszaru bez miasta (Mahakam, Pustynia
  Zerrikańska): kropka z dużą przerywaną obwódką, czyli „gdzieś tutaj”.
- **Brak:** bez kropki, panel pokazuje tylko nazwę obszaru (np. Statki).

W obszarze samego miasta kroki liczą się do jego przystanków (np. w obszarze
Campogrotta kropka stoi przy Alimento, gdy bliżej jest tratwa do Alimento).

**Domyślnie** obszar nazwany jak miasto wskazuje to miasto (i inne miasta
z przystankiem w nim, np. Campogrotta → także Alimento), a obszar
z przystankami statków albo dyliżansów wskazuje te miasta i do tego miasta
z własnym obszarem, do którego się z niego wprost wchodzi (np. Polnocna
Tilea → także Scorcio, Ebino, Campogrotta, Salignac). Pozostałe obszary
są bez położenia, dopóki ich nie ustawisz. Na mapie klienta z grudnia 2026
dotyczy to ok. 20 obszarów, m.in. Mahakamu, Ziem Czaszki, Baccali, Pustyni
Zerrikańskiej i Gór Sinych.

**Punkt kontrolny** („Jestem tutaj”) pokazuje kropkę w swojej lokacji
i okolicy. W obszarze z miastami liczy się jak jeszcze jedno miasto
(najbliższy w krokach wygrywa), w pozostałych, gdy jest najwyżej 15 kroków
stąd. Przydaje się np. przy moście albo przełęczy między miastami.
Punkt można nazwać: wybrać miasto z atlasu (np. Alimento; kropka staje wtedy
w punkcie miasta) albo wpisać własną nazwę (np. Zamek Drachenfels). Panel
pisze wtedy „obszar Campogrotta · Alimento (2 kroki)”, a bez nazwy „przy
Twoim punkcie (2 kroki)”.

Panel pisze np. „Jesteś: obszar Polnocna Tilea · najbliżej Varieno
(12 kroków)”. „Obszar” to nazwa obszaru z mapy klienta (nie miasto).

### Edycja (Edycja → zakładka GPS)

- **Na górze** obszar, w którym stoisz (albo wybrany z listy): jego
  przypisanie i czy jest automatyczne, czy ustawione przez Ciebie.
- **Rodzaj:** *Miasta*, *Punkt* albo *Brak*.
  - *Miasta:* kliknij miasto na atlasie, żeby je dodać albo usunąć
    (miasta obszaru mają niebieską obwódkę), albo wybierz z listy „+ Dodaj
    miasto…” (kliknięcie pokazuje wszystkie, wpisany fragment zawęża listę,
    Enter dodaje pierwsze pasujące). × przy nazwie usuwa miasto.
  - *Punkt:* kliknij na atlasie, gdzie leży obszar; kolejne kliknięcie go
    przenosi.
- **Pokaż na mapie gry** ustawia mapę klienta w obszarze (lokalnie, jak
  `/ustaw`; nic nie idzie do gry), **Przywróć automatyczne** cofa Twoje
  przypisanie, **Mój obszar** wraca do obszaru, w którym stoisz.
- **Pod spodem dwie zakładki:** *Obszary* (wszystkie obszary mapy klienta)
  i *Punkty* (punkty kontrolne ze wszystkich obszarów). Przyciski Miasta /
  Punkt / Brak na górze dotyczą tylko obszaru z nagłówka.
- **Obszary:** bez położenia są na górze; kliknięcie wybiera obszar do edycji
  i pokazuje jego miasto albo punkt na atlasie.
- **Punkty kontrolne:** „Jestem tutaj” (w obszarze, w którym stoisz), potem
  kliknięcie atlasu. Na atlasie to niebieskie romby, na mapie klienta są
  podświetlone. Zaznaczony punkt poprawisz przeciągnięciem, kliknięciem albo
  strzałkami (1 px, z Shiftem 10 px); do tego „Pokaż na mapie gry”,
  „Prowadź” i „Usuń”. Pole „Nazwa w napisie GPS”: wpisz fragment (np. camp,
  bez polskich znaków też), a lista pod polem pokaże pasujące miasta;
  kliknięcie miasta działa od razu. Inną nazwę zapisz Enterem albo
  przyciskiem, puste pole usuwa nazwę. Przesunięcie punktu
  przypisanego do miasta zostawia nazwę miasta, ale daje własne położenie.
- **Z mapy klienta** (prawy przycisk na lokacji → Pluginy): „Atlas: pokaż
  na atlasie”, „Atlas: przypisz obszar” (otwiera edycję obszaru tej
  lokacji) i „Atlas: punkt kontrolny tutaj”.
- Esc odznacza punkt albo wraca do obszaru, w którym stoisz.

Piksele są w układzie grafiki atlasu (1920×1165), więc wielkość okna
i przybliżenie nie zmieniają zapisanych położeń.

**Zmiany mapy klienta.** Gdy gracze przerabiają mapę, numery lokacji mogą się
zmienić. GPS czyta mapę klienta od nowa po jej wczytaniu i przyciskiem
„Odśwież z mapy klienta”. Przystanki i punkty kontrolne są szukane po stałym
identyfikatorze lokacji (`internal_id`), a przypisania po nazwie obszaru.
Panel GPS w edycji mówi, ile punktów albo przystanków się nie odnalazło.

## Położenia miast

| Znacznik | Skąd |
|---|---|
| pełny punkt | punkt z dawnego skryptu Mudleta albo ikona miasta wydrukowana na grafice |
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

## Zestaw z pluginu

Plugin może mieć wbudowany zestaw danych: obszary i punkty kontrolne GPS,
poprawione punkty i napisy miast, własne miejsca (bez ustawień, filtrów
i widoku mapy). Zestaw trafia do pamięci gracza tak, jakby sam to dodał,
więc wszystko można dalej zmieniać i usuwać.

- **Pierwsze uruchomienie:** gracz bez danych dostaje cały zestaw bez pytania.
  Gracz, który ma już coś swojego, widzi okno „Atlas domen: zestaw z pluginu”.
- **Nowy zestaw w aktualizacji:** plugin porównuje każdy wpis w trzech
  wersjach: zestaw wczytany poprzednio, stan gracza i nowy zestaw. Obszar
  liczy się po nazwie, punkt kontrolny po lokacji (`internal_id`), punkt
  i napis miasta po mieście, własne miejsce po id. Okno pokazuje:
  - **nowe, zmienione i usunięte w zestawie** wpisy, których gracz nie
    ruszał: zaznaczone, można odznaczyć;
  - **Masz własną wersję:** wpis zmieniony przez gracza, który zestaw też
    zmienił (albo gracz go usunął, a zestaw zmienił): wybór „Moja wersja”
    albo „Z zestawu”, domyślnie zostaje wersja gracza.

  Wpisy dodane tylko przez gracza i zmiany, których zestaw nie dotyczy,
  nie pojawiają się w oknie i zostają. „Zostaw wszystko po mojemu” nic nie
  zmienia i zamyka ten zestaw na stałe; „Później” pokaże okno przy
  następnym uruchomieniu. Okno otwiera się przypięte, więc kliknięcie obok
  go nie zamyka. Zamknięte krzyżykiem bez wyboru zostawia dane bez zmian
  i pokazuje przypomnienie z przyciskiem „Pokaż zmiany”.
- **Opcje → Zestaw z pluginu:** „Porównaj z moimi danymi…” pokazuje każdą
  różnicę między danymi gracza a zestawem, np. żeby przywrócić wpisy
  z zestawu.

Nowy zestaw robi się z kopii danych: Opcje → „Zapisz kopię do pliku”, potem
w katalogu pluginu:

```bash
yarn zestaw ~/Pobrane/atlas-domen-kopia-RRRR-MM-DD.json
```

Skrypt zapisuje `src/data/zestaw.json` (bez ustawień, filtrów i widoku mapy).
Przy wydaniu nowej wersji podbij wersję pluginu jak zwykle.

## Rozwój

```bash
yarn install
yarn typecheck
yarn test
yarn build
```
