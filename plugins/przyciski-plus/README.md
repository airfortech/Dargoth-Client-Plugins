# Przyciski+

Panel własnych przycisków, taki jak w Mudlecie. Przycisk może:

- wysłać komendę albo alias (to, co wpisałbyś w linii komend, także aliasy z okna Skrypty),
- otworzyć okienko kategorii z przyciskami podzielonymi na sekcje.

Dane zapisują się w tej przeglądarce (telefon i drugi komputer mają osobne).
Plugin sam niczego nie wysyła: komenda idzie tylko po kliknięciu przycisku.

## Jak używać

1. Menu → Wtyczki → **Przyciski+** otwiera okno ustawień.
   Na górze jest **Układ**: zestaw przycisków, okienek i położenia panelu.
   - Wbudowane: „Aliasy klienta” (aliasy wbudowane w klienta, bez pluginów i własnych
     aliasów; panel pionowo w prawym górnym rogu okna gry) i „Pusty”. Są tylko do
     odczytu: pierwsza zmiana (w oknie, w trybie edycji albo z menu pod prawym klikiem)
     tworzy kopię „… (kopia)”, przełącza na nią i zmiana trafia do kopii. Aktualizacja
     pluginu może zmienić wbudowane układy; kopie zostają takie, jak je zostawiłeś.
   - Własne: „Duplikuj” kopiuje wybrany układ, „Nowy pusty” zaczyna od zera, nazwę
     zmieniasz w polu „Nazwa układu”, „Usuń układ” pyta o potwierdzenie.
   - Przyciski sprzed układów (wersje do 0.8) są własnym układem „Mój układ”.
2. **Położenie panelu** (jak w Atlasie domen): względem okna gry (domyślnie, panel idzie
   za oknem z tekstem gry) albo przeglądarki, wyrównanie siatką 3×3 (rogi, boki, środek),
   odsunięcia w px lub %, schemat pokazuje, gdzie panel leży. Dalej: układ poziomy
   lub pionowy, odstęp i szerokość (poziomo) albo wysokość (pionowo) ramki panelu
   w px lub % okna odniesienia. Przyciski zawijają się w ramce do kolejnych rzędów
   (poziomo) albo kolumn (pionowo). Domyślny kolor przycisków też ustawiasz tutaj.
   Panel zawsze mieści się w oknie gry (albo przeglądarki): ramka jest najwyżej tak
   duża, jak miejsce do przeciwnej krawędzi, odsunięcia nie wypychają go poza okno,
   a w układzie pionowym ramka sama rośnie w dół, gdy kolumny nie mieszczą się w szerokości.
3. **Przyciski główne**: nazwa, rodzaj (komenda/alias albo kategoria), kolor, kolejność ↑↓.
4. **Kategorie**: tytuł okienka, sekcje i przyciski w sekcjach (każdy z kolorem).
   Kolor wybierasz z kolorów motywu (pokazują się te, które aktualny motyw ma, np.
   paleta Kuźni), ze stałej palety albo próbnikiem. Kolor z motywu zmienia się
   razem z motywem. Obramowanie jest jak na przyciskach motywu. Tekst jest jasny (kolor
   tekstu motywu) albo ciemny (przyciemniony kolor przycisku, np. ciemny brąz na beżu).
   Automat wybiera ciemny tylko wtedy, gdy jest wyraźnie czytelniejszy (jasne kolory),
   a w wyborze koloru możesz ustawić „Tekst: Auto / Jasny / Ciemny” dla każdego przycisku.
