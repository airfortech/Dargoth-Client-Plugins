# Atlas domen

Mapy Ishtar i Starego Świata z połączeniami statków i dyliżansów. Pokazują,
dokąd możesz dopłynąć albo dojechać i ile trwa podróż, a niebieska kropka
pokazuje, w której części świata przebywa twoja postać.

## Otwieranie

- przycisk **Atlas**,
- komenda `/atlas`,
- własny klawisz: Klawisze → Pluginy → „Atlas domen: pokaż / ukryj”.

Ustawienia otworzysz przez Menu → Wtyczki → **Atlas domen**. Zmiany działają
od razu.

## Ustawienia i wartości domyślne

| Ustawienie | Domyślnie |
|---|---|
| Gdzie jest przycisk | obok linii komend |
| Widok po otwarciu atlasu | wypełnij okno |
| Wielkość kropek i napisów | 100% |
| Powiększanie przy przybliżaniu | 40% |
| Pokazuj na atlasie, gdzie jest postać | włączone |
| Położenie okna atlasu | względem okna gry, u góry, cała szerokość i 80% wysokości |

- **Gdzie jest przycisk**: obok linii komend, w stopce, na oknie gry albo
  nigdzie. Przycisk na oknie gry dodajesz raz: Menu → Widżety → Dodaj →
  Atlas domen.
- **Widok po otwarciu atlasu**: przy „Wypełnij okno” mapa zajmuje całe okno,
  bez pustych pasów, a brzegi, które się nie mieszczą, odsłonisz,
  przeciągając mapę. Jeśli atlas zna twoją pozycję, ustawia mapę tak, żeby
  była na środku. Przy „Cała mapa” widać ją w całości, czasem z pustymi
  pasami. Ten sam widok dostajesz po przełączeniu mapy.
- **Wielkość kropek i napisów**: od 60 do 200%, gdy mapa nie jest
  przybliżona.
- **Powiększanie przy przybliżaniu**: przy 0% kropki i napisy mają zawsze
  tę samą wielkość, przy 100% rosną razem z mapą.
- **Pokazuj na atlasie, gdzie jest postać**: włącza i wyłącza niebieską
  kropkę.

## Jak korzystać

- **Kliknij miasto**, a zobaczysz trasy statków (niebieska linia) i
  dyliżansów (rdzawa linia), które się w nim zatrzymują.
- **Panel z prawej** pokazuje, dokąd stąd dotrzesz, ile mniej więcej trwa
  podróż i przez jakie przystanki prowadzi. Po najechaniu na cel podświetla
  się droga, a kliknięcie przenosi do tego miasta, także na drugiej mapie.
- **Kolejność** celów: według czasu, nazwy albo trasy.
- **Wyszukiwarka** znajduje miasta na obu mapach.
- **Przybliżanie**: kółko myszy, dwa palce, podwójne kliknięcie albo
  przyciski w prawym dolnym rogu mapy: + i −, ramka (mapa wypełnia okno),
  ⤢ (cała mapa) i ◎ (twoja pozycja). Mapę przesuwasz, przeciągając ją,
  a Esc odznacza wybrane miasto.
- **Filtry** Statki, Dyliżanse i Nazwy pokazują albo chowają linie i nazwy
  miast.

## Gdzie jest postać

Niebieska kropka pokazuje, w której części świata jesteś, i przesuwa się
razem z tobą. Atlas odczytuje twoje położenie z mapy klienta. Przycisk ◎
przenosi atlas do twojej pozycji.

Kropka stoi przy najbliższym mieście. Tam, gdzie w pobliżu nie ma miasta
(np. w Mahakamie), duże przerywane kółko zaznacza okolicę. W niektórych
miejscach kropki nie ma wcale, a panel podaje tylko nazwę obszaru.

Plugin zna położenie większości obszarów. Jeśli kropka pokazuje złe
miejsce albo jej brakuje, popraw to w trybie edycji.

## Tryb edycji

Przycisk **Edycja** w atlasie otwiera dwie zakładki:

- **Miejsca**: przeciągnij miasto, jeśli stoi w złym miejscu, i wybierz,
  po której stronie kropki ma być nazwa. Przyciskiem „+ Dodaj miejsce”
  dodasz własne miejsce z nazwą i notatką. Jeśli nazwa jest taka sama jak
  przystanek statku albo dyliżansu, miejsce dostaje jego połączenia.
- **GPS**: wybierz, do których miast należy obszar, w którym stoisz, albo
  zaznacz go punktem na mapie. Przycisk **„Jestem tutaj”** dodaje punkt
  kontrolny tam, gdzie stoisz, np. przy moście albo przełęczy. Punkt możesz
  nazwać.

Zmiany cofniesz przyciskami „Przywróć położenie” i „Przywróć automatyczne”.

Na mapie klienta kliknij lokację prawym przyciskiem myszy i wybierz
Pluginy. Znajdziesz tam „Atlas: pokaż na atlasie”, „Atlas: przypisz
obszar” i „Atlas: punkt kontrolny tutaj”.

## Położenie okna atlasu

Sekcja „Położenie okna atlasu” w ustawieniach. Gotowe ustawienia: całe
okno gry, prawa albo dolna połowa gry, środek przeglądarki, cała
przeglądarka. Możesz też ustawić dokładnie miejsce i wielkość okna, a
schemat od razu pokazuje, gdzie ono będzie. Przy „Swobodnie” przesuwasz
okno i zmieniasz jego wielkość myszą.

## Zestaw z pluginu

Plugin ma gotowe obszary i punkty kontrolne GPS. Przy pierwszym
uruchomieniu wczytuje je od razu, a potem możesz je zmieniać i usuwać jak
własne.

Gdy aktualizacja pluginu przyniesie nowy zestaw, pojawi się okno ze
zmianami. Zmiany w tym, czego nie ruszałeś, są już zaznaczone. Przy
wpisach, które masz po swojemu, wybierasz między „Moja wersja” i „Z
zestawu”, a domyślnie zostaje twoja. Na końcu kliknij „Wczytaj
zaznaczone” albo „Zostaw wszystko po mojemu”. Po kliknięciu „Później”
okno wróci przy następnym uruchomieniu; możesz je też otworzyć
w ustawieniach, w sekcji „Zestaw z pluginu”. Jest tam również przycisk
„Porównaj z moimi danymi…”.

## Kopia ustawień

Dane atlasu są zapisane tylko w tej przeglądarce. W sekcji „Kopia
ustawień” w ustawieniach:

- **Eksportuj do pliku** zapisuje wszystko: obszary i punkty GPS, miasta,
  własne miejsca i opcje.
- **Importuj z pliku** wczytuje taki plik, np. na drugim komputerze.
  Import zastępuje dane atlasu w tej przeglądarce, więc plugin najpierw
  pyta o zgodę.

W sekcji **Moje zmiany w atlasie** usuniesz wybrane rodzaje danych, np.
wszystkie własne miejsca albo punkty kontrolne GPS, także te z zestawu.
Opcje z okna ustawień zostają bez zmian.
