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
górnym rogu okna gry z kategoriami Walka, Ruch, Ekwipunek, Zioła, Drużyna,
Okna, Postęp i przyciskiem Loot. Przyciski uruchamiają aliasy wbudowane
w klienta.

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
| Okienko kategorii otwiera się | pod panelem |
| Dołącz układ panelu do eksportu | włączone |

Przyciski, które nie mieszczą się w jednym rzędzie, przechodzą do
następnego. Panel nigdy nie wychodzi poza okno gry.

## Dodawanie i zmiana przycisków

Najprościej w **trybie edycji**: Menu → Wtyczki → „Tryb edycji przycisków”
(albo przełącznik w oknie Przyciski+). Wtedy:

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

Okienko otwiera się przy panelu, po stronie wybranej w ustawieniach.
Naraz otwarte jest jedno okienko. Zamyka je × albo ponowne kliknięcie
przycisku kategorii; kliknięcie przycisku w okienku go nie zamyka.

## Eksport i import

Przyciski są zapisane tylko w tej przeglądarce. Żeby przenieść je na inny
komputer albo dać komuś:

- **Eksportuj plik** zapisuje wybrany układ do pliku, **Importuj plik**
  wczytuje go z powrotem (jako nowy układ albo w miejsce obecnego).
- **Eksportuj wszystkie** zapisuje wszystkie Twoje układy w jednym pliku.
- **Kopiuj do schowka** daje ten sam tekst do wklejenia, np. na czacie.

Zrób eksport co jakiś czas: usunięcia przycisku nie da się cofnąć poza
„Anuluj” w trybie edycji.
