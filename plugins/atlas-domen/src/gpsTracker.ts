import type { PluginApi } from "@arkadia/plugin-types";
import STOP_ROOMS from "./data/stopRooms.json";
import {
  calibrate,
  controlTarget,
  locate,
  sanitizeAssigns,
  sanitizeUserAnchors,
  type AnchorPlace,
  type AreaAssign,
  type AreaAssigns,
  type Calibration,
  type GpsArea,
  type StopRoom,
  type UserAnchor,
} from "./gps";
import { MAP_H, MAP_IDS, MAP_W, type MapId } from "./places";
import type { Transport } from "./connections";
import type { AnchorInfo, AreaInfo, GpsHooks, GpsState } from "./view";

const KEY_ANCHORS = "kalibracja";
const KEY_ASSIGNS = "obszary";
/**
 * Nowa kalibracja tak blisko starej (w kratkach mapy klienta, ok. 2–3 kroki)
 * zastępuje ją; dalsze się sumują.
 */
const REPLACE_WITHIN = 5;

type StopRoomsData = Record<string, { iid: string; area: string }>;

export interface GpsTracker extends GpsHooks {
  /** Ustawia mapę klienta w lokacji (lokalnie), pamiętając, skąd wrócić. */
  visit(roomId: number): boolean;
  /** Czyta kalibracje z pamięci od nowa (po wczytaniu kopii). */
  reload(): void;
  /** Nazwa obszaru mapy klienta, w którym leży lokacja. */
  areaOf(roomId: number): string | null;
  dispose(): void;
}

/**
 * GPS na mapie klienta: czyta obszary i lokację postaci przez `api.map`,
 * liczy przeliczenia przy pierwszej potrzebie i po każdej zmianie danych.
 */
