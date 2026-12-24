# Przyciski+

Panel własnych przycisków na oknie gry. Przycisk może:

- wysłać komendę albo alias (to samo, co wpisałbyś w linii komend),
- otworzyć okienko z kolejnymi przyciskami, podzielonymi na sekcje
  (kategorię, np. „Walka” albo „Zioła”).

Plugin sam niczego nie wysyła: komenda idzie do gry tylko po kliknięciu
przycisku.

Ustawienia: Menu → Wtyczki → **Przyciski+**. Zmiany działają od razu.

## Na start

Po instalacji widzisz układ **„Aliasy klienta”**: pionowy panel w prawym
górnym rogu okna gry z kategoriami Postać, Walka, Ruch, Ekwipunek, Zioła,
Drużyna, Okna i Ustawienia oraz przyciskiem Loot. Przyciski uruchamiają
aliasy wbudowane w klienta i kilka zwykłych komend gry (np. „przestań
walczyć”).

Ten układ możesz zmieniać: przy pierwszej zmianie plugin robi jego kopię
„Aliasy klienta (kopia)” i zmiany trafiają do niej. Możesz też zacząć od
układu **„Pusty”** albo założyć własny przyciskiem „Nowy pusty”.

## Ustawienia i wartości domyślne

Nowy, pusty układ zaczyna od takich ustawień:

| Ustawienie | Domyślnie |
|---|---|
| Względem czego | okno gry |
| Wyrównanie | lewy górny róg |
| Odsunięcie od krawędzi | 8 px w poziomie i w pionie |
| Układ przycisków | poziomo |
| Szerokość panelu | 100% okna gry |
| Odstęp między przyciskami | 4 px |
| Domyślny kolor przycisków | z motywu |
| Okienko kategorii otwiera się | pod panelem (poziomo zawsze pod albo nad, zależnie od wyrównania) |
| Dołącz układ panelu do eksportu | włączone |

Przyciski, które nie mieszczą się w jednym rzędzie, przechodzą do
następnego. Panel nigdy nie wychodzi poza okno gry.

## Chowanie przycisków

W panelu jest mały przełącznik po stronie wyrównania panelu:
- w pionowym nad przyciskami (▴), a przy wyrównaniu do dołu pod nimi (▾),
  na całą szerokość wszystkich kolumn,
- w poziomym przed przyciskami (◂), a przy wyrównaniu do prawej za nimi (▸),
  na całą wysokość wszystkich rzędów.
- przy wyrównaniu do środka stoi z boku przycisków, na ich całą długość:
  w pionowym z lewej albo prawej (po stronie wyrównania), w poziomym nad
  przyciskami albo pod nimi (pod, gdy panel jest wyrównany do dołu).

Chowa przyciski i zostawia sam przełącznik, który pokazuje je z powrotem.
Schowanie zamyka otwarte okienko kategorii. Przyciski zostają schowane po
przeładowaniu i po zmianie układu. Tryb edycji zawsze je pokazuje.

Przełącznik wyłączysz w oknie Przyciski+, w sekcji „Pokaż/ukryj przyciski”
(domyślnie włączony, wspólny dla wszystkich układów).
Wyłączenie pokazuje schowane przyciski.

## Dodawanie i zmiana przycisków

Najprościej w **trybie edycji**: Menu → Wtyczki → „Tryb edycji przycisków”
(albo przycisk „Tryb edycji” w oknie Przyciski+). Wtedy:

- nad panelem pojawia się pasek z przyciskami „Przesuń” (przeciągnij,
  żeby przenieść panel), „+ Przycisk”, „Anuluj” i „Gotowe”,
- ✎ w rogu przycisku otwiera jego ustawienia: nazwę, komendę, kolor albo
  kategorię, którą ma otwierać,
- przyciski i całe sekcje przeciągasz myszą w nowe miejsce, także między
  panelem a okienkiem kategorii,
- uchwyt z boku panelu zmienia jego szerokość,
- kliknięcie przycisku nie wysyła komendy.

„Gotowe” zapisuje zmiany, „Anuluj” cofa wszystko od wejścia w tryb edycji.

Bez trybu edycji kliknij przycisk **prawym** przyciskiem myszy: menu pozwala
edytować, dodać obok, przenieść albo usunąć przycisk.

Wszystko to możesz też zrobić w oknie Przyciski+, gdzie są listy przycisków
i kategorii.

## Kolory

Kolor przycisku wybierasz z kolorów motywu, ze stałej palety albo dowolny.
Kolor z motywu zmienia się razem z motywem. Napis na przycisku sam robi się
jasny albo ciemny, żeby był czytelny; możesz to ustawić ręcznie.

## Okienka kategorii

Okienko otwiera się przy przyciskach panelu (nie przy całej ramce, która
w układzie poziomym może być dużo szersza). W panelu poziomym otwiera się
pod przyciskami, a nad nimi, gdy panel jest wyrównany do dołu. W panelu
pionowym stronę wybierasz w ustawieniach; gdy z obu boków nie ma miejsca,
okienko otwiera się pod panelem albo nad nim.
Naraz otwarte jest jedno okienko. Zamyka je × albo ponowne kliknięcie
przycisku kategorii; kliknięcie przycisku w okienku go nie zamyka.

## Eksport i import

Przyciski są zapisane tylko w tej przeglądarce. Żeby przenieść je na inny
komputer albo dać komuś:

- **Eksportuj plik** zapisuje wybrany układ do pliku, **Importuj plik**
  wczytuje go z powrotem (jako nowy układ albo w miejsce obecnego).
- **Kopiuj do schowka** daje ten sam tekst do wklejenia, np. na czacie.

## Kopia ustawień

Sekcja „Kopia ustawień” na dole okna zapisuje wszystko naraz: wszystkie
Twoje układy, wybrany układ i ustawienia przełącznika pokaż/ukryj.

- **Eksportuj do pliku** zapisuje plik
  `przyciski-plus-ustawienia-RRRR-MM-DD_GG-MM-SS.json`.
- **Importuj z pliku** wczytuje taki plik. Zastępuje wszystkie Twoje
  układy, więc najpierw pyta. Wczytuje też dawne pliki „wszystkie układy”:
  te dopisuje jako nowe układy.

Zrób kopię co jakiś czas: usunięcia przycisku nie da się cofnąć poza
„Anuluj” w trybie edycji.

## Powiadomienia i okienka innych pluginów

Panel i okienka kategorii leżą tuż nad tekstem gry. Okna klienta i okienka
innych pluginów są nad nimi.

Powiadomienia klienta (w rogu okna gry, także te wysyłane przez pluginy)
leżą w warstwie tekstu gry, więc panel zawsze byłby nad nimi. Dlatego
przycisk albo okienko, na które wchodzi powiadomienie, robi się prawie
przezroczyste i przepuszcza kliknięcia do powiadomienia. Po zamknięciu
powiadomienia wraca do normy. Opiera się to na elementach klienta
`#notification-center` i `.toast-stack`; jeśli autor klienta je zmieni,
trzeba będzie poprawić plugin.
