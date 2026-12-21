/**
 * GPS: przelicza lokację z mapy klienta na punkt atlasu.
 *
 * Mapa klienta ma kilkadziesiąt obszarów, każdy z własnym układem kratek,
 * niewyrównanych między sobą. W obrębie obszaru kratki trzymają proporcje,
 * więc każdy obszar dostaje własne przeliczenie: punkt = przesunięcie + skala * kratka.
 * Przesunięcie bierze się z kotwic, czyli lokacji o znanym punkcie atlasu:
 *   user - „Jestem tutaj” gracza (też pinezka: lokalna poprawka, patrz pinOffset),
 *   stop - przystanek statku albo dyliżansu w mieście z punktem (też pinezka),
 *   area - środek obszaru nazwanego jak miasto (np. obszar Brugge),
 *   near - obszar bez kotwic: przybliżenie od sąsiada przez przejścia graniczne.
 * Wszystko liczy się od nowa z aktualnej mapy klienta, więc zmiana numerów
 * lokacji po aktualizacji mapy nie psuje kotwic (szukamy ich po internal_id).
 */
import { MAP_H, MAP_W, normLabel, type MapId } from "./places";

export type FixQuality = "user" | "stop" | "area" | "near";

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

/** Kotwica gracza: lokacja z gry i kliknięty punkt atlasu. */
export interface UserAnchor {
  area: string;
  iid: string | null;
  room: number;
  gx: number;
  gy: number;
  map: MapId;
  x: number;
  y: number;
}

/** Miejsce atlasu z punktem, z nazwami przystanków, które go oznaczają. */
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
  /** Dyliżans albo statek; miasto bierze dyliżans przed portem. Brak = jak dyliżans. */
  kind?: "ship" | "carriage";
}

export interface AreaFix {
  map: MapId;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  quality: FixQuality;
  /** Ile obszarów dalej jest najbliższa kotwica (0 = w tym obszarze). */
  hops: number;
  anchors: number;
  /**
   * Pinezki gracza: w swojej lokacji kropka trafia dokładnie w kliknięty punkt,
   * a poprawka słabnie z odległością (dx, dy = różnica względem przeliczenia obszaru).
   */
  pins: Pin[];
}

export interface Pin {
  gx: number;
  gy: number;
  dx: number;
  dy: number;
  /** Kalibracja gracza (nie przystanek): tylko ona daje „położenie dobre”. */
  user?: boolean;
}

export interface Calibration {
  areas: Map<number, AreaFix>;
  names: Map<number, string>;
  /** Kotwice gracza, których obszaru nie ma już na mapie klienta. */
  lostUser: number;
  /** Przystanki, których lokacji nie znaleziono na mapie klienta. */
  lostStops: number;
}

export interface Fix {
  map: MapId;
  x: number;
  y: number;
  quality: FixQuality;
  hops: number;
  area: string;
  room: number;
}

/** Piksele atlasu na kratkę mapy klienta (z miast w tym samym obszarze). */
export const DEFAULT_SCALE = 1.25;
/** Typowa odległość sąsiednich lokacji w kratkach mapy klienta. */
const STEP = 2;
const MIN_SCALE = 0.6;
const MAX_SCALE = 2.5;
/**
 * Zasięg pinezki w kratkach mapy klienta (ok. 15 kroków): w tej odległości
 * poprawka spada do połowy, dalej zanika.
 */
export const PIN_RADIUS = 30;
/** Najmniejszy rozrzut kotwic (w kratkach), przy którym liczymy skalę obszaru. */
const MIN_SPREAD = 15;

const DIRS: Record<string, [number, number]> = {
  north: [0, 1],
  south: [0, -1],
  east: [1, 0],
  west: [-1, 0],
  northeast: [1, 1],
  northwest: [-1, 1],
  southeast: [1, -1],
  southwest: [-1, -1],
};

interface Anchor {
  area: number;
  gx: number;
  gy: number;
  map: MapId;
  x: number;
  y: number;
  quality: FixQuality;
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** Skala jednej osi z kotwic: nachylenie prostej, gdy rozrzut wystarcza. */
function axisScale(g: number[], a: number[], sign: 1 | -1): number {
  if (Math.max(...g) - Math.min(...g) < MIN_SPREAD) return DEFAULT_SCALE;
  const mg = mean(g);
  const ma = mean(a);
  let num = 0;
  let den = 0;
  for (let i = 0; i < g.length; i++) {
    num += (g[i] - mg) * (a[i] - ma) * sign;
    den += (g[i] - mg) ** 2;
  }
  const s = num / den;
  return Number.isFinite(s) ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, s)) : DEFAULT_SCALE;
}

