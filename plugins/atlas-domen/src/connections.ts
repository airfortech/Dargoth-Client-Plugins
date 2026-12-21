export type TransportKind = "ship" | "carriage";

export interface TransportStop {
  /** Nazwa przystanku, do którego prowadzi ten odcinek. */
  label: string;
  room: number;
  /** Czas odcinka w sekundach, jeśli klient go zna. */
  time: number | null;
}

export interface Transport {
  name: string;
  kind: TransportKind;
  /** Odcinki po kolei; trasa jest zamknięta (ostatni przystanek wraca na początek). */
  stops: TransportStop[];
}

/** Jedno połączenie z miasta do celu danym środkiem transportu. */
export interface Leg {
  transport: string;
  kind: TransportKind;
  /** Suma czasów odcinków; null, gdy któregoś brakuje. */
  seconds: number | null;
  /** Przystanki po drodze (nazwy z gry). */
  via: string[];
  /** id miejsc od startu do celu (bez przystanków spoza listy miejsc). */
  path: string[];
  /** Który to przystanek tej linii, licząc od startu (1 = następny). */
  stops: number;
  /** Nazwa przystanku celu z gry (bywa inna niż nazwa miasta, np. zajazd obok). */
  stop: string;
}

export interface Destination {
  /** id miejsca albo null, gdy przystanku nie ma wśród miejsc. */
  placeId: string | null;
  label: string;
  legs: Leg[];
}

export interface Connections {
  ship: Destination[];
  carriage: Destination[];
}

/**
 * Cele bezpośrednie z miejsca `placeId`: każdy przystanek dalej na trasie
 * każdego środka transportu, który się w tym miejscu zatrzymuje.
 * Dla celu bierze najkrótszy przejazd danym środkiem.
 */
export function connectionsFrom(
  placeId: string,
  transports: Transport[],
  resolve: (label: string) => string | null,
): Connections {
  const out: Record<TransportKind, Map<string, Destination>> = { ship: new Map(), carriage: new Map() };
  for (const t of transports) {
    const n = t.stops.length;
    const ids = t.stops.map((s) => resolve(s.label));
    for (let i = 0; i < n; i++) {
      if (ids[i] !== placeId) continue;
      // Jedziemy od przystanku i dalej, aż trasa wróci do tego miasta.
      let seconds: number | null = 0;
      const via: string[] = [];
      const path: string[] = [placeId];
      for (let k = 1; k < n; k++) {
        const j = (i + k) % n;
        const stop = t.stops[j];
        seconds = seconds === null || stop.time === null ? null : seconds + stop.time;
        if (ids[j] === placeId) break;
        const key = ids[j] ?? `?${stop.label}`;
        const dests = out[t.kind];
        let d = dests.get(key);
        if (!d) {
          d = { placeId: ids[j], label: stop.label, legs: [] };
          dests.set(key, d);
        }
        const prev = d.legs.find((l) => l.transport === t.name);
        const id = ids[j];
        const legPath = id && path[path.length - 1] !== id ? [...path, id] : [...path];
        const leg: Leg = { transport: t.name, kind: t.kind, seconds, via: [...via], path: legPath, stops: k, stop: stop.label };
        if (!prev) d.legs.push(leg);
        else if (shorter(leg, prev)) Object.assign(prev, leg);
        if (ids[j] !== ids[i]) via.push(stop.label);
        if (id && path[path.length - 1] !== id) path.push(id);
      }
    }
  }
  const sort = (m: Map<string, Destination>) =>
    [...m.values()].sort((a, b) => best(a) - best(b) || a.label.localeCompare(b.label, "pl"));
  return { ship: sort(out.ship), carriage: sort(out.carriage) };
}

/** Odcinek trasy między dwoma kolejnymi przystankami (kierunek: pierwszy przejazd od wybranego miasta). */
export interface RouteEdge {
  kind: TransportKind;
  a: string;
  b: string;
  transports: string[];
}

export const edgeKey = (kind: TransportKind, a: string, b: string) => `${kind}:${a < b ? `${a}|${b}` : `${b}|${a}`}`;

/**
 * Odcinki wszystkich kursów, które zatrzymują się w `placeId`, po kolei
 * od tego miasta aż do powrotu. Kurs A > B > C > B > A daje odcinki A-B i B-C,
 * a nie A-B i A-C. Przystanki spoza listy miejsc są pomijane (sąsiedzi łączą
 * się przez nie), a ten sam odcinek jednego rodzaju występuje raz.
 */
export function routeEdges(
  placeId: string,
  transports: Transport[],
  resolve: (label: string) => string | null,
): RouteEdge[] {
  const edges = new Map<string, RouteEdge>();
  for (const t of transports) {
    const ids = t.stops.map((s) => resolve(s.label));
    const start = ids.indexOf(placeId);
    if (start < 0) continue;
    const n = ids.length;
    let prev = placeId;
    for (let k = 1; k <= n; k++) {
      const id = ids[(start + k) % n];
      if (!id || id === prev) continue;
      const key = edgeKey(t.kind, prev, id);
      const e = edges.get(key);
      if (!e) edges.set(key, { kind: t.kind, a: prev, b: id, transports: [t.name] });
      else if (!e.transports.includes(t.name)) e.transports.push(t.name);
      prev = id;
    }
  }
  return [...edges.values()];
}

function shorter(a: Leg, b: Leg): boolean {
  if (a.seconds === null) return false;
  if (b.seconds === null) return true;
  return a.seconds < b.seconds;
}

/** Najkrótszy znany czas do celu (Infinity, gdy nieznany). */
/** Kolejność listy połączeń: po czasie, alfabetycznie albo po kolei na trasie. */
export type SortMode = "time" | "name" | "route";
export const SORT_MODES: { value: SortMode; label: string; title: string }[] = [
  { value: "time", label: "czas", title: "Najkrótszy przejazd na górze" },
  { value: "name", label: "nazwa", title: "Alfabetycznie" },
  { value: "route", label: "trasa", title: "Linia po linii, przystanki w kolejności kursu" },
];

/** Linia i numer przystanku, którymi cel jest najbliżej (do sortowania po trasie). */
function nearestLeg(d: Destination): Leg {
  return d.legs.reduce((a, b) => (b.stops < a.stops || (b.stops === a.stops && b.transport < a.transport) ? b : a));
}

export function sortDestinations(list: Destination[], mode: SortMode, nameOf: (d: Destination) => string): Destination[] {
  const byName = (a: Destination, b: Destination) => nameOf(a).localeCompare(nameOf(b), "pl");
  const out = [...list];
  if (mode === "name") return out.sort(byName);
  if (mode === "route")
    return out.sort((a, b) => {
      const la = nearestLeg(a);
      const lb = nearestLeg(b);
      return la.transport.localeCompare(lb.transport, "pl") || la.stops - lb.stops || byName(a, b);
    });
  return out.sort((a, b) => best(a) - best(b) || byName(a, b));
}

export function best(d: Destination): number {
  let m = Infinity;
  for (const l of d.legs) if (l.seconds !== null && l.seconds < m) m = l.seconds;
  return m;
}

/** 95 -> "1:35", 42 -> "0:42". */
export function formatTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
