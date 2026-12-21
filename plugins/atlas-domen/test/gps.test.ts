import { describe, expect, it } from "vitest";
import { calibrate, DEFAULT_SCALE, locate, PIN_RADIUS, pinOffset, sanitizeUserAnchors, type GpsArea, type GpsRoom } from "../src/gps";

// Sztuczna mapa klienta: trzy obszary w osobnych układach kratek.
// "Miasto" (kotwica przystanku), "Gory" (bez kotwic, sąsiad Miasta przez wyjście na wschód)
// i "Wyspa" (bez połączeń z resztą).
const room = (id: number, area: number, x: number, y: number, exits: Record<string, number> = {}, iid: string | null = `i${id}`): GpsRoom => ({
  id,
  area,
  x,
  y,
  z: 0,
  iid,
  exits,
});
const areas = (): GpsArea[] => [
  { id: 1, name: "Miasto", rooms: [room(10, 1, 0, 0), room(11, 1, 40, 0, { east: 20 }), room(12, 1, 0, 40)] },
  { id: 2, name: "Gory", rooms: [room(20, 2, -100, 7, { west: 11 }), room(21, 2, -80, 7)] },
  { id: 3, name: "Wyspa", rooms: [room(30, 3, 5, 5)] },
];
const places = [{ id: "miasto", name: "Miasto", map: "ishtar" as const, x: 500, y: 600 }];
const stops = [{ label: "Miasto", room: 10, iid: "i10", area: "Miasto" }];

