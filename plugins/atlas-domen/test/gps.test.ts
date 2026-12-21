import { describe, expect, it } from "vitest";
import { calibrate, CONTROL_STEPS, locate, sanitizeAssigns, sanitizeUserAnchors, type GpsArea, type GpsRoom } from "../src/gps";

const room = (id: number, area: number, x = 0, y = 0, exits: Record<string, number> = {}, iid: string | null = `i${id}`): GpsRoom => ({
  id,
  area,
  x,
  y,
  z: 0,
  iid,
  exits,
});
/** Trakt: lokacje from..to w obszarze area, połączone wschód–zachód. */
const road = (area: number, from: number, to: number, links: Record<number, Record<string, number>> = {}) =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    const id = from + i;
    const exits: Record<string, number> = { ...(links[id] ?? {}) };
    if (id > from) exits.west = id - 1;
    if (id < to) exits.east = id + 1;
    return room(id, area, i * 2, 0, exits);
  });

// Świat jak w Tilei: obszar „Urbimo” (miasto), „Polnocna Tilea” (trakt z
// przystankami Urbimo na zachodzie i Varieno na wschodzie), „Varieno” (łąki)
// i „Mahakam” (bez miasta), „Statki” (bez połączeń).
const areas = (): GpsArea[] => [
  { id: 1, name: "Urbimo", rooms: road(1, 100, 104, { 104: { east: 200 } }) },
  { id: 2, name: "Polnocna Tilea", rooms: road(2, 200, 230, { 200: { west: 104 }, 216: { north: 600 }, 230: { east: 300 } }) },
  { id: 3, name: "Varieno", rooms: road(3, 300, 305, { 300: { west: 230 } }) },
  { id: 4, name: "Mahakam", rooms: road(4, 400, 420, { 420: { east: 603 } }) },
  { id: 5, name: "Statki", rooms: [room(500, 5)] },
  // Miasto bez przystanku w Tilei, ale z wyjściem do niej (jak Scorcio, Ebino).
  { id: 6, name: "Scorcio", rooms: road(6, 600, 603, { 600: { south: 216 }, 603: { east: 420 } }) },
];
const places = [
  { id: "urbimo", name: "Urbimo", map: "stary" as const, x: 146, y: 1016 },
  { id: "varieno", name: "Varieno", map: "stary" as const, x: 235, y: 1033 },
  { id: "toscania", name: "Toscania", map: "stary" as const, x: 180, y: 1080 },
  { id: "scorcio", name: "Scorcio", map: "stary" as const, x: 213, y: 933 },
];
// Przystanki: Urbimo w swoim obszarze (102) i rozdroże pod jego nazwą w Tilei (202),
// Varieno na trakcie w Tilei (228), Toscania (bez własnego obszaru) w Tilei (210).
const stops = [
  { label: "Urbimo", room: 102, iid: "i102", area: "Urbimo" },
  { label: "Urbimo", room: 202, iid: "i202", area: "Polnocna Tilea" },
  { label: "Varieno", room: 228, iid: "i228", area: "Polnocna Tilea" },
  { label: "Toscania", room: 210, iid: "i210", area: "Polnocna Tilea" },
];
const cal0 = (extra: Partial<Parameters<typeof calibrate>[0]> = {}) => calibrate({ areas: areas(), places, stops, user: [], assigns: {}, ...extra });
const at = (cal: ReturnType<typeof calibrate>, id: number) => locate(cal, cal.rooms.get(id)!);

