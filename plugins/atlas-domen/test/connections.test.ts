import { describe, expect, it } from "vitest";
import TRANSPORTS from "../src/data/transports.json";
import { PLACES } from "../src/data/placesData";
import { connectionsFrom, formatTime, routeEdges, sortDestinations, type Transport } from "../src/connections";
import { labelIndex, normLabel, resolver } from "../src/places";

const transports = TRANSPORTS as Transport[];
const idx = labelIndex(PLACES);
const resolve = resolver(idx);
const names = (ds: { placeId: string | null; label: string }[]) => ds.map((d) => d.placeId ?? d.label);

// Przystanki, które nie są miejscem na mapie (karczmy i postoje po drodze, promy lokalne).
const UNRESOLVED = new Set([
  "'Pod piegowata elfka'",
  "Karczma 'Czarny Kon'",
  "Podzamcze twierdzy Sigmarytow",
  "Przelecz",
  "Iseo dolny bieg",
  "Iseo gorny bieg",
  "Polnocny brzeg Pontaru",
  "Poludniowy brzeg Pontaru",
  // rozdroże w Północnej Tilei (lokacja 5439), samego miasta Miragliano w grze nie ma
  "Incrocio alla Miragliano",
  "Miragliano",
]);

describe("dane tras", () => {
  it("każdy przystanek jest miejscem albo znanym postojem po drodze", () => {
    const missing = new Set<string>();
    for (const t of transports) for (const s of t.stops) if (!resolve(s.label) && !UNRESOLVED.has(s.label)) missing.add(s.label);
    expect([...missing]).toEqual([]);
  });

  it("położenia Starego Świata od gracza: Scorcio jest, Miragliano nie ma", () => {
    const at = (id: string) => PLACES.find((p) => p.id === id);
    expect(at("scorcio")).toMatchObject({ map: "stary", x: 213, y: 933, kind: "known" });
    expect(at("heideck")).toMatchObject({ x: 745, y: 446, kind: "known" });
    expect(at("miragliano")).toBeUndefined();
  });

  it("id miejsc są unikalne", () => {
    const ids = PLACES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("położenia mieszczą się w grafice", () => {
    for (const p of PLACES) {
      if (p.kind === "unplaced") continue;
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1920);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1165);
    }
  });
});

describe("connectionsFrom", () => {
  it("Wyzima: dyliżans przez Anchor i Biały Most do Piany i Oxenfurtu", () => {
    const c = connectionsFrom("wyzima", transports, resolve);
    expect(names(c.carriage)).toEqual(["anchor", "bialy-most", "piana", "oxenfurt"]);
    const oxen = c.carriage.find((d) => d.placeId === "oxenfurt")!;
    expect(oxen.legs[0].transport).toBe("Wyzima - Oxenfurt");
    expect(oxen.legs[0].via).toEqual(["Anchor", "Bialy Most", "Piana"]);
    const anchor = c.carriage.find((d) => d.placeId === "anchor")!;
    expect(anchor.legs[0].seconds).toBe(19);
    expect(c.ship).toEqual([]);
  });

  it("Novigrad: statki do Urbimo (Stary Świat) i Bodrogu (Obawa)", () => {
    const c = connectionsFrom("novigrad", transports, resolve);
    const ships = names(c.ship);
    expect(ships).toContain("urbimo");
    expect(ships).toContain("bodrog");
    expect(ships).toContain("ard-skellig");
    expect(ships).toContain("blaviken");
    expect(ships).not.toContain("novigrad");
    expect(names(c.carriage)).toContain("oxenfurt");
  });

  it("nie łączy miasta z samym sobą (stocznia w Novigradzie to też Novigrad)", () => {
    const c = connectionsFrom("novigrad", transports, resolve);
    expect(names(c.ship)).toContain("nadrzecze");
    expect([...names(c.ship), ...names(c.carriage)]).not.toContain("novigrad");
  });

  it("przystanek bez miejsca zostaje jako nazwa z gry", () => {
    const c = connectionsFrom("salignac", transports, resolve);
    expect(names(c.carriage)).toContain("'Pod piegowata elfka'");
    expect(c.carriage.find((d) => d.label === "'Pod piegowata elfka'")!.placeId).toBeNull();
  });

  it("brak czasu na odcinku daje nieznany czas", () => {
    const c = connectionsFrom("maribor", transports, resolve);
    const brugge = c.carriage.find((d) => d.placeId === "brugge")!;
    expect(brugge.legs[0].seconds).toBeNull();
  });

  it("miasto bez połączeń", () => {
    const c = connectionsFrom("athel-loren", transports, resolve);
    expect(c).toEqual({ ship: [], carriage: [] });
  });
});

