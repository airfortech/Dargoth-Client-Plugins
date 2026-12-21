import { describe, expect, it } from "vitest";
import type { PluginApi } from "@arkadia/plugin-types";
import { createGpsTracker } from "../src/gpsTracker";

/** Najmniejsze api: mapa z jednym obszarem i rejestr zdarzeń. */
function fakeApi() {
  const handlers = new Map<string, Set<() => void>>();
  const highlight = { on: false, set: new Set<number>() };
  const store = new Map<string, unknown>();
  let here = { id: 1, area: 1, x: 0, y: 0, z: 0, userData: { internal_id: "i1" }, exits: {} };
  const rooms = [here, { id: 2, area: 1, x: 40, y: 0, z: 0, userData: { internal_id: "i2" }, exits: {} }];
  const api = {
    storage: { global: { get: (k: string, d: unknown) => (store.has(k) ? store.get(k) : d), set: (k: string, v: unknown) => store.set(k, v) } },
    events: {
      on: (e: string, f: () => void) => (handlers.get(e) ?? handlers.set(e, new Set()).get(e)!).add(f),
      off: (e: string, f: () => void) => handlers.get(e)?.delete(f),
    },
    map: {
      getAreas: () => [{ areaId: 1, areaName: "Miasto", rooms }],
      getRoom: () => here,
      getRoomIdByInternalId: (iid: string) => rooms.find((r) => r.userData.internal_id === iid)?.id ?? null,
      getRoomDistances: (_from: number, to: number[]) => new Map(to.map((id) => [id, 20])),
      getRoomById: (id: number) => rooms.find((r) => r.id === id) ?? null,
      // Jak w kliencie: ustawienie lokacji zgłasza mapMove.
      setLocation: (id: number) => {
        here = rooms.find((r) => r.id === id)!;
        handlers.get("mapMove")?.forEach((f) => f());
      },
      leadTo: () => {},
      createHighlighter: () => {
        const set = new Set<number>();
        highlight.set = set;
        return {
          add: (ids: number[]) => ids.forEach((i) => set.add(i)),
          remove: () => {},
          clear: () => set.clear(),
          enable: () => (highlight.on = true),
          disable: () => (highlight.on = false),
          destroy: () => (highlight.on = false),
        };
      },
    },
  } as unknown as PluginApi;
  return {
    api,
    emit: (e: string) => handlers.get(e)?.forEach((f) => f()),
    count: (e: string) => handlers.get(e)?.size ?? 0,
    moveTo: (i: number) => (here = rooms[i]),
    highlight,
  };
}