export function createGpsTracker(
  api: PluginApi,
  opts: { transports: Transport[]; enabled: () => boolean; onChange: () => void },
): GpsTracker {
  const store = api.storage.global;
  let anchors: UserAnchor[] = sanitizeUserAnchors(store.get(KEY_ANCHORS, []), MAP_IDS);
  let assigns: AreaAssigns = sanitizeAssigns(store.get(KEY_ASSIGNS, {}));
  let places: AnchorPlace[] = [];
  let cal: Calibration | null = null;
  let areaList: GpsArea[] = [];
  let dirty = true;

  /** Podświetlenie kalibracji na mapie klienta (tylko w zakładce GPS edycji). */
  let highlighter: ReturnType<PluginApi["map"]["createHighlighter"]> | null = null;
  let highlightOn = false;

  /** Numer lokacji kalibracji teraz (po internal_id, bo numer mógł się zmienić). */
  const roomOf = (a: UserAnchor) => (a.iid ? api.map.getRoomIdByInternalId(a.iid) : null) ?? a.room;
  const exists = (id: number) => {
    try {
      return !!api.map.getRoomById(id);
    } catch {
      return false;
    }
  };
  const refreshHighlight = () => {
    if (!highlightOn) {
      highlighter?.disable();
      return;
    }
    try {
      highlighter ??= api.map.createHighlighter({ color: "#3b82c4" });
      highlighter.clear();
      highlighter.add(anchors.map(roomOf).filter(exists));
      highlighter.enable();
    } catch {
      // Bez podświetlenia edycja i tak działa.
    }
  };

  const stopData = STOP_ROOMS as StopRoomsData;
  const stops: StopRoom[] = [];
  for (const t of opts.transports)
    for (const s of t.stops) {
      const d = stopData[String(s.room)];
      stops.push({ label: s.label, room: s.room, iid: d?.iid ?? null, area: d?.area ?? null, kind: t.kind });
    }

  // Klient przy wczytywaniu mapy odwraca znak y (północ = mniejsze y, jak na
  // ekranie). Przeliczenia GPS liczą w układzie pliku mapy (północ = większe y),
  // więc każde y z api.map odwracamy z powrotem.
  const readAreas = (): GpsArea[] =>
    api.map.getAreas().map((a) => ({
      id: Number(a.areaId),
      name: a.areaName,
      rooms: a.rooms.map((r) => ({
        id: r.id,
        area: Number(r.area),
        x: r.x,
        y: -r.y,
        z: r.z,
        iid: r.userData?.internal_id ?? null,
        exits: r.exits ?? {},
      })),
    }));

  const ensure = (): Calibration | null => {
    if (dirty) {
      const areas = readAreas();
      // Mapa klienta jeszcze się nie wczytała: spróbujemy przy następnym ruchu.
      if (!areas.length) return null;
      areaList = areas;
      cal = calibrate({ areas, places, stops, user: anchors, assigns });
      dirty = false;
    }
    return cal;
  };

  const changed = () => {
    dirty = true;
    opts.onChange();
  };
  const save = () => {
    store.set(KEY_ANCHORS, anchors);
    refreshHighlight();
    changed();
  };

  /**
   * Lokacja postaci sprzed pokazania kalibracji na mapie klienta (goTo), żeby
   * dało się do niej wrócić. Prawdziwy krok w grze (enterLocation) ją kasuje.
   */
  let home: number | null = null;
  let jumping = false;
  const jump = (id: number) => {
    jumping = true;
    try {
      api.map.setLocation(id);
    } finally {
      jumping = false;
    }
  };

  const visit = (id: number) => {
    if (!exists(id)) return false;
    const cur = api.map.getRoom()?.id ?? null;
    if (home === null && cur !== null && cur !== id) home = cur;
    jump(id);
    return true;
  };

  // Zwykły krok na mapie klient zgłasza jako enterLocation; mapMove przychodzi
  // tylko przy ustawieniu pozycji (np. /ustaw) i cofnięciu, więc słuchamy obu.
  const onStep = () => {
    if (!jumping) home = null;
    opts.onChange();
  };
  const onMove = () => opts.onChange();
  const onReady = () => changed();
  api.events.on("enterLocation", onStep);
  api.events.on("mapMove", onMove);
  api.events.on("mapReady", onReady);

  const here = (map: MapId, x: number, y: number): boolean => {
    const room = api.map.getRoom();
    const c = ensure();
    if (!room || !c) return false;
    const area = c.names.get(Number(room.area));
    if (!area) return false;
    const a: UserAnchor = {
      area,
      iid: room.userData?.internal_id ?? null,
      room: room.id,
      gx: room.x,
      gy: -room.y,
      map,
      x: Math.round(x),
      y: Math.round(y),
    };
    anchors = [...anchors.filter((o) => o.area !== area || Math.hypot(o.gx - a.gx, o.gy - a.gy) > REPLACE_WITHIN), a];
    save();
    return true;
  };

  return {
    state(): GpsState {
      if (!opts.enabled()) return { fix: null, area: null };
      const room = api.map.getRoom();
      if (!room) return { fix: null, area: null };
      const c = ensure();
      const r = { id: room.id, area: Number(room.area), x: room.x, y: -room.y };
      const area = c?.names.get(r.area) ?? null;
      return { fix: c ? locate(c, r) : null, area };
    },
    here,
    areas(): AreaInfo[] {
      const c = ensure();
      if (!c) return [];
      const room = api.map.getRoom();
      const hereArea = room ? Number(room.area) : null;
      const ctrl = new Map<number, number>();
      for (const id of c.controls.keys()) {
        const ar = c.rooms.get(id)?.area;
        if (ar !== undefined) ctrl.set(ar, (ctrl.get(ar) ?? 0) + 1);
      }
      return areaList
        .filter((a) => a.rooms.length)
        .map((a) => {
          const e = c.assign.get(a.id)!;
          return { name: a.name, assign: e.a, auto: e.auto, rooms: a.rooms.length, controls: ctrl.get(a.id) ?? 0, here: a.id === hereArea };
        });
    },
    setArea(name: string, a: AreaAssign | null) {
      const next = { ...assigns };
      if (a) next[name] = a;
      else delete next[name];
      assigns = sanitizeAssigns(next);
      store.set(KEY_ASSIGNS, assigns);
      changed();
    },
    areaOf(roomId: number) {
      const c = ensure();
      const r = c?.rooms.get(roomId);
      return r ? (c!.names.get(r.area) ?? null) : null;
    },
    showArea(name: string) {
      const c = ensure();
      const a = areaList.find((x) => x.name === name);
      if (!c || !a || !a.rooms.length) return false;
      // Przystanek miasta z przypisania albo lokacja w środku obszaru.
      const e = c.assign.get(a.id)!.a;
      const stop = e.kind === "places" ? e.places.flatMap((id) => c.targets.get(id) ?? []).find((id) => c.rooms.get(id)?.area === a.id) : undefined;
      if (stop !== undefined) return visit(stop);
      const surface = a.rooms.filter((r) => r.z === 0);
      const rs = surface.length ? surface : a.rooms;
      const mx = [...rs.map((r) => r.x)].sort((p, q) => p - q)[rs.length >> 1];
      const my = [...rs.map((r) => r.y)].sort((p, q) => p - q)[rs.length >> 1];
      const best = rs.reduce((b, r) => ((r.x - mx) ** 2 + (r.y - my) ** 2 < (b.x - mx) ** 2 + (b.y - my) ** 2 ? r : b));
      return visit(best.id);
    },
    anchors(): AnchorInfo[] {
      const room = api.map.getRoom();
      const ids = anchors.map(roomOf);
      let dist = new Map<number, number | null>();
      try {
        if (room) dist = api.map.getRoomDistances(room.id, ids);
      } catch {
        // Bez odległości lista i tak działa.
      }
      const byId = new Map(places.map((p) => [p.id, p]));
      return anchors.map((a, i) => {
        const id = ids[i];
        const t = controlTarget(a, byId);
        let name = "";
        let found = false;
        try {
          const r = api.map.getRoomById(id);
          found = !!r;
          name = r?.name?.trim() ?? "";
          // Mapy Arkadii często mają w nazwie sam numer lokacji.
          if (name === String(id)) name = "";
        } catch {
          // jak niżej: lokacja nieznana
        }
        return { ...a, map: t.map, x: t.x, y: t.y, title: t.name, index: i, roomId: id, found, name, steps: room ? (id === room.id ? 0 : (dist.get(id) ?? null)) : null };
      });
    },
    moveAnchor(index: number, map: MapId, x: number, y: number) {
      const a = anchors[index];
      if (!a) return;
      // Punkt przypisany do miasta po przesunięciu zostaje z nazwą miasta, ale już z własnym położeniem.
      const city = a.place ? places.find((p) => p.id === a.place) : undefined;
      anchors = anchors.map((o, i) => {
        if (i !== index) return o;
        const { place: _p, ...rest } = o;
        return {
          ...(city ? { ...rest, label: o.label || city.name } : o),
          map,
          x: Math.round(Math.min(MAP_W, Math.max(0, x))),
          y: Math.round(Math.min(MAP_H, Math.max(0, y))),
        };
      });
      save();
    },
    nameAnchor(index: number, n: { place: string } | { label: string } | null) {
      const a = anchors[index];
      if (!a) return;
      const { place: _p, label: _l, ...rest } = a;
      const label = n && "label" in n ? n.label.trim().slice(0, 60) : "";
      const city = n && "place" in n ? places.find((p) => p.id === n.place) : undefined;
      // Przypisanie do miasta: romb staje w jego punkcie.
      const next: UserAnchor = city ? { ...rest, place: city.id, map: city.map, x: city.x, y: city.y } : label ? { ...rest, label } : rest;
      anchors = anchors.map((o, i) => (i === index ? next : o));
      save();
    },
    goTo(index: number) {
      const a = anchors[index];
      if (!a) return false;
      const id = roomOf(a);
      return visit(id);
    },
    visit,
    reload() {
      anchors = sanitizeUserAnchors(store.get(KEY_ANCHORS, []), MAP_IDS);
      assigns = sanitizeAssigns(store.get(KEY_ASSIGNS, {}));
      refreshHighlight();
      changed();
    },
    canGoHome: () => home !== null && api.map.getRoom()?.id !== home,
    goHome() {
      if (home === null) return;
      const id = home;
      home = null;
      jump(id);
    },
    lead(index: number) {
      const a = anchors[index];
      if (!a || !exists(roomOf(a))) return;
      api.map.leadTo(roomOf(a));
    },
    highlight(on: boolean) {
      if (on === highlightOn) return;
      highlightOn = on;
      refreshHighlight();
    },
    locateRoom(roomId: number) {
      const c = ensure();
      const r = api.map.getRoomById(roomId);
      if (!c || !r) return null;
      return locate(c, { id: r.id, area: Number(r.area), x: r.x, y: -r.y });
    },
    removeAnchor(index: number) {
      anchors = anchors.filter((_, i) => i !== index);
      save();
    },
    recalc: changed,
    lost: () => ({ user: cal?.lostUser ?? 0, stops: cal?.lostStops ?? 0 }),
    setPlaces(next: AnchorPlace[]) {
      places = next;
      dirty = true;
    },
    dispose() {
      highlighter?.destroy();
      highlighter = null;
      api.events.off("enterLocation", onStep);
      api.events.off("mapMove", onMove);
      api.events.off("mapReady", onReady);
    },
  };
}
