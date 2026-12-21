/**
 * GPS: pokazuje na atlasie, w której części świata jest postać.
 *
 * Każdy obszar mapy klienta ma przypisanie (domyślne albo ustawione przez gracza):
 *   places - jedno albo kilka miast atlasu; przy kilku kropka staje przy mieście
 *            najbliższym w krokach po drogach mapy klienta (do jego przystanków),
 *   point  - własny punkt atlasu („gdzieś tutaj”, np. Mahakam),
 *   none   - bez położenia (np. statki).
 * Domyślnie: obszar nazwany jak miasto → to miasto; obszar z przystankami miast →
 * te miasta; inne bez położenia, dopóki gracz nie ustawi.
 * Punkty kontrolne gracza („Jestem tutaj”) liczą się jak miasta: w obszarze
 * z miastami jako jeszcze jeden cel, w innych, gdy są najwyżej CONTROL_STEPS kroków.
 * Wszystko liczy się od nowa z aktualnej mapy klienta, a przystanki i punkty
 * gracza szukamy po internal_id (numery lokacji się zmieniają).
 */
import { MAP_H, MAP_IDS, MAP_W, normLabel, type MapId } from "./places";

export type FixQuality = "place" | "nearest" | "control" | "point";

export interface GpsRoom {
  id: number;
  area: number;
  x: number;
  y: number;
  z: number;
  iid: string | null;
  exits: Record<string, number>;
}

export interface GpsArea {
  id: number;
  name: string;
  rooms: GpsRoom[];
}

/** Punkt kontrolny gracza: lokacja z gry i kliknięty punkt atlasu. */
export interface UserAnchor {
  area: string;
  iid: string | null;
  room: number;
  gx: number;
  gy: number;
  map: MapId;
  x: number;
  y: number;
  /** Miasto atlasu, które punkt wskazuje (kropka w jego punkcie, napis jego nazwą). */
  place?: string;
  /** Własna nazwa punktu, np. „Zamek Drachenfels”. */
  label?: string;
}

/** Nazwa punktu kontrolnego w napisie GPS. */
export const CONTROL_DEFAULT = "Twój punkt";

/** Położenie i nazwa punktu kontrolnego (miasto atlasu, własna nazwa albo bez nazwy). */
export function controlTarget(u: UserAnchor, places: Map<string, AnchorPlace>): { map: MapId; x: number; y: number; name: string } {
  const p = u.place ? places.get(u.place) : undefined;
  if (p) return { map: p.map, x: p.x, y: p.y, name: p.name };
  return { map: u.map, x: u.x, y: u.y, name: u.label || CONTROL_DEFAULT };
}

/** Miejsce atlasu z punktem. */
export interface AnchorPlace {
  id: string;
  name: string;
  map: MapId;
  x: number;
  y: number;
}

/** Przystanek z tras: nazwa i lokacja (numer z danych, internal_id i obszar z mapy klienta). */
export interface StopRoom {
  label: string;
  room: number;
  iid: string | null;
  area: string | null;
  kind?: "ship" | "carriage";
}

/** Przypisanie obszaru mapy klienta do atlasu. */
export type AreaAssign = { kind: "places"; places: string[] } | { kind: "point"; map: MapId; x: number; y: number } | { kind: "none" };
/** Przypisania ustawione przez gracza, po nazwie obszaru. */
export type AreaAssigns = Record<string, AreaAssign>;

export interface Calibration {
  rooms: Map<number, GpsRoom>;
  names: Map<number, string>;
  /** Przypisanie każdego obszaru (ustawione albo domyślne) i czy jest domyślne. */
  assign: Map<number, { a: AreaAssign; auto: boolean }>;
  places: Map<string, AnchorPlace>;
  /** Przystanki miasta na mapie klienta (statki i dyliżanse, po nazwie z trasy). */
  targets: Map<string, number[]>;
  /**
   * Do czego liczyć kroki przy „najbliżej”: cały obszar miasta, gdy mapa klienta
   * ma obszar o jego nazwie, w innym razie jego przystanki. Linie dyliżansów
   * nazywają miastem także rozdroża poza nim (np. „Urbimo” w Polnocnej Tilei).
   */
  goals: Map<string, number[]>;
  /** Obszar mapy klienta nazwany jak miasto. */
  ownArea: Map<string, number>;
  /** Punkty kontrolne gracza po lokacji. */
  controls: Map<number, UserAnchor>;
  /** Punkty kontrolne, których obszaru nie ma już na mapie klienta. */
  lostUser: number;
  /** Przystanki, których lokacji nie znaleziono na mapie klienta. */
  lostStops: number;
  cache: Map<number, Fix | null>;
}