function fitArea(list: Anchor[]): AreaFix {
  const maps = new Map<MapId, number>();
  for (const a of list) maps.set(a.map, (maps.get(a.map) ?? 0) + 1);
  const map = [...maps].sort((a, b) => b[1] - a[1])[0][0];
  const own = list.filter((a) => a.map === map);
  const sx = axisScale(
    own.map((a) => a.gx),
    own.map((a) => a.x),
    1,
  );
  // Na mapie klienta północ to większe y, na atlasie mniejsze.
  const sy = axisScale(
    own.map((a) => a.gy),
    own.map((a) => a.y),
    -1,
  );
  const fix: AreaFix = {
    map,
    sx,
    sy,
    tx: mean(own.map((a) => a.x - sx * a.gx)),
    ty: mean(own.map((a) => a.y + sy * a.gy)),
    quality: own.some((a) => a.quality === "stop") ? "stop" : own[0].quality,
    hops: 0,
    anchors: own.length,
    pins: [],
  };
  // Pinezki: kalibracje gracza i przystanki (przystanek w mieście to dokładnie
  // to miasto, a jedno przeliczenie obszaru z kilku przystanków je uśrednia).
  // Kalibracje pierwsze, żeby w tej samej kratce wygrywały z przystankiem.
  const pinOf = (a: Anchor): Pin => {
    const [px, py] = project(fix, a.gx, a.gy);
    return { gx: a.gx, gy: a.gy, dx: a.x - px, dy: a.y - py, ...(a.quality === "user" ? { user: true } : {}) };
  };
  fix.pins = [...own.filter((a) => a.quality === "user"), ...own.filter((a) => a.quality === "stop")].map(pinOf);
  return fix;
}

/**
 * Poprawka z pinezek w kratce (gx, gy): średnia poprawek ważona 1/odległość²,
 * z „tłem bez poprawki” o wadze 1/PIN_RADIUS². W pinezce dokładnie jej poprawka,
 * między pinezkami płynne przejście, daleko od nich zero.
 */
export function pinOffset(pins: Pin[], gx: number, gy: number): { dx: number; dy: number; near: boolean } {
  if (!pins.length) return { dx: 0, dy: 0, near: false };
  let sw = 1 / PIN_RADIUS ** 2;
  let sx = 0;
  let sy = 0;
  let near = false;
  for (const p of pins) {
    const d2 = (p.gx - gx) ** 2 + (p.gy - gy) ** 2;
    if (d2 < 1e-9) return { dx: p.dx, dy: p.dy, near: !!p.user };
    if (d2 <= PIN_RADIUS ** 2 && p.user) near = true;
    const w = 1 / d2;
    sw += w;
    sx += w * p.dx;
    sy += w * p.dy;
  }
  return { dx: sx / sw, dy: sy / sw, near };
}

export function project(fix: AreaFix, gx: number, gy: number): [number, number] {
  return [fix.tx + fix.sx * gx, fix.ty - fix.sy * gy];
}

/** Kratki „środka” obszaru: mediana lokacji na powierzchni (z = 0), inaczej wszystkich. */
function areaCenter(area: GpsArea): [number, number] | null {
  const surface = area.rooms.filter((r) => r.z === 0);
  const rooms = surface.length ? surface : area.rooms;
  if (!rooms.length) return null;
  return [median(rooms.map((r) => r.x)), median(rooms.map((r) => r.y))];
}

export interface CalibrateInput {
  areas: GpsArea[];
  places: AnchorPlace[];
  stops: StopRoom[];
  user: UserAnchor[];
}