describe("GPS: obszary", () => {
  it("domyślnie: obszar nazwany jak miasto → to miasto, obszar z przystankami → te miasta, reszta bez położenia", () => {
    const cal = cal0();
    expect(cal.assign.get(1)).toEqual({ a: { kind: "places", places: ["urbimo"] }, auto: true });
    expect(cal.assign.get(3)).toEqual({ a: { kind: "places", places: ["varieno"] }, auto: true });
    expect(cal.assign.get(2)!.a).toEqual({ kind: "places", places: ["urbimo", "varieno", "toscania", "scorcio"] });
    // Mahakam graniczy ze Scorcio, ale nie ma przystanków: bez położenia.
    expect(cal.assign.get(4)!.a).toEqual({ kind: "none" });
    expect(at(cal, 103)).toMatchObject({ map: "stary", x: 146, y: 1016, quality: "place", target: "Urbimo", area: "Urbimo" });
    expect(at(cal, 304)).toMatchObject({ x: 235, y: 1033, quality: "place", target: "Varieno" });
    expect(at(cal, 410)).toBeNull();
    expect(at(cal, 500)).toBeNull();
  });

  it("kilka miast: kroki do obszaru miasta (gdy ma własny), w innym razie do przystanku", () => {
    const cal = cal0();
    // Rozdroże, które linia dyliżansu nazywa „Urbimo”: 3 kroki do obszaru Urbimo, nie 0.
    expect(at(cal, 202)).toMatchObject({ target: "Urbimo", quality: "nearest", steps: 3 });
    expect(at(cal, 210)).toMatchObject({ target: "Toscania", steps: 0, x: 180, y: 1080 });
    // Przystanek Varieno leży na trakcie; liczy się wejście do obszaru Varieno (300).
    expect(at(cal, 228)).toMatchObject({ target: "Varieno", steps: 3, x: 235, y: 1033 });
    // Krok od obszaru sąsiedniego miasta: to miasto, choć nie ma przystanku w Tilei.
    expect(at(cal, 216)).toMatchObject({ target: "Scorcio", steps: 1 });
    expect(at(cal, 212)).toMatchObject({ target: "Toscania", steps: 2 });
    expect(at(cal, 226)).toMatchObject({ target: "Varieno", steps: 5 });
  });

  it("w obszarze miasta liczą się jego przystanki: inne miasto z przystankiem i punkt kontrolny też wygrywają", () => {
    const alimento = { id: "alimento", name: "Alimento", map: "stary" as const, x: 445, y: 837 };
    const cal = calibrate({
      areas: areas(),
      places: [...places, alimento],
      stops: [...stops, { label: "Alimento", room: 100, iid: "i100", area: "Urbimo" }],
      user: [],
      assigns: {},
    });
    // Domyślnie obszar Urbimo: Urbimo i Alimento (ma tu przystanek).
    expect(cal.assign.get(1)!.a).toEqual({ kind: "places", places: ["urbimo", "alimento"] });
    expect(at(cal, 100)).toMatchObject({ target: "Alimento", steps: 0 });
    expect(at(cal, 103)).toMatchObject({ target: "Urbimo", steps: 1 });
    // Punkt kontrolny w obszarze Urbimo wygrywa, gdy jest bliżej niż przystanek Urbimo.
    const ctrl = cal0({ user: [{ area: "Urbimo", iid: "i104", room: 104, gx: 8, gy: 0, map: "stary", x: 150, y: 1020 }] });
    expect(at(ctrl, 104)).toMatchObject({ quality: "control", steps: 0 });
    expect(at(ctrl, 101)).toMatchObject({ target: "Urbimo", steps: 1 });
    // Z drogi obok liczy się wejście do obszaru Urbimo, nie przystanek w środku.
    expect(at(ctrl, 201)).toMatchObject({ target: "Urbimo", steps: 2 });
  });

  it("punkt kontrolny z nazwą: miasto atlasu (kropka w jego punkcie) albo własna nazwa", () => {
    const base = { area: "Urbimo", iid: "i104", room: 104, gx: 8, gy: 0, map: "stary" as const, x: 150, y: 1020 };
    const city = cal0({ user: [{ ...base, place: "varieno", label: "stara" }] });
    expect(at(city, 104)).toMatchObject({ quality: "control", target: "Varieno", x: 235, y: 1033 });
    const own = cal0({ user: [{ ...base, label: "Zamek Drachenfels" }] });
    expect(at(own, 104)).toMatchObject({ target: "Zamek Drachenfels", x: 150, y: 1020 });
    // Miasta już nie ma: punkt wraca do własnej nazwy i położenia.
    const gone = cal0({ user: [{ ...base, place: "atlantyda" }] });
    expect(at(gone, 104)).toMatchObject({ target: "Twój punkt", x: 150 });
  });

  it("przypisanie gracza wygrywa z domyślnym: punkt, inne miasta, brak", () => {
    const point = cal0({ assigns: { Mahakam: { kind: "point", map: "ishtar", x: 1500, y: 300 } } });
    expect(at(point, 410)).toMatchObject({ map: "ishtar", x: 1500, y: 300, quality: "point", target: "okolice" });
    expect(point.assign.get(4)!.auto).toBe(false);
    const one = cal0({ assigns: { "Polnocna Tilea": { kind: "places", places: ["varieno"] } } });
    expect(at(one, 203)).toMatchObject({ target: "Varieno", quality: "place" });
    const none = cal0({ assigns: { Urbimo: { kind: "none" } } });
    expect(at(none, 103)).toBeNull();
    // Przypisanie do miast, których już nie ma: wraca domyślne.
    const gone = cal0({ assigns: { Urbimo: { kind: "places", places: ["atlantyda"] } } });
    expect(gone.assign.get(1)).toMatchObject({ auto: true });
  });

  it("punkt kontrolny: w obszarze z miastami jako jeszcze jeden cel, w innych do CONTROL_STEPS kroków", () => {
    const user = [
      { area: "Polnocna Tilea", iid: "i225", room: 225, gx: 50, gy: 0, map: "stary" as const, x: 190, y: 1040 },
      { area: "Mahakam", iid: "i400", room: 400, gx: 0, gy: 0, map: "ishtar" as const, x: 1400, y: 280 },
    ];
    const cal = cal0({ user, assigns: { Mahakam: { kind: "point", map: "ishtar", x: 1500, y: 300 } } });
    expect(at(cal, 225)).toMatchObject({ quality: "control", x: 190, y: 1040, steps: 0 });
    expect(at(cal, 223)).toMatchObject({ quality: "control", steps: 2 });
    expect(at(cal, 204)).toMatchObject({ target: "Urbimo" });
    expect(at(cal, 400 + CONTROL_STEPS)).toMatchObject({ quality: "control", x: 1400 });
    expect(at(cal, 400 + CONTROL_STEPS + 1)).toMatchObject({ quality: "point", x: 1500 });
  });

  it("przystanki i punkty po internal_id, choć numer lokacji się zmienił; zgubione policzone", () => {
    const a = areas();
    a[1].rooms[28] = { ...a[1].rooms[28], id: 9228 }; // przerobiona mapa: nowy numer, ten sam internal_id
    a[1].rooms[27].exits.east = 9228;
    a[1].rooms[29].exits.west = 9228;
    const cal = calibrate({ areas: a, places, stops, user: [{ area: "Atlantyda", iid: null, room: 1, gx: 0, gy: 0, map: "ishtar", x: 1, y: 1 }], assigns: {} });
    expect(cal.lostStops).toBe(0);
    expect(cal.lostUser).toBe(1);
    expect(cal.targets.get("varieno")).toEqual([9228]);
    expect(locate(cal, { id: 9228, area: 2 })).toMatchObject({ target: "Varieno", steps: 3 });
  });

  it("przypisania z pamięci: tylko poprawne", () => {
    expect(
      sanitizeAssigns({
        A: { kind: "places", places: ["x", "x", 3, "y"] },
        B: { kind: "point", map: "stary", x: 5000, y: 10 },
        C: { kind: "none" },
        D: { kind: "places", places: [] },
        E: { kind: "point", map: "ksiezyc", x: 1, y: 1 },
        F: "zle",
      }),
    ).toEqual({ A: { kind: "places", places: ["x", "y"] }, B: { kind: "point", map: "stary", x: 1920, y: 10 }, C: { kind: "none" } });
    expect(sanitizeAssigns([1, 2])).toEqual({});
  });

  it("punkty kontrolne z pamięci: tylko poprawne", () => {
    const ok = { area: "Nuln", iid: "i1", room: 5, gx: 1, gy: 2, map: "stary", x: 3000, y: 10 };
    expect(sanitizeUserAnchors([ok, { ...ok, map: "ksiezyc" }, { ...ok, gx: "1" }, null], ["ishtar", "stary"])).toEqual([{ ...ok, x: 1920 }]);
    expect(sanitizeUserAnchors([{ ...ok, place: "nuln", label: "  Zamek  " }, { ...ok, place: 5, label: "" }], ["stary"])).toEqual([
      { ...ok, x: 1920, place: "nuln", label: "Zamek" },
      { ...ok, x: 1920 },
    ]);
  });
});