describe("GPS: śledzenie", () => {
  it("zwykły krok (enterLocation) odświeża kropkę, nie tylko ustawienie pozycji (mapMove)", () => {
    const f = fakeApi();
    let changes = 0;
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => changes++ });
    t.setPlaces([{ id: "miasto", name: "Miasto", map: "ishtar", x: 500, y: 600 }]);
    expect(t.state().fix).toMatchObject({ room: 1, area: "Miasto" });
    f.moveTo(1);
    f.emit("enterLocation");
    expect(changes).toBe(1);
    expect(t.state().fix).toMatchObject({ room: 2 });
    f.emit("mapMove");
    expect(changes).toBe(2);
    t.dispose();
    expect(f.count("enterLocation") + f.count("mapMove") + f.count("mapReady")).toBe(0);
  });

  it("obszar nazwany jak miasto pokazuje miasto; przypisanie gracza zmienia to od razu i trafia do pamięci", () => {
    const f = fakeApi();
    let changes = 0;
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => changes++ });
    t.setPlaces([{ id: "miasto", name: "Miasto", map: "ishtar", x: 500, y: 600 }]);
    expect(t.state().fix).toMatchObject({ x: 500, y: 600, quality: "place", target: "Miasto", area: "Miasto" });
    expect(t.areas()).toEqual([{ name: "Miasto", assign: { kind: "places", places: ["miasto"] }, auto: true, rooms: 2, controls: 0, here: true }]);
    t.setArea("Miasto", { kind: "point", map: "stary", x: 10, y: 20 });
    expect(changes).toBe(1);
    expect(t.state().fix).toMatchObject({ map: "stary", x: 10, y: 20, quality: "point" });
    expect(f.api.storage.global.get("obszary", {})).toEqual({ Miasto: { kind: "point", map: "stary", x: 10, y: 20 } });
    expect(t.areas()[0].auto).toBe(false);
    t.setArea("Miasto", { kind: "none" });
    expect(t.state()).toEqual({ fix: null, area: "Miasto" });
    t.setArea("Miasto", null);
    expect(t.state().fix).toMatchObject({ quality: "place" });
    expect(t.areaOf(2)).toBe("Miasto");
    t.dispose();
  });

  it("nazwa punktu kontrolnego: miasto przenosi romb do miasta, przesunięcie zostawia nazwę miasta", () => {
    const f = fakeApi();
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => {} });
    t.setPlaces([
      { id: "miasto", name: "Miasto", map: "ishtar", x: 500, y: 600 },
      { id: "zamek", name: "Zamek", map: "ishtar", x: 520, y: 640 },
    ]);
    t.here("ishtar", 510, 610);
    t.nameAnchor(0, { place: "zamek" });
    expect(t.anchors()[0]).toMatchObject({ place: "zamek", title: "Zamek", x: 520, y: 640 });
    expect(t.state().fix).toMatchObject({ target: "Zamek", x: 520, y: 640, quality: "control" });
    t.moveAnchor(0, "ishtar", 521, 640);
    expect(t.anchors()[0]).toMatchObject({ label: "Zamek", title: "Zamek", x: 521 });
    expect(t.anchors()[0].place).toBeUndefined();
    t.nameAnchor(0, { label: "Zamek Drachenfels" });
    expect(t.state().fix).toMatchObject({ target: "Zamek Drachenfels", x: 521 });
    t.nameAnchor(0, null);
    expect(t.anchors()[0]).toMatchObject({ title: "Twój punkt" });
    expect((f.api.storage.global.get("kalibracja", []) as object[])[0]).not.toHaveProperty("label");
    t.dispose();
  });

  it("„Jestem tutaj” zapisuje punkt kontrolny, który pokazuje kropkę w swojej lokacji", () => {
    const f = fakeApi();
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => {} });
    t.setPlaces([{ id: "miasto", name: "Miasto", map: "ishtar", x: 500, y: 600 }]);
    expect(t.here("ishtar", 520, 610)).toBe(true);
    expect(t.state().fix).toMatchObject({ x: 520, y: 610, quality: "control" });
    expect(t.anchors()).toHaveLength(1);
    expect(t.anchors()[0]).toMatchObject({ index: 0, steps: 0 }); // stoimy w nim
    t.dispose();
  });

  it("kalibracje: przesuwanie, pokazanie na mapie klienta, powrót, podświetlenie", () => {
    const f = fakeApi();
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => {} });
    t.setPlaces([{ id: "miasto", name: "Miasto", map: "ishtar", x: 500, y: 600 }]);
    f.moveTo(1);
    t.here("ishtar", 700, 600); // kalibracja w lokacji 2
    f.moveTo(0);
    t.moveAnchor(0, "ishtar", 710, 590);
    expect(t.anchors()[0]).toMatchObject({ x: 710, y: 590, roomId: 2, found: true });
    // Pokaż: mapa klienta staje w lokacji 2, można wrócić do 1.
    expect(t.canGoHome()).toBe(false);
    expect(t.goTo(0)).toBe(true);
    expect(f.api.map.getRoom()!.id).toBe(2);
    expect(t.state().fix).toMatchObject({ x: 710, y: 590, quality: "control" });
    expect(t.canGoHome()).toBe(true);
    t.goHome();
    expect(f.api.map.getRoom()!.id).toBe(1);
    expect(t.canGoHome()).toBe(false);
    // Prawdziwy krok w grze kasuje powrót.
    t.goTo(0);
    f.emit("enterLocation");
    expect(t.canGoHome()).toBe(false);
    // Podświetlenie lokacji kalibracji na mapie klienta.
    t.highlight(true);
    expect(f.highlight.on).toBe(true);
    expect([...f.highlight.set]).toEqual([2]);
    t.highlight(false);
    expect(f.highlight.on).toBe(false);
    t.dispose();
  });

  it("po wczytaniu kopii kalibracje czytają się z pamięci od nowa", () => {
    const f = fakeApi();
    let changes = 0;
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => changes++ });
    expect(t.anchors()).toHaveLength(0);
    f.api.storage.global.set("kalibracja", [{ area: "Miasto", iid: "i2", room: 2, gx: 40, gy: 0, map: "ishtar", x: 700, y: 600 }]);
    f.api.storage.global.set("obszary", { Miasto: { kind: "none" } });
    t.reload();
    expect(t.anchors()).toHaveLength(1);
    expect(t.areas()[0]).toMatchObject({ assign: { kind: "none" }, auto: false });
    expect(changes).toBe(1);
    t.dispose();
  });

  it("wyłączony GPS nie podaje pozycji", () => {
    const f = fakeApi();
    const t = createGpsTracker(f.api, { transports: [], enabled: () => false, onChange: () => {} });
    expect(t.state()).toEqual({ fix: null, area: null });
    t.dispose();
  });
});
