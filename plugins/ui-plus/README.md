# UI+

Opcjonalne poprawki interfejsu klienta. Domyślnie plugin **niczego nie
zmienia** (okno **UI+** w menu Wtyczki).

## Co robi (0.7.0)

### Separator przewijania

Pozioma linia, która pojawia się po przewinięciu w górę (pod nią widać na żywo
najnowszy tekst, nad nią przewinięty). Tryb ustawiasz **osobno** dla: głównego
okna gry, okna walki, okna czatu i pozostałych okien z separatorem (np. okien
innych pluginów).

- **Bez zmian.**
- **Można przesunąć linię na sam dół.** Klient nie pozwala zjechać linią poniżej
  ok. 60 px, więc kilka ostatnich linii zawsze jest zasłoniętych. W tym trybie
  przeciągnij linię na dolną krawędź okna: panel się chowa i cały tekst jest
  widać. Zostaje cienka kreska; przeciągnij ją w górę, a panel wraca. Stan
  zapamiętuje się osobno dla każdego okna. Przełączenie trybu okna przywraca
  panel.
- **Wyłączony.** Panel i linia znikają zupełnie, przewijanie działa jak w zwykłym
  oknie tekstu.

### Elementy stopki zawsze widoczne

Plakietki stopki (stan broni, timer walki, timer rozkazu, poczta...) same się
chowają, gdy nie mają danych. W oknie UI+ jest lista tych samych elementów, w
kolejności z ustawień stopki klienta, każdy z polem wyboru. Zaznaczony element
jest w stopce zawsze: bez danych pokazuje się przyciemniony, z nazwą i kreską
zamiast wartości, a gdy dane wrócą, zastępuje go prawdziwa plakietka. Dotyczy
tylko elementów włączonych w ustawieniach stopki klienta. „Przywróć domyślne”
odznacza wszystkie.

### Zawijaj toolbar (w każdym motywie)

Ustawienia, reset, blokada, pin, osobne okno i zamknij chowają się pod jednym
przyciskiem ⋯ w nagłówku okna. Klik rozwija pasek pod nagłówkiem; zwija się po
kliknięciu poza nim, po Escape i po użyciu przycisku. Tryby:

- **Bez zawijania** (domyślnie),
- **Tylko w wąskim oknie**: zawija nagłówki, które klient uznał za za wąskie i
  ułożył w dwóch rzędach (klasa `managed-panel__header--stacked`); w szerokim
  oknie przyciski są na swoim miejscu,
- **Zawsze**.

Osobno wybierasz wygląd zawiniętego toolbara, więc w sumie są trzy wersje:
pełny („Bez zawijania”), **tylko ⋯** (domyślnie) albo **⋯ i przycisk
zamknięcia** po prawej (wtedy × nie powtarza się w rozwiniętym pasku).

Działa w każdym motywie (kolory ze zmiennych klienta, osobna reguła tła dla
Kuźni). Plugin Forge+ ma tę samą opcję tylko dla Kuźni: gdy jest włączona
w obu, w Kuźni rządzi Forge+ (UI+ nie dokłada wtedy drugiego ⋯), w pozostałych
motywach UI+.

### Przyciski w nagłówkach dużych okien: zwijanie i przezroczystość

Okna Ustawienia, Wtyczki, Klawisze, Skrypty i Miejsca zakrywają całą stronę
przyciemnionym tłem, więc zmiany w ustawieniach widać dopiero po ich zamknięciu.
Z tą opcją w nagłówku okna (przed „×”) jest przycisk ⌃, który zwija okno do
paska z tytułem w prawym górnym rogu okna głównego (tekstu gry): tło znika, kliknięcia przechodzą do gry,
a przycisk ⌄ rozwija okno z powrotem. Kilka zwiniętych okien układa się jedno pod drugim, w kolejności zwijania, a pasek leży pod każdym pełnym oknem. Zamknięte okno otwiera się rozwinięte.
Escape zamyka okno także zwinięte, o ile fokus jest w nim.

Druga, osobna opcja dodaje obok przycisk przezroczystości (⌃ jest zawsze po jego
prawej): robi okno przezroczystym o zadanym kryciu (ustawienie „Krycie okna”,
20-95%, domyślnie 60%) i zdejmuje przyciemnienie tła strony, a kliknięcia poza
oknem przechodzą do gry. Stan pamiętany jest osobno dla każdego okna, także po
zamknięciu. Obie opcje działają niezależnie i razem.

## Uruchomienie lokalnie

```bash
cd ../.. && node dev.mjs
```

W kliencie: Wtyczki → Dodaj plugin →
Z adresu URL → `http://localhost:5177/ui-plus/plugin.js`.

## Uwagi techniczne

`PluginApi` nie daje dostępu do silnika przewijania, więc plugin dokłada
`<style>` do `document` (nie `window`) i tylko obserwuje przeciąganie linii;
samego przeciągania nie przejmuje. Reguły opierają się na elementach klienta:
w głównym oknie `#split-bottom`, `#split-handle`, `#main_text_output_msg_wrapper`,
w oknach pobocznych `.popup-split-bottom`, `.popup-split-handle` oraz kontenerach
`.combat-popup__messages` i `.chat-popup__messages`; po zmianie ich nazw w kliencie
trzeba je poprawić. Zwijanie okien opiera się na `.app-modal`, `.app-modal__dialog`, `.app-modal__header` i zdarzeniu `app-modal:hidden`. Zastępcze plakietki stopki to dodatkowe dziecko pustego
`.status-slot[data-footer-id]`, doprowadzane do stanu z ustawień co 0,5 s (klient
przebudowuje sloty); ich styl bazuje na klasach `chip`, `chip__lab`, `chip__val`.
Schowany panel jest tylko niewidoczny (`visibility`), jego
wysokość zostaje, bo klient zapisuje ją jako preferowaną. Okna wyniesione do osobnej karty przeglądarki mogą nie dostać stylu.