5. **Tryb edycji** (Menu → Wtyczki → „Tryb edycji przycisków” albo przełącznik w oknie
   Przyciski+): wszystko zmieniasz bezpośrednio na panelu i w okienkach.
   - Nad ramką (albo pod nią, gdy nad nią brak miejsca) jest pasek: „✥ Przesuń”
     (przeciągnij, żeby przesunąć panel), „+ Przycisk”, „Anuluj” i „Gotowe”.
     „Gotowe” kończy edycję i zostawia zmiany. „Anuluj” cofa wszystkie zmiany od wejścia
     w tryb edycji (także te z okna Przyciski+, kopię wbudowanego układu i zmianę układu)
     i kończy edycję. To samo daje „Anuluj zmiany” w menu pod prawym klikiem.
     Pasek zawsze mieści się w oknie przeglądarki: leży nad ramką albo pod nią (tam,
     gdzie jest miejsce), przy krawędzi przesuwa się w bok, a gdy nad i pod ramką nie ma
     miejsca, wchodzi do jej środka, u góry. W bardzo wąskim oknie zawija się do drugiego rzędu.
     Z boku ramki uchwyt zmienia jej szerokość (albo wysokość przy układzie pionowym).
     Pasek i uchwyt leżą poza ramką, więc nie przestawiają przycisków.
   - Znaczek ✎ w rogu przycisku otwiera formularz przy przycisku: nazwa, rodzaj
     (komenda/alias albo kategoria, także „+ nowa kategoria”), komenda, kolor i „Usuń
     przycisk”. Zmiany działają od razu; formularz zamyka ✕, Esc albo „Gotowe”.
   - Przycisk kategorii otwiera okienko także w trybie edycji. Tam tytuł okienka i tytuły
     sekcji zmieniasz w polach, „+” dodaje przycisk w sekcji, „✕” usuwa sekcję,
     „+ Sekcja” dodaje nową. Przyciski mają ten sam znaczek ✎.
   - Przyciski przeciągasz myszą: na panelu i w okienkach, także między sekcjami.
     Zanim upuścisz, świecący znacznik pokazuje miejsce, a pozostałe przyciski płynnie się
     rozsuwają. Tam, gdzie przycisku nie da się upuścić, znacznika nie ma i przycisk
     wraca na swoje miejsce.
   - Całą sekcję przenosisz za uchwyt „⠿” przed jej nazwą, tak samo ze znacznikiem.
     Sekcję upuszczoną na przycisk innej kategorii w panelu (podświetla się) przenosisz
     do tamtego okienka. W oknie Przyciski+ są do tego też ↑ ↓.
   - Przycisk z komendą przeciągniesz też z panelu do otwartego okienka kategorii
     i z okienka na panel. Przyciski otwierające kategorie zostają w panelu.
   - W trybie edycji kliknięcie przycisku komendy niczego nie wysyła. Usuwanie działa
     od razu, bez pytania; kopią zapasową jest eksport.
6. **Menu pod prawym kliknięciem** na przycisku (panelu albo okienka kategorii), także
   bez trybu edycji: „Edytuj przycisk” (ten sam formularz co ✎), „Dodaj przycisk obok”
   (w okienku: w tej samej sekcji), „Przenieś ›”, „Usuń przycisk”, „Włącz/Wyłącz tryb
   edycji” i „Ustawienia Przyciski+”. „Przenieś” po najechaniu rozwija listę miejsc:
   panel albo inne okienka (przycisk trafia na koniec). Między sekcjami tego samego
   okienka przenosisz przeciąganiem w trybie edycji.
   Prawy klik na sekcji okienka (poza polami tekstowymi): „Dodaj przycisk w sekcji”,
   „Przenieś ›” (do innego okienka), „Usuń sekcję”. Menu zamyka wybór, klik poza nim albo Esc.
