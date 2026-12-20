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
    // Kotwica: środek obszaru (kratka 20) w punkcie Miasta; lokacja 1 leży 20 kratek na zachód.
    const start = t.state().fix!;
    expect(start).toMatchObject({ y: 600, area: "Miasto" });
    f.moveTo(1);
    f.emit("enterLocation");
    expect(changes).toBe(1);
    expect(t.state().fix!.x).toBe(start.x + 50); // 40 kratek * 1,25 px
    f.emit("mapMove");
    expect(changes).toBe(2);
    t.dispose();
    expect(f.count("enterLocation") + f.count("mapMove") + f.count("mapReady")).toBe(0);
  });

  it("y z klienta jest odwrócone (północ = mniejsze y): lokacja na północ wychodzi wyżej na atlasie", () => {
    const f = fakeApi();
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => {} });
    t.setPlaces([{ id: "miasto", name: "Miasto", map: "ishtar", x: 500, y: 600 }]);
    const start = t.state().fix!;
    const r = f.api.map.getRoom()!;
    r.y = -40; // 40 kratek na północ w układzie klienta
    expect(t.state().fix!.y).toBe(start.y - 50);
    t.dispose();
  });

  it("strzałki przesuwają kropkę dokładnie o podane piksele; kolejne kliknięcia zastępują kalibrację", () => {
    const f = fakeApi();
    const t = createGpsTracker(f.api, { transports: [], enabled: () => true, onChange: () => {} });
    t.setPlaces([{ id: "miasto", name: "Miasto", map: "ishtar", x: 500, y: 600 }]);
    const start = t.state().fix!;
    expect(t.nudge(0, -2)).toBe(true);
    expect(t.nudge(10, 0)).toBe(true);
    expect(t.state().fix).toMatchObject({ x: start.x + 10, y: start.y - 2, quality: "user" });
    expect(t.anchors()).toHaveLength(1);
    expect(t.anchors()[0]).toMatchObject({ index: 0, steps: 0 }); // stoimy w niej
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
    expect(t.state().fix).toMatchObject({ x: 710, y: 590, quality: "user" });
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
    t.reload();
    expect(t.anchors()).toHaveLength(1);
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