export function calibrate({ areas, places, stops, user }: CalibrateInput): Calibration {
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
  /** Lokacja po internal_id; bez niego po numerze, ale tylko w tym samym obszarze. */
  const findRoom = (iid: string | null, id: number, areaName: string | null) => {
    if (iid) {
      const r = byIid.get(iid);
      if (r) return r;
    }
    const r = rooms.get(id);
    if (r && (!areaName || normLabel(names.get(r.area) ?? "") === normLabel(areaName))) return r;
    return null;
  };

  const anchors: Anchor[] = [];
  let lostUser = 0;
  for (const u of user) {
    const r = findRoom(u.iid, u.room, u.area);
    if (r) anchors.push({ area: r.area, gx: r.x, gy: r.y, map: u.map, x: u.x, y: u.y, quality: "user" });
    else {
      const a = areaByName.get(normLabel(u.area));
      if (a) anchors.push({ area: a.id, gx: u.gx, gy: u.gy, map: u.map, x: u.x, y: u.y, quality: "user" });
      else lostUser++;
    }
  }

  const placeByName = new Map(places.map((p) => [normLabel(p.name), p]));
  // Miasto stawiamy po przystankach dyliżansu; port liczy się tylko w mieście
  // bez dyliżansu (port bywa na skraju miasta albo za rzeką, a przystanek
  // dyliżansu zwykle w środku).
  let lostStops = 0;
  const byPlace = new Map<AnchorPlace, { carriage: GpsRoom[]; ship: GpsRoom[] }>();
  for (const s of stops) {
    const p = placeByName.get(normLabel(s.label));
    if (!p) continue;
    const r = findRoom(s.iid, s.room, s.area);
    if (!r) {
      lostStops++;
      continue;
    }
    const e = byPlace.get(p) ?? { carriage: [], ship: [] };
    const list = s.kind === "ship" ? e.ship : e.carriage;
    if (!list.includes(r)) list.push(r);
    byPlace.set(p, e);
  }
  const seenStop = new Set<number>();
  for (const [p, e] of byPlace)
    for (const r of e.carriage.length ? e.carriage : e.ship) {
      if (seenStop.has(r.id)) continue;
      seenStop.add(r.id);
      anchors.push({ area: r.area, gx: r.x, gy: r.y, map: p.map, x: p.x, y: p.y, quality: "stop" });
    }

  for (const a of areas) {
    const p = placeByName.get(normLabel(a.name));
    const c = p && areaCenter(a);
    if (p && c) anchors.push({ area: a.id, gx: c[0], gy: c[1], map: p.map, x: p.x, y: p.y, quality: "area" });
  }

  // Przeliczenie obszaru: z kalibracji gracza i przystanków razem (kalibracje
  // są też pinezkami); środek obszaru tylko, gdy nie ma żadnej z nich.
  const tier = (a: Anchor) => (a.quality === "area" ? 1 : 0);
  const byArea = new Map<number, Anchor[]>();
  for (const a of anchors) {
    const list = byArea.get(a.area);
    if (!list || tier(a) < tier(list[0])) byArea.set(a.area, [a]);
    else if (tier(a) === tier(list[0])) list.push(a);
  }
  const fixes = new Map<number, AreaFix>();
  for (const [area, list] of byArea) fixes.set(area, fitArea(list));

  // Obszary bez kotwic: od sąsiadów, fala po fali.
  const links = new Map<number, { r: GpsRoom; u: GpsRoom; d: [number, number] }[]>();
  for (const r of rooms.values())
    for (const [dir, to] of Object.entries(r.exits)) {
      const d = DIRS[dir];
      const u = d && rooms.get(to);
      if (!u || u.area === r.area) continue;
      const list = links.get(r.area) ?? [];
      list.push({ r, u, d });
      links.set(r.area, list);
    }
  for (let hops = 1; ; hops++) {
    const found = new Map<number, AreaFix>();
    for (const [area, list] of links) {
      if (fixes.has(area)) continue;
      const from = list.filter((l) => fixes.has(l.u.area));
      if (!from.length) continue;
      // Mapa (Ishtar albo Stary Świat) po większości przejść.
      const votes = new Map<MapId, number>();
      for (const l of from) {
        const m = fixes.get(l.u.area)!.map;
        votes.set(m, (votes.get(m) ?? 0) + 1);
      }
      const map = [...votes].sort((a, b) => b[1] - a[1])[0][0];
      const use = from.filter((l) => fixes.get(l.u.area)!.map === map);
      const tx: number[] = [];
      const ty: number[] = [];
      for (const { r, u, d } of use) {
        const f = fixes.get(u.area)!;
        const [ux, uy] = project(f, u.x, u.y);
        // r leży krok przed u, w kierunku przeciwnym do wyjścia.
        const rx = ux - f.sx * STEP * d[0];
        const ry = uy + f.sy * STEP * d[1];
        tx.push(rx - DEFAULT_SCALE * r.x);
        ty.push(ry + DEFAULT_SCALE * r.y);
      }
      found.set(area, { map, sx: DEFAULT_SCALE, sy: DEFAULT_SCALE, tx: median(tx), ty: median(ty), quality: "near", hops, anchors: 0, pins: [] });
    }
    if (!found.size) break;
    for (const [a, f] of found) fixes.set(a, f);
  }

  return { areas: fixes, names, lostUser, lostStops };
}

/** Punkt atlasu dla lokacji; null, gdy jej obszar nie ma przeliczenia. */
export function locate(cal: Calibration, room: Pick<GpsRoom, "id" | "area" | "x" | "y">): Fix | null {
  const f = cal.areas.get(room.area);
  if (!f) return null;
  const [bx, by] = project(f, room.x, room.y);
  const pin = pinOffset(f.pins, room.x, room.y);
  return {
    map: f.map,
    x: Math.round(Math.min(MAP_W, Math.max(0, bx + pin.dx))),
    y: Math.round(Math.min(MAP_H, Math.max(0, by + pin.dy))),
    quality: pin.near ? "user" : f.quality,
    hops: f.hops,
    area: cal.names.get(room.area) ?? "",
    room: room.id,
  };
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
    });
  }
  return out;
}