describe("GPS", () => {
  it("lokacja w obszarze z przystankiem: przesunięcie z kotwicy i skala domyślna", () => {
    const cal = calibrate({ areas: areas(), places, stops, user: [] });
    expect(locate(cal, { id: 10, area: 1, x: 0, y: 0 })).toMatchObject({ map: "ishtar", x: 500, y: 600, quality: "stop", area: "Miasto" });
    // 40 kratek na północ = w górę atlasu.
    const n = locate(cal, { id: 12, area: 1, x: 0, y: 40 })!;
    expect(n.y).toBe(Math.round(600 - 40 * DEFAULT_SCALE));
  });

  it("kilka przystanków w obszarze: każdy wypada dokładnie w swoim mieście (przystanki to pinezki)", () => {
    // Trzy przystanki, których położenia nie da się trafić jedną skalą na oś
    // (jak rozdroża Polnocnej Tilei): bez pinezek przeliczenie je uśrednia.
    const a: GpsArea[] = [
      { id: 1, name: "Kraina", rooms: [room(10, 1, 0, 0), room(11, 1, 40, 0), room(12, 1, 20, 40), room(13, 1, 20, 20)] },
    ];
    const pl = [
      { id: "a", name: "Aa", map: "stary" as const, x: 100, y: 500 },
      { id: "b", name: "Bb", map: "stary" as const, x: 170, y: 520 },
      { id: "c", name: "Cc", map: "stary" as const, x: 120, y: 430 },
    ];
    const st = [
      { label: "Aa", room: 10, iid: "i10", area: "Kraina" },
      { label: "Bb", room: 11, iid: "i11", area: "Kraina" },
      { label: "Cc", room: 12, iid: "i12", area: "Kraina" },
    ];
    const cal = calibrate({ areas: a, places: pl, stops: st, user: [] });
    expect(locate(cal, { id: 10, area: 1, x: 0, y: 0 })).toMatchObject({ x: 100, y: 500, quality: "stop" });
    expect(locate(cal, { id: 11, area: 1, x: 40, y: 0 })).toMatchObject({ x: 170, y: 520, quality: "stop" });
    expect(locate(cal, { id: 12, area: 1, x: 20, y: 40 })).toMatchObject({ x: 120, y: 430, quality: "stop" });
    // Kalibracja gracza w tej samej kratce co przystanek wygrywa.
    const user = [{ area: "Kraina", iid: "i10", room: 10, gx: 0, gy: 0, map: "stary" as const, x: 90, y: 510 }];
    const cal2 = calibrate({ areas: a, places: pl, stops: st, user });
    expect(locate(cal2, { id: 10, area: 1, x: 0, y: 0 })).toMatchObject({ x: 90, y: 510, quality: "user" });
  });

  it("miasto stawia się po przystanku dyliżansu, port liczy się tylko bez dyliżansu", () => {
    const a: GpsArea[] = [
      { id: 1, name: "Kraina", rooms: [room(10, 1, 0, 0), room(11, 1, 20, 0)] },
      { id: 2, name: "Brzeg", rooms: [room(20, 2, 0, 0)] },
    ];
    const pl = [
      { id: "m", name: "Miasto", map: "ishtar" as const, x: 500, y: 600 },
      { id: "p", name: "Przystan", map: "ishtar" as const, x: 300, y: 300 },
    ];
    const st = [
      { label: "Miasto", room: 11, iid: "i11", area: "Kraina", kind: "ship" as const },
      { label: "Miasto", room: 10, iid: "i10", area: "Kraina", kind: "carriage" as const },
      { label: "Przystan", room: 20, iid: "i20", area: "Brzeg", kind: "ship" as const },
    ];
    const cal = calibrate({ areas: a, places: pl, stops: st, user: [] });
    // dyliżans w mieście, port 20 kratek na wschód (nie przyciągnięty do miasta)
    expect(locate(cal, { id: 10, area: 1, x: 0, y: 0 })).toMatchObject({ x: 500, y: 600 });
    expect(locate(cal, { id: 11, area: 1, x: 20, y: 0 })!.x).toBe(500 + 20 * DEFAULT_SCALE);
    // miasto bez dyliżansu: port
    expect(locate(cal, { id: 20, area: 2, x: 0, y: 0 })).toMatchObject({ x: 300, y: 300, quality: "stop" });
  });

  it("obszar bez kotwic dostaje przybliżenie od sąsiada; odcięty nie ma przeliczenia", () => {
    const cal = calibrate({ areas: areas(), places, stops, user: [] });
    const f = locate(cal, { id: 20, area: 2, x: -100, y: 7 })!;
    // Wyjście z 11 (40,0) na wschód: 20 leży krok dalej na wschód od 11.
    expect(f.quality).toBe("near");
    expect(f.hops).toBe(1);
    expect(f.x).toBe(Math.round(500 + DEFAULT_SCALE * 40 + DEFAULT_SCALE * 2));
    expect(f.y).toBe(600);
    expect(locate(cal, { id: 30, area: 3, x: 5, y: 5 })).toBeNull();
  });

  it("przystanek po internal_id, choć numer lokacji się zmienił", () => {
    const a = areas();
    a[0].rooms[0] = room(999, 1, 0, 0, {}, "i10"); // przerobiona mapa: nowy numer, ten sam internal_id
    const cal = calibrate({ areas: a, places, stops, user: [] });
    expect(cal.lostStops).toBe(0);
    expect(locate(cal, { id: 999, area: 1, x: 0, y: 0 })).toMatchObject({ x: 500, y: 600 });
  });

  it("kalibracje gracza to pinezki: każda trafia dokładnie, choć jest ich kilka w obszarze", () => {
    const user = [
      { area: "Miasto", iid: "i10", room: 10, gx: 0, gy: 0, map: "ishtar" as const, x: 520, y: 610 },
      { area: "Miasto", iid: "i11", room: 11, gx: 40, gy: 0, map: "ishtar" as const, x: 600, y: 590 },
      { area: "Miasto", iid: "i12", room: 12, gx: 0, gy: 40, map: "ishtar" as const, x: 470, y: 500 },
    ];
    const cal = calibrate({ areas: areas(), places, stops, user });
    expect(locate(cal, { id: 10, area: 1, x: 0, y: 0 })).toMatchObject({ x: 520, y: 610, quality: "user" });
    expect(locate(cal, { id: 11, area: 1, x: 40, y: 0 })).toMatchObject({ x: 600, y: 590, quality: "user" });
    expect(locate(cal, { id: 12, area: 1, x: 0, y: 40 })).toMatchObject({ x: 470, y: 500, quality: "user" });
  });

  it("pinezka: poprawka słabnie z odległością, między dwiema płynne przejście", () => {
    const pins = [
      { gx: 0, gy: 0, dx: 20, dy: 0 },
      { gx: 40, gy: 0, dx: -20, dy: 0 },
    ];
    expect(pinOffset(pins, 0, 0).dx).toBe(20);
    expect(Math.abs(pinOffset(pins, 20, 0).dx)).toBeLessThan(1e-9); // w połowie: średnia
    const one = [{ gx: 0, gy: 0, dx: 20, dy: 0 }];
    expect(pinOffset(one, PIN_RADIUS, 0).dx).toBeCloseTo(10); // na skraju zasięgu połowa
    expect(pinOffset(one, PIN_RADIUS * 4, 0).dx).toBeLessThan(2);
    expect(pinOffset(one, PIN_RADIUS * 4, 0).near).toBe(false);
  });

  it("kotwica gracza bez lokacji na mapie: po nazwie obszaru i zapisanych kratkach", () => {
    const user = [{ area: "Wyspa", iid: "nie-ma", room: 4242, gx: 5, gy: 5, map: "stary" as const, x: 100, y: 200 }];
    const cal = calibrate({ areas: areas(), places, stops, user });
    expect(locate(cal, { id: 30, area: 3, x: 5, y: 5 })).toMatchObject({ map: "stary", x: 100, y: 200, quality: "user" });
    const gone = calibrate({ areas: areas(), places, stops, user: [{ ...user[0], area: "Atlantyda" }] });
    expect(gone.lostUser).toBe(1);
  });

  it("obszar nazwany jak miasto: kotwica w środku obszaru", () => {
    const cal = calibrate({ areas: areas(), places, stops: [], user: [] });
    // Mediana kratek Miasta: (0, 0).
    expect(locate(cal, { id: 10, area: 1, x: 0, y: 0 })).toMatchObject({ x: 500, y: 600, quality: "area" });
  });

  it("kotwice gracza z pamięci: tylko poprawne", () => {
    const ok = { area: "Nuln", iid: "i1", room: 5, gx: 1, gy: 2, map: "stary", x: 3000, y: 10 };
    expect(sanitizeUserAnchors([ok, { ...ok, map: "ksiezyc" }, { ...ok, gx: "1" }, null], ["ishtar", "stary"])).toEqual([{ ...ok, x: 1920 }]);
  });
});
