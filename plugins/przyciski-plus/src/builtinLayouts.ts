import { DEFAULT_SETTINGS, sanitizeConfig, type Category, type Config, type MainButton } from "./model";

/*
 * Wbudowane układy: tylko do odczytu (pierwsza zmiana tworzy własną kopię), więc
 * aktualizacja pluginu może je zmieniać. Id przycisków są stałe, żeby kopia
 * zachowała te same id (otwarty formularz przycisku działa dalej po skopiowaniu).
 */

export interface LayoutDef {
  id: string;
  name: string;
  config: Config;
}

export const CLIENT_LAYOUT_ID = "wbudowany:aliasy-klienta";
export const EMPTY_LAYOUT_ID = "wbudowany:pusty";

type Btn = [label: string, command: string];
type Sec = [title: string, buttons: Btn[]];

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Kategoria z sekcjami; id z nazw (stałe między wersjami). */
function category(title: string, sections: Sec[]): Category {
  const cid = `ak-${slug(title)}`;
  return {
    id: cid,
    title,
    sections: sections.map(([st, buttons], si) => ({
      id: `${cid}-s${si + 1}`,
      title: st,
      buttons: buttons.map(([label, command]) => ({ id: `${cid}-${slug(label)}`, label, command, color: "", textTone: "" })),
    })),
  };
}

const opens = (cat: Category, color: string): MainButton => ({ id: `${cat.id}-btn`, label: cat.title, kind: "category", command: "", categoryId: cat.id, color, textTone: "" });
const runs = (label: string, command: string, color = ""): MainButton => ({ id: `ak-${slug(label)}`, label, kind: "command", command, categoryId: "", color, textTone: "" });

const walka = category("Walka", [
  ["Atak", [["Zabij cel", "/z"], ["Zaskocz", "/x"], ["Przełam", "/prze"], ["Wrogowie drużyny", "/z_all"], ["Następny z kolejki", "/nn"], ["Czyść kolejkę", "/cq"]]],
  ["Obrona", [["Zasłoń", "/zas"], ["Puszczaj zasłonę", "/puszczaj"]]],
  ["Rozkazy", [["Rozkaż atak", "/ra"], ["Rozkaż zasłonę", "/rz"], ["Tryb ataku", "/awr"]]],
  ["Inne", [["Okno walki", "/walkaw"], ["Wrogowie na bindach", "/nabindach"], ["Odporności", "/odpornosci"]]],
]);
const ruch = category("Ruch", [
  ["Prowadzenie", [["Dalej po trasie", "/go"], ["Stop", "/stop"], ["Wznów", "/dalej"], ["Szybciej", "/szybciej"], ["Wolniej", "/wolniej"]]],
  ["Mapa", [["Cofnij pozycję", "/cofnij"], ["Odśwież pozycję", "/zlok"], ["Nowe okno mapy", "/mapa"], ["Info o lokacji", "/info"], ["Notatka", "/note"], ["Róża wiatrów", "/roza"], ["Okno walkera", "/walkerw"]]],
  ["Pojazd", [["Tryb wozu", "/woz"], ["Okno wozów", "/wozw"]]],
]);
const ekwipunek = category("Ekwipunek", [
  ["Monety i paczki", [["Wyjmij monety", "/wem"], ["Włóż monety", "/wlm"], ["Wyjmij paczkę", "/wep"], ["Włóż paczkę", "/wlp"]]],
  ["Sprzęt", [["Dobądź", "/dob"], ["Opuść", "/op"], ["Oceń sprzęt", "/ocen"], ["Oceń ubrania", "/ubrania"], ["Napraw", "/napraw"], ["Napraw ubrania", "/napraw_ubrania"]]],
  ["Ciała", [["Wycinaj", "/wyc"], ["Wyrywaj", "/wyr"]]],
  ["Inne", [["Zapal lampę", "/zap"], ["Zgaś lampę", "/zg"], ["Depozyt", "/depozyt"], ["Okno depozytów", "/depozytyw"], ["Przejrzyj skrzynie", "/przejrzyj"], ["Wartość kamieni", "/ocenkamienie"]]],
]);
const ziola = category("Zioła", [
  ["Kolejki", [["Na zmęczenie", "/zapl zme"], ["Na kondycję", "/zapl kon"], ["Na manę", "/zapl man"], ["Okno kolejek", "/zapl"]]],
  ["Zapas", [["Okno ziół", "/ziola"], ["Policz zioła", "/ziola_buduj"], ["Policz woreczki", "/woreczki_buduj"], ["Spakuj luźne", "/ziola_spakuj"], ["Leczenie", "/leczenie"]]],
]);
const druzyna = category("Drużyna", [
  ["", [["Aktywność", "/ostatnio"], ["Kondycje wszystkich", "/hp wszystkich"], ["Kondycje wrogów", "/hp wroga"], ["Zaproś przedstawionych", "/zap 0"], ["Bilety dla drużyny", "/bilety"], ["Przedstawieni", "/przedstawieni"]]],
]);
const okna = category("Okna", [
  ["", [["Czat", "/chatw"], ["Poczta", "/poczta"], ["Napisz list", "/list"], ["Czas", "/czas"], ["Kalendarz słońca", "/slonce"], ["Złom", "/zlomw"], ["Wędka", "/wedka"], ["Zlecenia", "/zlecenia"], ["Dźwięk wł./wył.", "/sounds"]]],
]);
const postep = category("Postęp", [
  ["", [["Zabici", "/zabiciw"], ["Zabici (wszystkie)", "/zabici2w"], ["Postępy", "/postepyw"], ["Postępy (wszystkie)", "/postepy2w"], ["Cechy", "/cechyw"], ["Wiedza", "/wiedza"], ["Staż", "/staz"], ["Paczki", "/paczki"]]],
]);

const clientConfig: Config = sanitizeConfig({
  // Prawy górny róg okna gry, pionowo; okienka kategorii otwierają się z lewej strony panelu.
  settings: { ...DEFAULT_SETTINGS, mode: "game", anchor: 9, orientation: "vertical", popupSide: "left" },
  buttons: [
    opens(walka, "theme:blood"),
    opens(ruch, "theme:steel"),
    opens(ekwipunek, "theme:amber"),
    opens(ziola, "theme:moss"),
    opens(druzyna, "theme:mana"),
    opens(okna, "theme:slate"),
    opens(postep, "theme:gold"),
    runs("Loot", "/loot", "theme:rust"),
  ],
  categories: [walka, ruch, ekwipunek, ziola, druzyna, okna, postep],
});

export const BUILTIN_LAYOUTS: LayoutDef[] = [
  { id: CLIENT_LAYOUT_ID, name: "Aliasy klienta", config: clientConfig },
  { id: EMPTY_LAYOUT_ID, name: "Pusty", config: sanitizeConfig({}) },
];
