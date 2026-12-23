# Dargoth Client Plugins

Pluginy do Dargoth Client, przeglądarkowego klienta Arkadii.

| Plugin | Co robi |
|---|---|
| [UI+](plugins/ui-plus/) | Drobne usprawnienia w oknach klienta: separator przewijania, ikony nagłówka pod ⋯, zwijanie, przezroczystość i zmiana rozmiaru dużych okien. |
| [Forge+](plugins/forge-plus/) | Poprawki motywu Forge. |
| [Przyciski+](plugins/przyciski-plus/) | Panel własnych przycisków na oknie gry. |
| [Atlas domen](plugins/atlas-domen/) | Mapy Ishtar i Starego Świata z połączeniami statków i dyliżansów. |

## Instalacja

W kliencie: Menu → Wtyczki → Dodaj plugin → Z katalogu, i wyszukaj plugin
po nazwie. Opis każdego pluginu jest w jego katalogu (`README.md`), a lista
zmian w `CHANGELOG.md`.

## Dla programistów

Każdy plugin buduje się osobno w swoim katalogu (Yarn 1.22):

```bash
cd plugins/ui-plus
yarn install
yarn typecheck
yarn test
yarn build
```

Wynik: `dist/plugin.js`. Uwagi techniczne są w `DEV.md` każdego pluginu.
Wspólny kod leży w `shared/`.

Serwer dev dla wszystkich pluginów naraz: `node dev.mjs` (domyślnie port
5177), plugin pod `http://localhost:5177/<nazwa>/plugin.js`.

Nowa wersja pluginu publikuje się sama do katalogu po wypchnięciu zmian,
gdy jej numer w `plugin.json` jest wyższy niż opublikowany
(`.github/workflows/publish.yml`).

## Licencja

MIT, zob. [LICENSE](LICENSE).