7. **Eksport i import** dotyczą wybranego układu. „Eksportuj plik” zapisuje
   `przyciski-plus-<nazwa-układu>.json` (z nazwą układu w środku), „Importuj plik”
   wczytuje plik z dysku, „Kopiuj do schowka” kopiuje JSON od razu (bez okienka z tekstem).
   JSON możesz też wkleić w pole i kliknąć „Wczytaj”. Import pyta: „Zastąp” (do
   bieżącego własnego układu), „Jako nowy układ” (nazwa z pliku) albo „Anuluj”. Przy
   wbudowanym układzie jest tylko „Jako nowy układ”, a pusty własny układ wczytuje plik
   od razu. Zły plik niczego nie zmienia. „Dołącz układ panelu do eksportu” decyduje,
   czy w pliku jest też położenie i wygląd panelu.
   Dodatkowo „Wszystkie własne układy”: „Eksportuj wszystkie” zapisuje każdy własny układ
   (z nazwą, położeniem i przyciskami) w jednym pliku `przyciski-plus-wszystkie-uklady.json`,
   „Importuj wszystkie” wczytuje taki plik i po potwierdzeniu dopisuje układy jako nowe
   (istniejące zostają, powtarzająca się nazwa dostaje numer). Wbudowanych układów plik
   nie zawiera. Taki plik rozpoznaje też zwykły import i wklejony JSON.

Okienko kategorii otwiera się zawsze w tym samym miejscu przy panelu, po stronie
wybranej w ustawieniach (pod, nad, z prawej albo z lewej). Pod/nad panelem przylega
do jego lewej krawędzi (do prawej, gdy panel jest wyrównany do prawej), z boku do
górnej (do dolnej, gdy panel jest na dole). Okienko nie nachodzi na panel: zwęża się
(albo skraca) do miejsca po wybranej stronie, przyciski się zawijają, a nadmiar się
przewija. Tylko gdy po wybranej stronie nie zmieści się nawet wąskie okienko (120 px
szerokości, 80 px wysokości), otwiera się po przeciwnej stronie panelu. Otwarte jest jedno okienko naraz: otwarcie kategorii
zamyka poprzednią. Klik przycisku w okienku ani klik poza nim go nie zamyka; zamyka
je ✕ albo ponowny klik przycisku kategorii. Po przeładowaniu strony jest zamknięte.
Przycisk kategorii bez wybranej (albo usuniętej) kategorii jest nieaktywny.

## Uwagi techniczne

- Okna klienta w niektórych motywach (Kuźnia) mają ciemną krawędź i widoczną ramkę kilka
  pikseli w głąb. Plugin odczytuje jej grubość z motywu (`::after` okna klienta): odsunięcie
  panelu „względem okna gry” liczy się od tej widocznej ramki, a okienko kategorii stoi tak,
  żeby jego widoczna ramka była równo z przyciskami. W motywach bez takiej ramki nic się nie zmienia.
- Okno gry plugin znajduje po id `main_text_output_msg_wrapper` (jak Atlas domen);
  gdy klient go nie pokazuje, panel liczy położenie od przeglądarki. Kod położenia
  jest wspólny z Atlasem: `my-plugins/shared/placement.ts`.
- Starsze ustawienia (róg + marginesy) są przeliczane na wyrównanie względem przeglądarki.
- Okienko kategorii używa klas okien klienta (`managed-panel`, `floating-panel`,
  `managed-panel__header`, `managed-panel__title`), więc ramkę, płytę, nagłówek
  i tytuł bierze z motywu, jak okno Atlasu. Tło treści jest takie jak panel boczny
  Atlasu (`--popup-section-bg`).
- Wygląd przycisków liczy się ze zmiennych motywu klienta (`--theme-*`, `--popup-*`),
  więc zmienia się razem z motywem. Klient ma globalne `button { opacity: .75 }`;
  plugin je nadpisuje, żeby przyciski były pełne. Jeśli autor klienta zmieni te
  zmienne albo reguły, wygląd trzeba będzie poprawić.
- Plik wymaga restartu `my-plugins/dev.mjs`, gdy dodajesz plugin po raz pierwszy.
- Gdy klient pokazuje okno logowania (klasa `auth-open` na `body`), panel i okienka są
  ukryte. To klasa klienta, którą autor może zmienić.