export interface Fix {
  map: MapId;
  x: number;
  y: number;
  /** place: miasto obszaru; nearest: najbliższe z kilku; control: punkt gracza; point: punkt obszaru. */
  quality: FixQuality;
  /** Co pokazuje kropka: nazwa miasta albo opis. */
  target: string;
  /** Kroki do celu (null, gdy nie liczone). */
  steps: number | null;
  area: string;
  room: number;
}

/** Punkt kontrolny poza obszarem z miastami liczy się, gdy jest najwyżej tyle kroków stąd. */
export const CONTROL_STEPS = 15;
const MAX_VISIT = 20000;
const MAX_STEPS = 400;

/** Przeszukanie wszerz po wyjściach; zwraca pierwszy cel i liczbę kroków. */
function nearestTarget(rooms: Map<number, GpsRoom>, start: number, isTarget: (id: number) => boolean, maxSteps = MAX_STEPS) {
  const steps = new Map<number, number>([[start, 0]]);
  const queue = [start];
  for (let i = 0; i < queue.length && i < MAX_VISIT; i++) {
    const id = queue[i];
    const s = steps.get(id)!;
    if (isTarget(id)) return { id, steps: s };
    if (s >= maxSteps) continue;
    const r = rooms.get(id);
    if (!r) continue;
    for (const to of Object.values(r.exits)) {
      if (steps.has(to) || !rooms.has(to)) continue;
      steps.set(to, s + 1);
      queue.push(to);
    }
  }
  return null;
}

export interface CalibrateInput {
  areas: GpsArea[];
  places: AnchorPlace[];
  stops: StopRoom[];
  user: UserAnchor[];
  assigns: AreaAssigns;
}

export function calibrate({ areas, places, stops, user, assigns }: CalibrateInput): Calibration {
  const names = new Map(areas.map((a) => [a.id, a.name]));
  const rooms = new Map<number, GpsRoom>();
  const byIid = new Map<string, GpsRoom>();
  for (const a of areas)
    for (const r of a.rooms) {
      rooms.set(r.id, r);
      if (r.iid) byIid.set(r.iid, r);
    }
  const areaByName = new Map<string, GpsArea>();
  for (const a of areas) if (!areaByName.has(normLabel(a.name))) areaByName.set(normLabel(a.name), a);
  const findRoom = (iid: string | null, id: number, areaName: string | null) => {
    if (iid) {
      const r = byIid.get(iid);
      if (r) return r;
    }
    const r = rooms.get(id);
    if (r && (!areaName || normLabel(names.get(r.area) ?? "") === normLabel(areaName))) return r;
    return null;
  };

  const placeById = new Map(places.map((p) => [p.id, p]));
  const placeByName = new Map(places.map((p) => [normLabel(p.name), p]));

  // Lokacje miast: przystanki (statki i dyliżanse).
  const targets = new Map<string, number[]>();
  let lostStops = 0;
  for (const s of stops) {
    const p = placeByName.get(normLabel(s.label));
    if (!p) continue;
    const r = findRoom(s.iid, s.room, s.area);
    if (!r) {
      lostStops++;
      continue;
    }
    const list = targets.get(p.id) ?? [];
    if (!list.includes(r.id)) list.push(r.id);
    targets.set(p.id, list);
  }

  const goals = new Map<string, number[]>();
  const ownArea = new Map<string, number>();
  for (const p of places) {
    const own = areaByName.get(normLabel(p.name));
    if (own) ownArea.set(p.id, own.id);
    const list = own?.rooms.length ? own.rooms.map((r) => r.id) : targets.get(p.id);
    if (list?.length) goals.set(p.id, list);
  }

  // Przypisania: ustawione przez gracza albo domyślne.
  const auto = defaultAssigns(areas, places, targets, rooms);
  const assign = new Map<number, { a: AreaAssign; auto: boolean }>();
  for (const a of areas) {
    const own = assigns[a.name];
    const ok = own && (own.kind !== "places" || own.places.some((id) => placeById.has(id)));
    assign.set(a.id, ok ? { a: own, auto: false } : { a: auto.get(a.id) ?? { kind: "none" }, auto: true });
  }

  // Punkty kontrolne gracza.
  const controls = new Map<number, UserAnchor>();
  let lostUser = 0;
  for (const u of user) {
    let r = findRoom(u.iid, u.room, u.area);
    if (!r) {
      const a = areaByName.get(normLabel(u.area));
      r = a ? nearestIn(a, u.gx, u.gy) : null;
    }
    if (r) controls.set(r.id, u);
    else lostUser++;
  }

  return { rooms, names, assign, places: placeById, targets, goals, ownArea, controls, lostUser, lostStops, cache: new Map() };
}

