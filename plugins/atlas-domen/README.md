# Atlas domen

Mapy Ishtar i Starego Świata z połączeniami statków i dyliżansów. Pokazuje,
skąd dokąd dopłyniesz albo dojedziesz i ile to trwa, a także w której części
świata jest Twoja postać.

## Otwieranie

- przycisk **Atlas** (świeci, gdy atlas jest otwarty),
- komenda `/atlas`,
- własny klawisz: Klawisze → Pluginy → „Atlas domen: pokaż / ukryj”.

Ustawienia: Menu → Wtyczki → **Atlas domen**. Zmiany działają od razu.

## Ustawienia i wartości domyślne

| Ustawienie | Domyślnie |
|---|---|
| Gdzie jest przycisk | obok linii komend |
| Widok po otwarciu atlasu | wypełnij okno |
| Wielkość kropek i napisów | 100% |
| Powiększanie przy przybliżaniu | 40% |
| Pokazuj na atlasie, gdzie jest postać | włączone |
| Położenie okna atlasu | względem okna gry, u góry, cała szerokość i 80% wysokości |
| Kolejność połączeń | według czasu |
| Statki / Dyliżanse / Nazwy | wszystkie widoczne |

- **Gdzie jest przycisk**: obok linii komend, w stopce, na oknie gry jako
  widżet (dodajesz go w Menu → Widżety → Dodaj → Atlas domen) albo bez
  przycisku.
- **Widok po otwarciu atlasu**: „Wypełnij okno” to mapa na całe okno, bez
  pustych pasów; brzegi mapy mogą wystawać, więc przesuwasz ją myszą.
  Gdy atlas wie, gdzie jesteś, mapa staje na Twojej pozycji. „Cała mapa”
  pokazuje całą mapę, nawet jeśli zostaną puste pasy. Ten widok
  dostajesz też po przełączeniu mapy.
- **Wielkość kropek i napisów**: 60–200%.
- **Powiększanie przy przybliżaniu**: 0% znaczy, że kropki i napisy mają
  zawsze tę samą wielkość, 100%, że rosną razem z mapą.

## Jak korzystać

- **Kliknij miasto**, a zobaczysz trasy wszystkich statków (niebieska
  przerywana linia) i dyliżansów (rdzawa ciągła linia), które się w nim
  zatrzymują.
- **Panel z prawej** pokazuje, dokąd stąd dotrzesz, ile to mniej więcej
  trwa i przez jakie przystanki. Najechanie na cel podświetla drogę,
  kliknięcie przenosi do tego miasta, także na drugiej mapie.
- **Kolejność** celów: według czasu, nazwy albo trasy.
- **Wyszukiwarka** znajduje miasto na obu mapach.
- **Przybliżanie**: kółko myszy, dwa palce, podwójne kliknięcie albo
  przyciski + / − w prawym dolnym rogu mapy. Pod nimi są jeszcze dwa:
  ramka (mapa wypełnia całe okno i staje na Twojej pozycji, jeśli atlas
  ją zna) i ⤢ (widać całą mapę). Mapę przesuwasz,
  przeciągając ją. Esc odznacza miasto.
- **Filtry** Statki / Dyliżanse / Nazwy chowają część mapy.

## Gdzie jest postać

Niebieska kropka pokazuje, w której części świata jesteś. Przesuwa się,
gdy chodzisz, według mapy klienta. Przycisk ◎ przenosi atlas do kropki.

Kropka staje przy najbliższym mieście. Tam, gdzie miasta nie ma (np.
Mahakam), pokazuje okolicę dużą przerywaną obwódką. W niektórych miejscach
nie ma jej wcale: wtedy panel podaje tylko nazwę obszaru.

Plugin ma wbudowane położenia dla większości świata. Gdy kropka stoi źle
albo jej nie ma, możesz to poprawić w trybie edycji (niżej).

## Tryb edycji

Przycisk **Edycja** w atlasie. Są tu dwie zakładki:

- **Miejsca**: przeciągasz miasto, które stoi w złym miejscu, i ustawiasz,
  z której strony kropki ma być jego nazwa. Tu też dodajesz **własne
  miejsca** z nazwą i notatką („+ Dodaj miejsce”). Jeśli nazwa jest taka jak
  przystanek statku albo dyliżansu, miejsce dostaje jego połączenia.
- **GPS**: ustawiasz, do jakich miast należy obszar, w którym stoisz, albo
  zaznaczasz go punktem na mapie. Przycisk **„Jestem tutaj”** stawia punkt
  kontrolny w Twojej lokacji, np. przy moście albo przełęczy; możesz go
  nazwać.

Każdą zmianę możesz cofnąć („Przywróć położenie”, „Przywróć automatyczne”).

Na mapie klienta, pod prawym przyciskiem myszy na lokacji → Pluginy, są
skróty: pokaż na atlasie, przypisz obszar, punkt kontrolny tutaj.

## Aktualizacje danych

Po aktualizacji pluginu z nowymi położeniami miast albo GPS:

- jeśli niczego nie zmieniałeś, dostajesz je bez pytania,
- jeśli masz własne zmiany, okno pokaże, co jest nowe, i pozwoli wybrać:
  Twoja wersja czy z aktualizacji. Domyślnie zostaje Twoja.

## Położenie okna atlasu

W oknie ustawień Atlasu domen, sekcja „Położenie okna atlasu”. Gotowe ustawienia:
całe okno gry, prawa albo dolna połowa gry, środek przeglądarki, cała
przeglądarka albo swobodnie. Możesz też ustawić dokładnie miejsce i
wielkość okna; schemat pokazuje na bieżąco, gdzie będzie.

## Kopia ustawień

Twoje zmiany w atlasie są zapisane tylko w tej przeglądarce. W oknie
ustawień Atlasu domen, sekcja „Kopia ustawień”:

- **Eksportuj do pliku** zapisuje wszystko: obszary i punkty GPS, miasta,
  własne miejsca i opcje. Na drugim komputerze kliknij **Importuj
  z pliku**. Import zastępuje dane atlasu w tej przeglądarce,
  więc plugin najpierw pyta o zgodę,
- **Moje zmiany w atlasie** usuwają wybrane rodzaje zapisanych danych,
  np. wszystkie własne miejsca albo punkty kontrolne GPS (także te
  z zestawu z pluginu). Opcje z okna ustawień zostają bez zmian.
