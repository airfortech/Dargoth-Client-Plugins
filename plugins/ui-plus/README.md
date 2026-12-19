# UI+

Opcjonalne poprawki interfejsu klienta. Domyślnie plugin **niczego nie
zmienia** (okno **UI+** w menu Wtyczki).

## Co robi (0.2.0)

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
trzeba je poprawić. Schowany panel jest tylko niewidoczny (`visibility`), jego
wysokość zostaje, bo klient zapisuje ją jako preferowaną. Okna wyniesione do osobnej karty przeglądarki mogą nie dostać stylu.