describe("odcinki tras", () => {
  const pairs = (place: string, kind: string, transport: string) =>
    routeEdges(place, transports, resolve)
      .filter((e) => e.kind === kind && e.transports.includes(transport))
      .map((e) => `${e.a}-${e.b}`);

  it("kurs tam i z powrotem: Novigrad > Blaviken > Daevon to łańcuch, nie dwa łuki z Novigradu", () => {
    expect(pairs("novigrad", "ship", "Novigrad - Blaviken - Daevon")).toEqual(["novigrad-blaviken", "blaviken-daevon"]);
  });

  it("z miasta pośredniego ten sam kurs daje te same odcinki", () => {
    expect(pairs("daevon", "ship", "Novigrad - Blaviken - Daevon").sort()).toEqual(["blaviken-novigrad", "daevon-blaviken"]);
  });

  it("trasa w kółko zamyka pętlę", () => {
    expect(pairs("novigrad", "ship", "Novigrad - Oxenfurt - Bialy Most")).toEqual([
      "novigrad-oxenfurt",
      "oxenfurt-bialy-most",
      "bialy-most-novigrad",
    ]);
  });

  it("dyliżans z Wyzimy jedzie od przystanku do przystanku", () => {
    expect(pairs("wyzima", "carriage", "Wyzima - Oxenfurt")).toEqual([
      "wyzima-anchor",
      "anchor-bialy-most",
      "bialy-most-piana",
      "piana-oxenfurt",
    ]);
  });

  it("postój spoza mapy łączy sąsiadów: Salignac - Kreutzhofen przez karczmę", () => {
    expect(pairs("salignac", "carriage", "Salignac - Nuln")).toEqual(["salignac-kreutzhofen", "kreutzhofen-nuln"]);
  });

  it("zajazd 'Pod Srebrnym Grotem' to przystanek Ubersreik: linia Bogenhafen–Ubersreik–Nuln, nazwa przystanku zostaje", () => {
    expect(pairs("bogenhafen", "carriage", "Jouinard - Nuln")).toEqual(["bogenhafen-ubersreik", "ubersreik-nuln", "bogenhafen-jouinard"]);
    const c = connectionsFrom("bogenhafen", transports, resolve);
    const uber = c.carriage.find((d) => d.placeId === "ubersreik")!;
    expect(uber.legs[0].stop).toBe("Zajazd 'Pod Srebrnym Grotem'");
    expect(c.carriage.find((d) => d.placeId === "nuln")!.legs[0].path).toEqual(["bogenhafen", "ubersreik", "nuln"]);
  });

  it("odcinek jest jeden, nawet gdy dwa kursy go dzielą", () => {
    const keys = routeEdges("novigrad", transports, resolve).map((e) => [e.kind, ...[e.a, e.b].sort()].join(":"));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("droga do celu idzie po przystankach", () => {
    const c = connectionsFrom("novigrad", transports, resolve);
    const daevon = c.ship.find((d) => d.placeId === "daevon")!;
    expect(daevon.legs[0].path).toEqual(["novigrad", "blaviken", "daevon"]);
  });
});

describe("formatTime", () => {
  it("formatuje sekundy", () => {
    expect(formatTime(95)).toBe("1:35");
    expect(formatTime(42)).toBe("0:42");
    expect(formatTime(null)).toBe("");
  });
});

describe("kolejność połączeń", () => {
  const c = connectionsFrom("nuln", transports, resolve);
  const nameOf = (d: { placeId: string | null; label: string }) => d.placeId ?? d.label;
  it("po czasie: najkrótszy przejazd na górze", () => {
    expect(sortDestinations(c.ship, "time", nameOf).map(nameOf)).toEqual(["kraina-zgromadzenia", "bogenhafen", "kreutzhofen", "blekitna-wstega"]);
  });
  it("alfabetycznie", () => {
    expect(sortDestinations(c.ship, "name", nameOf).map(nameOf)).toEqual(["blekitna-wstega", "bogenhafen", "kraina-zgromadzenia", "kreutzhofen"]);
  });
  it("po trasie: linia po linii, przystanki w kolejności kursu", () => {
    // Linia Blekitna Wstega - Kreutzhofen staje w Nuln dwa razy (w obie strony), więc
    // Kreutzhofen i Kraina Zgromadzenia są oba następnym przystankiem (remis: alfabetycznie),
    // Blekitna Wstega drugim; potem linia Nuln - Bogenhafen.
    expect(sortDestinations(c.ship, "route", nameOf).map(nameOf)).toEqual(["kraina-zgromadzenia", "kreutzhofen", "blekitna-wstega", "bogenhafen"]);
  });
});