/** Lokacja obszaru najbliżej kratek (gx, gy), na powierzchni. */
function nearestIn(a: GpsArea, gx: number, gy: number): GpsRoom | null {
  let best: GpsRoom | null = null;
  let bd = Infinity;
  for (const r of a.rooms) {
    const d = (r.x - gx) ** 2 + (r.y - gy) ** 2 + (r.z ? 1e6 : 0);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}

/**
 * Domyślne przypisania: obszar jak miasto → miasto; obszar z przystankami →
 * te miasta i do tego miasta z własnym obszarem, który z nim graniczy.
 */
export function defaultAssigns(areas: GpsArea[], places: AnchorPlace[], targets: Map<string, number[]>, rooms: Map<number, GpsRoom>) {
  const placeByName = new Map(places.map((p) => [normLabel(p.name), p]));
  const inArea = new Map<number, string[]>();
  for (const p of places)
    for (const id of targets.get(p.id) ?? []) {
      const area = rooms.get(id)?.area;
      if (area === undefined) continue;
      const list = inArea.get(area) ?? [];
      if (!list.includes(p.id)) list.push(p.id);
      inArea.set(area, list);
    }
  // Miasta z własnym obszarem, do którego wychodzi się wprost z tego obszaru
  // (np. z Polnocnej Tilei do Scorcio albo Ebino).
  const cityOfArea = new Map<number, string>();
  for (const a of areas) {
    const p = placeByName.get(normLabel(a.name));
    if (p) cityOfArea.set(a.id, p.id);
  }
  const out = new Map<number, AreaAssign>();
  for (const a of areas) {
    const named = cityOfArea.get(a.id);
    if (named) {
      // Do tego inne miasta z przystankiem w tym obszarze (np. Alimento w Campogrotcie).
      out.set(a.id, { kind: "places", places: [named, ...(inArea.get(a.id) ?? []).filter((id) => id !== named)] });
      continue;
    }
    const list = [...(inArea.get(a.id) ?? [])];
    // Tylko obszar, który już ma miasta z przystankami: wielki obszar bez miast
    // (Mahakam) nie powinien cały wskazywać miasta z sąsiedztwa.
    if (!list.length) continue;
    for (const r of a.rooms)
      for (const to of Object.values(r.exits)) {
        const b = rooms.get(to)?.area;
        const city = b !== undefined && b !== a.id ? cityOfArea.get(b) : undefined;
        if (city && !list.includes(city)) list.push(city);
      }
    out.set(a.id, { kind: "places", places: list });
  }
  return out;
}

/** Punkt atlasu dla lokacji; null, gdy obszar nie ma położenia. */
export function locate(cal: Calibration, room: Pick<GpsRoom, "id" | "area"> & Partial<GpsRoom>): Fix | null {
  if (cal.cache.has(room.id)) return cal.cache.get(room.id)!;
  const fix = compute(cal, room);
  if (cal.cache.size > 2000) cal.cache.clear();
  cal.cache.set(room.id, fix);
  return fix;
}

function compute(cal: Calibration, room: Pick<GpsRoom, "id" | "area">): Fix | null {
  const entry = cal.assign.get(room.area);
  const area = cal.names.get(room.area) ?? "";
  const base = { area, room: room.id };
  const a = entry?.a ?? { kind: "none" as const };
  const controlFix = (id: number, steps: number): Fix => {
    const t = controlTarget(cal.controls.get(id)!, cal.places);
    return { ...base, map: t.map, x: t.x, y: t.y, quality: "control", target: t.name, steps };
  };
  // Punkt kontrolny w tym obszarze (albo tuż obok) wygrywa, gdy jest blisko.
  const ctrlIds = new Set([...cal.controls.keys()].filter((id) => cal.rooms.get(id)?.area === room.area));

  if (a.kind === "places") {
    const ps = a.places.map((id) => cal.places.get(id)).filter((p): p is AnchorPlace => !!p);
    if (ps.length === 1 && !ctrlIds.size) return placeFix(base, ps[0], "place", null);
    const q: FixQuality = ps.length === 1 ? "place" : "nearest";
    // Cel miasta. W obszarze tego samego miasta liczą się jego przystanki, bo
    // do całego obszaru byłoby zawsze 0 kroków (i nic innego by nie wygrało).
    const owner = new Map<number, AnchorPlace>();
    let noGoal: AnchorPlace | null = null;
    for (const p of ps) {
      const ids = cal.ownArea.get(p.id) === room.area ? (cal.targets.get(p.id) ?? []).filter((id) => cal.rooms.get(id)?.area === room.area) : (cal.goals.get(p.id) ?? []);
      if (!ids.length) noGoal ??= p;
      for (const id of ids) if (!owner.has(id)) owner.set(id, p);
    }
    const hit = nearestTarget(cal.rooms, room.id, (id) => owner.has(id) || ctrlIds.has(id));
    // Miasto bez przystanku w swoim obszarze: punkt kontrolny wygrywa tylko z bliska.
    if (hit && ctrlIds.has(hit.id) && !(noGoal && hit.steps > CONTROL_STEPS)) return controlFix(hit.id, hit.steps);
    if (hit && owner.has(hit.id)) return placeFix(base, owner.get(hit.id)!, q, hit.steps);
    const fallback = noGoal ?? ps[0];
    return fallback ? placeFix(base, fallback, q, null) : null;
  }

  if (ctrlIds.size) {
    const hit = nearestTarget(cal.rooms, room.id, (id) => ctrlIds.has(id), CONTROL_STEPS);
    if (hit) return controlFix(hit.id, hit.steps);
  }
  if (a.kind === "point") return { ...base, map: a.map, x: a.x, y: a.y, quality: "point", target: "okolice", steps: null };
  return null;
}

function placeFix(base: { area: string; room: number }, p: AnchorPlace, quality: FixQuality, steps: number | null): Fix {
  return { ...base, map: p.map, x: p.x, y: p.y, quality, target: p.name, steps };
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const clampX = (v: number) => Math.round(Math.min(MAP_W, Math.max(0, v)));
const clampY = (v: number) => Math.round(Math.min(MAP_H, Math.max(0, v)));

/** Przypisania obszarów z pamięci: tylko poprawne. */
export function sanitizeAssigns(raw: unknown): AreaAssigns {
  const out: AreaAssigns = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [name, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!name || name.length > 80 || !v || typeof v !== "object") continue;
    const r = v as Record<string, unknown>;
    if (r.kind === "none") out[name] = { kind: "none" };
    else if (r.kind === "point" && MAP_IDS.includes(r.map as MapId) && num(r.x) && num(r.y))
      out[name] = { kind: "point", map: r.map as MapId, x: clampX(r.x as number), y: clampY(r.y as number) };
    else if (r.kind === "places" && Array.isArray(r.places)) {
      const ids = [...new Set(r.places.filter((p): p is string => typeof p === "string" && p.length > 0 && p.length <= 100))].slice(0, 20);
      if (ids.length) out[name] = { kind: "places", places: ids };
    }
  }
  return out;
}

/** Kotwice gracza z pamięci: poprawne pola i znana mapa. */
export function sanitizeUserAnchors(raw: unknown, mapIds: readonly MapId[]): UserAnchor[] {
  if (!Array.isArray(raw)) return [];
  const out: UserAnchor[] = [];
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  for (const v of raw) {
    if (!v || typeof v !== "object") continue;
    const r = v as Record<string, unknown>;
    if (typeof r.area !== "string" || !r.area || !num(r.room) || !num(r.gx) || !num(r.gy) || !num(r.x) || !num(r.y)) continue;
    if (!mapIds.includes(r.map as MapId)) continue;
    out.push({
      area: r.area.slice(0, 80),
      iid: typeof r.iid === "string" && r.iid ? r.iid.slice(0, 40) : null,
      room: r.room as number,
      gx: r.gx as number,
      gy: r.gy as number,
      map: r.map as MapId,
      x: Math.round(Math.min(MAP_W, Math.max(0, r.x as number))),
      y: Math.round(Math.min(MAP_H, Math.max(0, r.y as number))),
      ...(typeof r.place === "string" && r.place && r.place.length <= 100 ? { place: r.place } : {}),
      ...(typeof r.label === "string" && r.label.trim() ? { label: r.label.trim().slice(0, 60) } : {}),
    });
  }
  return out;
}
