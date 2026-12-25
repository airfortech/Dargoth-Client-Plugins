import {
  connectionsFrom,
  edgeKey,
  formatTime,
  routeEdges,
  sortDestinations,
  SORT_MODES,
  type Destination,
  type SortMode,
  type Transport,
  type TransportKind,
} from "./connections";
import { arcPath, centerOn, clampView, coverScale, fitScale, toMap, zoomAt, type Box, type View } from "./geometry";
import type { AnchorPlace, AreaAssign, Fix, FixQuality, UserAnchor } from "./gps";
import { CONTROL_DEFAULT } from "./gps";
import { customToDef, isCustomId, MAX_NAME, MAX_NOTE, newCustomId, sanitizeCustom, type CustomPlace } from "./custom";
import { DEFAULTS as DEFAULT_SETTINGS, PIN_REF_SCALE, pinScale, type Settings } from "./settings";
import { autoPlace, isLabelPos, labelGeom, sanitizeLabels, type LabelOverrides, type LabelPos } from "./labels";
import {
  applyOverrides,
  clamp,
  fold,
  isPlaced,
  labelIndex,
  resolver,
  MAP_H,
  MAP_IDS,
  MAP_NAMES,
  MAP_W,
  normLabel,
  sanitizeOverrides,
  type MapId,
  type Overrides,
  type Place,
  type PlaceDef,
} from "./places";

export interface Store {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
}

export interface AtlasOptions {
  places: PlaceDef[];
  transports: Transport[];
  images: Record<MapId, string>;
  store: Store;
  /** Wielkość kropek i napisów oraz ich powiększanie przy przybliżaniu. */
  display?: Display;
  /** GPS: pozycja postaci i kalibracja (bez tego atlas działa bez kropki „tu jesteś”). */
  gps?: GpsHooks;
}

/** Co atlas wie o pozycji postaci. */
export interface GpsState {
  /** Punkt na atlasie albo null (obszar bez przeliczenia). */
  fix: Fix | null;
  /** Nazwa obszaru z mapy klienta, gdy lokacja jest znana. */
  area: string | null;
}

export interface GpsHooks {
  state(): GpsState;
  /** „Jestem tutaj”: obecna lokacja postaci leży w punkcie atlasu. */
  here(map: MapId, x: number, y: number): boolean;
  /** Obszary mapy klienta z przypisaniem do atlasu. */
  areas(): AreaInfo[];
  /** Ustawia przypisanie obszaru; null wraca do domyślnego. */
  setArea(name: string, a: AreaAssign | null): void;
  /** Ustawia mapę klienta w obszarze (przystanek albo środek); false, gdy się nie da. */
  showArea(name: string): boolean;
  /** Kalibracje gracza z miejscem na liście (index), lokacją i liczbą kroków od postaci. */
  anchors(): AnchorInfo[];
  removeAnchor(index: number): void;
  /** Nowy punkt atlasu dla kalibracji. */
  moveAnchor(index: number, map: MapId, x: number, y: number): void;
  /** Nazwa punktu kontrolnego: miasto atlasu, własna nazwa albo bez nazwy (null). */
  nameAnchor(index: number, n: { place: string } | { label: string } | null): void;
  /** Ustawia mapę klienta w lokacji kalibracji (lokalnie, jak /ustaw); false, gdy jej nie ma. */
  goTo(index: number): boolean;
  /** Prowadzenie mapy klienta do lokacji kalibracji. */
  lead(index: number): void;
  /** Czy mapa klienta stoi w lokacji pokazanej z atlasu (i jest dokąd wrócić). */
  canGoHome(): boolean;
  /** Mapa klienta wraca do lokacji sprzed pokazywania kalibracji. */
  goHome(): void;
  /** Podświetla lokacje kalibracji na mapie klienta. */
  highlight(on: boolean): void;
  /** Punkt atlasu dla dowolnej lokacji mapy klienta. */
  locateRoom(roomId: number): Fix | null;
  /** Liczy przeliczenia od nowa z aktualnej mapy klienta. */
  recalc(): void;
  /** Ile kotwic gracza i przystanków nie znalazło się na mapie klienta. */
  lost(): { user: number; stops: number };
  /** Miejsca z punktem (kotwice przystanków i obszarów); po każdej zmianie położeń. */
  setPlaces(places: AnchorPlace[]): void;
}

export interface AreaInfo {
  name: string;
  assign: AreaAssign;
  /** Przypisanie domyślne (nie ustawione przez gracza). */
  auto: boolean;
  rooms: number;
  /** Ile punktów kontrolnych gracza leży w obszarze. */
  controls: number;
  /** Postać stoi w tym obszarze. */
  here: boolean;
}

export interface AnchorInfo extends UserAnchor {
  index: number;
  /** Numer lokacji teraz (mógł się zmienić po edycji mapy). */
  roomId: number;
  /** Czy lokacja jest na mapie klienta. */
  found: boolean;
  /** Nazwa lokacji z mapy klienta (często pusta). */
  name: string;
  /** Nazwa punktu w napisie GPS (miasto, własna albo „Twój punkt”). */
  title: string;
  steps: number | null;
}

export type Display = Pick<Settings, "size" | "growth"> & Partial<Pick<Settings, "startView">>;

export interface AtlasView {
  root: HTMLElement;
  /** Zmienia wielkość kropek i napisów od razu. */
  setDisplay(display: Display): void;
  /** Pozycja postaci się zmieniła (ruch, przeliczenie, włączenie GPS). */
  updateGps(): void;
  /** Pokazuje na atlasie lokację z mapy klienta (krótko zaznaczoną); false, gdy nie da się jej umieścić. */
  showRoom(roomId: number): boolean;
  /** Edycja → GPS → „Jestem tutaj” (następne kliknięcie atlasu zapisuje punkt kontrolny). */
  calibrate(): void;
  /** Edycja → GPS z wybranym obszarem mapy klienta. */
  editArea(name: string): void;
  /** Okno atlasu zamknięte: wyłącza podświetlenie na mapie klienta. */
  hidden(): void;
  /** Czyta wszystkie dane z pamięci od nowa (po wczytaniu kopii). */
  reload(): void;
  dispose(): void;
}

interface Filters {
  ship: boolean;
  carriage: boolean;
  labels: boolean;
}

/** Obraz mapy ma 2× rozdzielczość układu mapy (3840×2330 przy 1920×1165); .ad-world
 *  ma rozmiar obrazu, a widok skaluje go o 1/WORLD_RES, żeby zoom nie rozmywał mapy. */
const WORLD_RES = 2;
const KEY_MAP = "mapa";
const KEY_FILTERS = "filtry";
const KEY_POSITIONS = "polozenia";
const KEY_LABELS = "napisy";
const KEY_CUSTOM = "wlasne";
const KEY_SORT = "sortowanie";
const MAP_BOX: Box = { w: MAP_W, h: MAP_H };
const SVG = "http://www.w3.org/2000/svg";
const DRAG_PX = 4;
const HUB = 6;

const ICON_SHIP =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3v12M12 4l6 9h-6M12 6l-5 7h5"/><path d="M3 16h18l-2.5 4h-13z"/></svg>';
const ICON_WHEEL =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5V10M12 14v6.5M3.5 12H10M14 12h6.5M6 6l4.6 4.6M13.4 13.4L18 18M18 6l-4.6 4.6M10.6 13.4L6 18"/></svg>';

const ICON_COMPASS =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9.5"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2"/><path d="M12 7l2.2 5L12 17l-2.2-5z" fill="currentColor"/></svg>';
const ICON_SEARCH =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
const ICON_T = '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M3 3h10v2H9v8H7V5H3z"/></svg>';
const ICON_PEN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/></svg>';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function createAtlasView(opts: AtlasOptions): AtlasView {
  const doc = document;
  const { transports, store } = opts;
  // Miejsca: wbudowane i własne gracza. Przy zmianie własnych wszystko liczy się od nowa.
  let custom: CustomPlace[] = sanitizeCustom(store.get(KEY_CUSTOM, []));
  let defs: PlaceDef[] = [];
  let ids = new Set<string>();
  let resolve: (label: string) => string | null = () => null;
  let degree = new Map<string, number>();
  const rebuildDefs = () => {
    const own = custom.map(customToDef);
    defs = [...opts.places, ...own];
    ids = new Set(defs.map((p) => p.id));
    // Własne podane pierwsze: przy tej samej nazwie wygrywa miejsce wbudowane.
    resolve = resolver(labelIndex([...own, ...opts.places]));
    degree = new Map();
    for (const p of defs) {
      const c = connectionsFrom(p.id, transports, resolve);
      degree.set(p.id, c.ship.length + c.carriage.length);
    }
  };
  rebuildDefs();

  let overrides: Overrides = sanitizeOverrides(store.get(KEY_POSITIONS, {}), ids);
  let labelOverrides: LabelOverrides = sanitizeLabels(store.get(KEY_LABELS, {}), ids);
  const defaultLabel = new Map(opts.places.filter((p) => isLabelPos(p.label)).map((p) => [p.id, p.label!]));
  /** Położenie napisu ustawione ręcznie (przez gracza albo w danych), inaczej automat. */
  const manualLabel = (id: string): LabelPos | undefined => labelOverrides[id] ?? defaultLabel.get(id);
  let places: Place[] = [];
  let byId = new Map<string, Place>();
  const rebuildPlaces = () => {
    places = applyOverrides(defs, overrides);
    byId = new Map(places.map((p) => [p.id, p]));
    opts.gps?.setPlaces(places.filter(isPlaced).map(({ id, name, map, x, y }) => ({ id, name, map, x, y })));
  };
  rebuildPlaces();

  const storedMap = store.get<unknown>(KEY_MAP, "ishtar");
  const storedFilters = store.get<Partial<Filters>>(KEY_FILTERS, {}) ?? {};
  const state = {
    map: (MAP_IDS.includes(storedMap as MapId) ? storedMap : "ishtar") as MapId,
    sel: null as string | null,
    hl: null as string | null,
    edit: false,
    query: "",
    exportOpen: false,
    /** Formularz nowego miejsca w trybie edycji. */
    adding: false,
    /** „Jestem tutaj”: następne kliknięcie mapy zapisuje kotwicę GPS. */
    calibrating: false,
    /** Zakładka trybu edycji: miejsca albo kalibracje GPS. */
    tab: "places" as "places" | "gps",
    /** Zaznaczona kalibracja GPS (indeks z gps.anchors()). */
    anchorSel: null as number | null,
    /** Lista pod spodem w edycji GPS: obszary albo punkty kontrolne. */
    gpsList: "areas" as "areas" | "controls",
    /** Obszar mapy klienta w edycji GPS (null = ten, w którym stoisz). */
    areaSel: null as string | null,
    /** Wybrany rodzaj przypisania, zanim gracz wskaże miasto albo punkt. */
    areaPending: null as { name: string; kind: "places" | "point" } | null,
    sort: (SORT_MODES.some((m) => m.value === store.get<unknown>(KEY_SORT, "time")) ? store.get<SortMode>(KEY_SORT, "time") : "time") as SortMode,
    filters: {
      ship: storedFilters.ship !== false,
      carriage: storedFilters.carriage !== false,
      labels: storedFilters.labels !== false,
    } as Filters,
  };

  // ---------- DOM ----------
  const root = doc.createElement("div");
  root.className = "ad-root";
  root.tabIndex = 0;
  root.innerHTML = `
    <div class="ad-bar">
      <div class="ad-bar-l">
        <span class="ad-brand" aria-hidden="true">${ICON_COMPASS}</span>
        <div class="ad-tabs" role="tablist">
          ${MAP_IDS.map((m) => `<button type="button" class="ad-tab" role="tab" data-map="${m}">${MAP_NAMES[m]}</button>`).join("")}
        </div>
      </div>
      <label class="ad-search-box">${ICON_SEARCH}<input class="ad-search" type="search" placeholder="Szukaj miasta…" aria-label="Szukaj miasta"></label>
      <div class="ad-bar-r">
        <button type="button" class="ad-chip ad-toggle" data-f="ship" title="Połączenia statkiem"><i></i><span>Statki</span></button>
        <button type="button" class="ad-chip ad-toggle" data-f="carriage" title="Połączenia dyliżansem"><i></i><span>Dyliżanse</span></button>
        <button type="button" class="ad-chip ad-toggle" data-f="labels" title="Nazwy miast na mapie">${ICON_T}<span>Nazwy</span></button>
        <button type="button" class="ad-chip ad-edit" title="Przesuń punkty miast na mapie">${ICON_PEN}<span>Edycja</span></button>
      </div>
    </div>
    <div class="ad-body">
      <div class="ad-stage">
        <div class="ad-world">
          <img alt="" draggable="false">
          <svg viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="none">
            <rect class="ad-dim" x="0" y="0" width="${MAP_W}" height="${MAP_H}"/>
            <g class="ad-routes"></g>
            <g class="ad-cities"></g>
            <g class="ad-anchors"></g>
            <g class="ad-probe" hidden><g class="ad-probe-pin"><circle class="pulse" r="14"/><circle class="ring" r="12"/></g></g>
            <g class="ad-me" hidden><g class="ad-me-pin"><circle class="pulse" r="11"/><circle class="ring" r="10"/><circle class="dot" r="5.5"/></g></g>
          </svg>
        </div>
        <div class="ad-shade"></div>
        <div class="ad-zoom">
          <button type="button" data-zoom="in" title="Przybliż (+)">+</button>
          <button type="button" data-zoom="out" title="Oddal (−)">−</button>
          <button type="button" data-zoom="fill" title="Wypełnij okno"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4"/></svg></button>
          <button type="button" data-zoom="fit" title="Cała mapa">⤢</button>
          ${opts.gps ? '<button type="button" data-zoom="me" class="ad-locate" title="Pokaż, gdzie jestem" disabled>◎</button>' : ""}
        </div>
      </div>
      <aside class="ad-panel"></aside>
    </div>`;

  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const stage = $<HTMLDivElement>(".ad-stage");
  const world = $<HTMLDivElement>(".ad-world");
  const img = $<HTMLImageElement>(".ad-world img");
  const gRoutes = $<SVGGElement>(".ad-routes");
  const gCities = $<SVGGElement>(".ad-cities");
  const gMe = $<SVGGElement>(".ad-me");
  const gAnchors = $<SVGGElement>(".ad-anchors");
  const gProbe = $<SVGGElement>(".ad-probe");
  const probePin = $<SVGGElement>(".ad-probe-pin");
  const mePin = $<SVGGElement>(".ad-me-pin");
  const panel = $<HTMLElement>(".ad-panel");
  const search = $<HTMLInputElement>(".ad-search");

  // ---------- widok (zoom, przesuwanie) ----------
  let view: View = { scale: 1, tx: 0, ty: 0 };
  let stageBox: Box = { w: 0, h: 0 };
  const measure = () => {
    stageBox = { w: stage.clientWidth, h: stage.clientHeight };
  };
  let display: Display = opts.display ?? { size: DEFAULT_SETTINGS.size, growth: DEFAULT_SETTINGS.growth };
  /** Wielkość kropek i napisów na ekranie (1 = domyślna). */
  // Zależy tylko od skali mapy, nie od wielkości okna.
  const pinSize = () => pinScale(display, stageBox.w > 0 ? view.scale / PIN_REF_SCALE : 1);
  /** Skala grupy kropki w układzie mapy: znosi powiększenie mapy i nakłada pinSize. */
  const pinK = () => pinSize() / view.scale;
  const applyView = () => {
    world.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${view.scale / WORLD_RES})`;
    const k = pinK();
    root.style.setProperty("--ad-k", String(k));
    for (const pin of gCities.querySelectorAll<SVGGElement>(".ad-pin")) pin.setAttribute("transform", `scale(${k})`);
    mePin.setAttribute("transform", `scale(${k})`);
    probePin.setAttribute("transform", `scale(${k})`);
    for (const pin of gAnchors.querySelectorAll<SVGGElement>(".ad-apin")) pin.setAttribute("transform", `scale(${k})`);
    scheduleLayout();
  };
  /** Widok ustawiony przyciskiem „Cała mapa” albo „Wypełnij okno”: po zmianie wielkości okna liczy się od nowa,
   *  dopóki gracz nie przybliży ani nie przesunie mapy (wtedy `view` jest już innym obiektem). */
  let modeView: { mode: "whole" | "fill"; view: View } | null = null;
  const setMode = (mode: "whole" | "fill") => {
    measure();
    // Przy wypełnianiu środek na kropce GPS, jeśli postać jest na tej mapie; inaczej środek mapy.
    const fix = mode === "fill" ? gpsState().fix : null;
    const center = fix && fix.map === state.map ? fix : { x: MAP_W / 2, y: MAP_H / 2 };
    view =
      mode === "whole"
        ? clampView({ scale: 0, tx: 0, ty: 0 }, stageBox, MAP_BOX)
        : centerOn(center, coverScale(stageBox, MAP_BOX), stageBox, MAP_BOX);
    modeView = { mode, view };
    applyView();
  };
  const fit = () => setMode("whole");
  /** Widok z ustawień (po otwarciu i po zmianie mapy). */
  const home = () => setMode(display.startView === "whole" ? "whole" : "fill");
  const zoomBy = (factor: number, px = stageBox.w / 2, py = stageBox.h / 2) => {
    view = zoomAt(view, px, py, factor, stageBox, MAP_BOX);
    applyView();
  };

  let resizeObserver: ResizeObserver | undefined;
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => {
      if (modeView && modeView.view === view) {
        measure();
        if (stageBox.w > 0) setMode(modeView.mode);
        return;
      }
      const oldFit = fitScale(stageBox, MAP_BOX);
      const zoom = stageBox.w > 0 ? view.scale / oldFit : 1;
      const center = stageBox.w > 0 ? toMap(view, stageBox.w / 2, stageBox.h / 2) : { x: MAP_W / 2, y: MAP_H / 2 };
      measure();
      if (stageBox.w === 0) return;
      view = centerOn(center, fitScale(stageBox, MAP_BOX) * zoom, stageBox, MAP_BOX);
      applyView();
    });
    resizeObserver.observe(stage);
  }

  // ---------- rysowanie mapy ----------
  const svgEl = (tag: string, attrs: Record<string, string | number>, parent?: Element) => {
    const e = doc.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    parent?.appendChild(e);
    return e;
  };

  const renderCities = () => {
    gCities.textContent = "";
    const k = pinK();
    for (const p of places) {
      if (p.map !== state.map || !isPlaced(p)) continue;
      const cls = ["ad-city"];
      if ((degree.get(p.id) ?? 0) >= HUB) cls.push("hub");
      if (p.kind === "approx" && !p.edited) cls.push("approx");
      if (p.kind === "custom") cls.push("own");
      else if (p.edited) cls.push("edited");
      const g = svgEl("g", { class: cls.join(" "), "data-id": p.id, transform: `translate(${p.x},${p.y})` }, gCities);
      const pin = svgEl("g", { class: "ad-pin", transform: `scale(${k})` }, g);
      svgEl("circle", { class: "pulse", r: 8 }, pin);
      svgEl("circle", { class: "hit", r: 14 }, pin);
      svgEl("circle", { class: "o", r: 6 }, pin);
      svgEl("circle", { class: "i", r: 2.2 }, pin);
      const t = svgEl("text", {}, pin);
      t.textContent = p.name;
    }
    layoutLabels();
  };

  // Napisy miast: pozycja ręczna albo wybrana tak, żeby napisy nie nachodziły
  // na siebie przy obecnym przybliżeniu (kropki i napisy mają stały rozmiar
  // na ekranie, więc przy oddaleniu ciasno jest bardziej).
  const textWidth = (t: SVGTextElement, name: string) => {
    const w = typeof t.getComputedTextLength === "function" ? t.getComputedTextLength() : 0;
    return w > 0 ? w : name.length * 7.5;
  };
  const layoutLabels = () => {
    // Liczymy w pikselach napisu (ekran / pinSize), bo tak są opisane pozycje.
    const ps = pinSize();
    const items = [];
    for (const g of gCities.querySelectorAll<SVGGElement>(".ad-city")) {
      const p = byId.get(g.dataset.id!);
      const t = g.querySelector<SVGTextElement>("text");
      if (!p || !t || !isPlaced(p)) continue;
      const sel = g.classList.contains("sel");
      items.push({
        id: p.id,
        x: (p.x * view.scale) / ps,
        y: (p.y * view.scale) / ps,
        w: textWidth(t, p.name) + 2,
        h: sel ? 16 : 13,
        fixed: manualLabel(p.id),
        priority: (sel ? 1000 : g.classList.contains("dest") ? 100 : 0) + (degree.get(p.id) ?? 0),
      });
    }
    const pos = autoPlace(items, { w: (MAP_W * view.scale) / ps, h: (MAP_H * view.scale) / ps });
    for (const g of gCities.querySelectorAll<SVGGElement>(".ad-city")) {
      const t = g.querySelector<SVGTextElement>("text");
      const p = pos.get(g.dataset.id!);
      if (!t || !p) continue;
      const geo = labelGeom(p);
      const big = g.classList.contains("sel") ? 1.25 : 1; // większy napis wybranego miasta
      t.setAttribute("x", String(geo.x * (geo.anchor === "middle" ? 1 : big)));
      t.setAttribute("y", String(geo.y * big));
      t.setAttribute("text-anchor", geo.anchor);
      g.dataset.lpos = String(p);
    }
    syncPicker();
  };
  /** Siatka „Położenie napisu” w edycji pokazuje, gdzie automat położył napis teraz. */
  const syncPicker = () => {
    if (!state.edit || !state.sel || manualLabel(state.sel)) return;
    const shown = cityNode(state.sel)?.dataset.lpos;
    for (const b of panel.querySelectorAll<HTMLElement>(".ad-lp")) b.classList.toggle("is-auto", b.dataset.label === shown);
  };
  let layoutTimer: ReturnType<typeof setTimeout> | undefined;
  const scheduleLayout = () => {
    clearTimeout(layoutTimer);
    layoutTimer = setTimeout(layoutLabels, 80);
  };

  const cityNode = (id: string) => gCities.querySelector<SVGGElement>(`.ad-city[data-id="${id}"]`);

  const currentConnections = () => {
    if (!state.sel) return null;
    return connectionsFrom(state.sel, transports, resolve);
  };

  const renderRoutes = () => {
    gRoutes.textContent = "";
    for (const n of gCities.querySelectorAll(".ad-city")) n.classList.remove("sel", "dest", "ship", "carriage");
    root.classList.toggle("has-sel", !!state.sel);
    if (!state.sel) return;
    const from = byId.get(state.sel);
    const node = cityNode(state.sel);
    node?.classList.add("sel");
    if (node) gCities.appendChild(node); // na wierzch
    if (!from || !isPlaced(from) || from.map !== state.map || state.edit) return;
    const conns = currentConnections()!;
    // Podświetlenie: odcinki na drodze do celu wskazanego na liście.
    let lit: Set<string> | null = null;
    if (state.hl) {
      lit = new Set();
      for (const kind of ["ship", "carriage"] as TransportKind[])
        for (const d of conns[kind])
          if (d.placeId === state.hl)
            for (const l of d.legs) for (let i = 1; i < l.path.length; i++) lit.add(edgeKey(kind, l.path[i - 1], l.path[i]));
    }
    const edges = routeEdges(state.sel, transports, resolve).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "carriage" ? -1 : 1));
    for (const e of edges) {
      if (!state.filters[e.kind]) continue;
      const a = byId.get(e.a);
      const b = byId.get(e.b);
      if (!a || !b || !isPlaced(a) || !isPlaced(b) || a.map !== state.map || b.map !== state.map) continue;
      const path = arcPath(a, b, e.kind, a.id, b.id);
      const hl = lit ? (lit.has(edgeKey(e.kind, e.a, e.b)) ? " hl" : " fade") : "";
      svgEl("path", { d: path, class: `ad-route ${e.kind}${hl}` }, gRoutes);
      for (const id of [e.a, e.b]) if (id !== state.sel) cityNode(id)?.classList.add("dest", e.kind);
    }
  };

  // ---------- panel ----------
  const placeName = (label: string) => {
    const id = resolve(label);
    return id ? byId.get(id)!.name : label;
  };
  /** Przystanek: miasto, a gdy przystanek w grze nazywa się inaczej (zajazd obok), też jego nazwa. */
  const stopName = (label: string) => {
    const name = placeName(label);
    return normLabel(name) === normLabel(label) ? name : `${name} (${label})`;
  };

  const footer = `<div class="ad-foot"><span class="s"><i></i>statek</span><span class="c"><i></i>dyliżans</span><span class="w"><i></i>własne miejsce</span></div>`;

  const destItem = (d: Destination, kind: TransportKind) => {
    const to = d.placeId ? byId.get(d.placeId) : undefined;
    let tag = "";
    let disabled = false;
    if (!to) {
      tag = '<span class="ad-tag">postój</span>';
      disabled = true;
    } else if (!isPlaced(to)) tag = '<span class="ad-tag">bez punktu</span>';
    else if (to.map !== state.map) tag = `<span class="ad-tag jump">${MAP_NAMES[to.map]} ↗</span>`;
    else if (to.kind === "approx" && !to.edited) tag = '<span class="ad-tag">przybliżone</span>';
    const best = d.legs.reduce<number | null>((m, l) => (l.seconds !== null && (m === null || l.seconds < m) ? l.seconds : m), null);
    const subs = d.legs
      .map((l) => {
        const via = l.via.length ? ` · przez ${l.via.map(stopName).join(", ")}` : "";
        const time = d.legs.length > 1 && l.seconds !== null ? ` (${formatTime(l.seconds)})` : "";
        const at = to && normLabel(l.stop) !== normLabel(to.name) ? ` · przystanek: ${l.stop}` : "";
        return `<div class="ad-sub">${esc(l.transport)}${time}${esc(at)}${esc(via)}</div>`;
      })
      .join("");
    const name = to ? to.name : d.label;
    return `<li><div class="ad-item" role="button" tabindex="${disabled ? -1 : 0}" ${disabled ? 'aria-disabled="true"' : ""} data-go="${to ? to.id : ""}" data-kind="${kind}">
      <div class="ad-row"><span class="ad-dot"></span><span class="ad-nm">${esc(name)}</span>${tag}<span class="ad-time">${best !== null ? "~" + formatTime(best) : ""}</span></div>${subs}</div></li>`;
  };

  const section = (kind: TransportKind, list: Destination[]) => {
    const title = kind === "ship" ? "Statki" : "Dyliżanse";
    const icon = kind === "ship" ? ICON_SHIP : ICON_WHEEL;
    const sorted = sortDestinations(list, state.sort, (d) => (d.placeId ? byId.get(d.placeId)?.name : undefined) ?? d.label);
    const body = list.length
      ? `<ul class="ad-list">${sorted.map((d) => destItem(d, kind)).join("")}</ul>`
      : '<div class="ad-empty">brak połączeń</div>';
    return `<div class="ad-sec ${kind}"><h3>${icon}${title}<span class="n">${list.length}</span></h3>${body}</div>`;
  };

  const placeNote = (p: Place) => {
    if (p.kind === "custom") {
      const note = p.source ? `<div class="ad-note ad-own-note">${esc(p.source)}</div>` : "";
      const where = isPlaced(p) ? "" : " Nie ma punktu na mapie.";
      return `${note}<div class="ad-sum">Miejsce dodane przez Ciebie.${where}</div>`;
    }
    if (p.edited) return `<div class="ad-note">Położenie ustawione przez Ciebie w trybie edycji.</div>`;
    if (p.kind === "approx") return `<div class="ad-note">Położenie przybliżone: ${esc(p.source ?? "")}. Popraw je w trybie edycji.</div>`;
    if (p.kind === "printed") return `<div class="ad-note">Położenie z grafiki mapy: ${esc(p.source ?? "")}.</div>`;
    if (p.kind === "unplaced") return `<div class="ad-note">To miejsce nie ma punktu na mapie. Postaw je w trybie edycji.</div>`;
    return "";
  };

  const renderSearch = () => {
    const q = fold(state.query.trim());
    const hits = places.filter((p) => fold(p.name).includes(q)).sort((a, b) => a.name.localeCompare(b.name, "pl"));
    panel.innerHTML = `<div class="ad-head"><div class="ad-kicker">Szukaj</div><h2 class="ad-name">${hits.length ? `${hits.length} wyników` : "Brak wyników"}</h2></div>
      <div class="ad-scroll"><div class="ad-sec"><ul class="ad-list">${hits
        .map(
          (p) =>
            `<li><div class="ad-item" role="button" tabindex="0" data-go="${p.id}"><div class="ad-row"><span class="ad-nm">${esc(p.name)}</span><span class="ad-tag${p.map !== state.map ? " jump" : ""}">${MAP_NAMES[p.map]}${isPlaced(p) ? "" : " · bez punktu"}</span></div></div></li>`,
        )
        .join("")}</ul></div></div>`;
  };

  const labelPicker = (id: string) => {
    const manual = manualLabel(id);
    const shown = Number(cityNode(id)?.dataset.lpos) || 0;
    const cells = [7, 8, 9, 4, 5, 6, 1, 2, 3]
      .map((n) => {
        const on = n === 5 ? !manual : manual === n;
        const auto = n !== 5 && !manual && shown === n;
        const title = n === 5 ? "Automatycznie (5)" : `Napis w tym miejscu (${n})`;
        return `<button type="button" class="ad-lp${on ? " is-on" : ""}${auto ? " is-auto" : ""}" data-label="${n}" title="${title}" aria-pressed="${on}">${n === 5 ? "A" : ""}</button>`;
      })
      .join("");
    return `<div class="ad-labelpos"><div class="ad-lp-grid" role="group" aria-label="Położenie napisu">${cells}</div>
      <div class="ad-lp-text"><b>Położenie napisu</b><br>Kliknij pole albo naciśnij 1–9 na klawiaturze numerycznej. A (5) ustawia napis automatycznie, tak żeby nie nachodził na inne.</div></div>`;
  };

  /** Formularz własnego miejsca: nazwa, mapa, notatka. */
  const placeForm = (mode: "add" | "edit", c: Pick<CustomPlace, "name" | "map" | "note">) => {
    const maps = MAP_IDS.map((m) => `<option value="${m}"${m === c.map ? " selected" : ""}>${MAP_NAMES[m]}</option>`).join("");
    const linked = mode === "edit" && state.sel ? degree.get(state.sel) ?? 0 : 0;
    const hint =
      mode === "edit" && linked
        ? `Nazwa pasuje do przystanku w grze: ${linked} ${plural(linked, "połączenie", "połączenia", "połączeń")}.`
        : "Gdy nazwa jest taka jak przystanek statku albo dyliżansu w grze (np. Przełęcz), miejsce dostanie połączenia.";
    return `<form class="ad-form" data-form="${mode}" autocomplete="off">
      <label><span>Nazwa</span><input class="ad-input" name="name" type="text" maxlength="${MAX_NAME}" required value="${esc(c.name)}"></label>
      <div class="ad-form-hint">${hint}</div>
      <label><span>Mapa</span><select class="ad-input" name="map">${maps}</select></label>
      <label><span>Notatka</span><textarea class="ad-input" name="note" rows="3" maxlength="${MAX_NOTE}" placeholder="np. co tam jest, jak dojść">${esc(c.note)}</textarea></label>
      <div class="ad-actions tight">
        <button type="submit" class="ad-btn">${mode === "add" ? "Dodaj" : "Zapisz zmiany"}</button>
        ${mode === "add" ? '<button type="button" class="ad-btn" data-act="cancel-add">Anuluj</button>' : '<button type="button" class="ad-btn danger" data-act="delete">Usuń miejsce</button>'}
      </div></form>`;
  };

  const renderEdit = () => {
    const tabs = opts.gps
      ? `<div class="ad-etabs" role="tablist" aria-label="Co edytujesz">${(
          [
            ["places", "Miejsca", "Punkty miast i własne miejsca"],
            ["gps", "GPS", "Obszary mapy klienta i punkty kontrolne"],
          ] as const
        )
          .map(([v, label, title]) => `<button type="button" role="tab" data-etab="${v}" title="${title}" aria-selected="${state.tab === v}">${label}</button>`)
          .join("")}</div>`
      : "";
    if (opts.gps && state.tab === "gps") return renderGpsEdit(tabs);
    const p = state.sel ? byId.get(state.sel) : undefined;
    const unplaced = places.filter((x) => !isPlaced(x) && x.kind !== "custom");
    const own = places.filter((x) => x.kind === "custom").sort((a, b) => a.name.localeCompare(b.name, "pl"));
    const editedCount = new Set([...Object.keys(overrides), ...Object.keys(labelOverrides)].filter((id) => !isCustomId(id))).size;
    let head: string;
    if (state.adding) {
      head = `<div class="ad-head"><div class="ad-kicker">Tryb edycji</div><h2 class="ad-name">Nowe miejsce</h2>
        <div class="ad-sum">Dowolne miejsce z gry. Punkt na mapie postawisz po dodaniu albo wcale.</div></div>
        ${placeForm("add", { name: "", map: state.map, note: "" })}`;
    } else if (!p) {
      head = `<div class="ad-head"><div class="ad-kicker">Tryb edycji</div><h2 class="ad-name">Wybierz miasto</h2>
        <div class="ad-sum">Przeciągnij punkt na mapie albo wybierz miasto i kliknij mapę.</div></div>`;
    } else {
      const where = isPlaced(p) && p.map === state.map ? "Przeciągnij punkt albo kliknij nowe miejsce na mapie." : "Kliknij mapę, żeby postawić punkt.";
      head = `<div class="ad-head"><div class="ad-kicker">Tryb edycji · ${MAP_NAMES[p.map]}</div><h2 class="ad-name">${esc(p.name)}</h2>
        <div class="ad-sum">${where}</div>${placeNote(p)}</div>
        ${isPlaced(p) && p.map === state.map ? labelPicker(p.id) : ""}
        <div class="ad-actions">${p.edited ? `<button class="ad-btn" data-act="reset">${p.kind === "custom" ? "Usuń punkt" : "Przywróć położenie"}</button>` : ""}
        <button class="ad-btn" data-act="unsel">Gotowe</button></div>
        ${p.kind === "custom" ? placeForm("edit", custom.find((c) => c.id === p.id)!) : ""}`;
    }
    const list = unplaced.length
      ? `<ul class="ad-list">${unplaced.map((x) => `<li><div class="ad-item" role="button" tabindex="0" data-pick="${x.id}"><div class="ad-row"><span class="ad-nm">${esc(x.name)}</span><span class="ad-tag">${MAP_NAMES[x.map]}</span></div></div></li>`).join("")}</ul>`
      : '<div class="ad-empty">wszystkie miejsca mają punkt</div>';
    const exportBox = state.exportOpen
      ? `<textarea class="ad-export" readonly>${esc(JSON.stringify({ polozenia: overrides, napisy: labelOverrides, wlasne: custom }, null, 1))}</textarea>`
      : "";
    panel.innerHTML = `${tabs}${head}<div class="ad-scroll">
      <div class="ad-sec"><h3>Własne miejsca<span class="n">${own.length}</span></h3>
        ${own.length ? `<ul class="ad-list">${own.map((x) => `<li><div class="ad-item" role="button" tabindex="0" data-pick="${x.id}"><div class="ad-row"><span class="ad-nm">${esc(x.name)}</span><span class="ad-tag">${MAP_NAMES[x.map]}${isPlaced(x) ? "" : " · bez punktu"}</span></div></div></li>`).join("")}</ul>` : '<div class="ad-empty">jeszcze żadnych</div>'}
        ${state.adding ? "" : '<div class="ad-actions tight"><button class="ad-btn" data-act="add">+ Dodaj miejsce</button></div>'}</div>
      <div class="ad-sec"><h3>Bez punktu<span class="n">${unplaced.length}</span></h3>${list}</div>
      <div class="ad-sec"><h3>Poprawione przez Ciebie<span class="n">${editedCount}</span></h3>
        <div class="ad-actions tight">
          <button class="ad-btn" data-act="export" ${editedCount ? "" : "disabled"}>${state.exportOpen ? "Ukryj JSON" : "Pokaż JSON"}</button>
          <button class="ad-btn danger" data-act="reset-all" ${editedCount ? "" : "disabled"}>Przywróć wszystkie</button>
        </div></div>${exportBox}</div>${footer}`;
  };

  // ---------- GPS ----------
  /** Dokładność położenia krótko (w napisie) i skąd się wzięła (w podpowiedzi). */
  const stepsN = (n: number) => `${n} ${plural(n, "krok", "kroki", "kroków")}`;
  const QUALITY: Record<FixQuality, (f: Fix) => { short: string; why: string }> = {
    place: (f) => ({ short: esc(f.target), why: `Obszar jest przypisany do miasta ${f.target}.` }),
    nearest: (f) => ({
      short: `najbliżej ${esc(f.target)}${f.steps !== null ? ` (${stepsN(f.steps)})` : ""}`,
      why: "Obszar ma kilka miast; kropka stoi przy najbliższym w krokach po drogach mapy klienta.",
    }),
    control: (f) => ({
      short: `${f.target === CONTROL_DEFAULT ? "przy Twoim punkcie" : f.target}${f.steps ? ` (${stepsN(f.steps)})` : ""}`,
      why: "Twój punkt kontrolny jest najbliżej w krokach.",
    }),
    point: () => ({ short: "okolice", why: "Punkt ustawiony dla tego obszaru (gdzieś tutaj)." }),
  };
  const gpsState = (): GpsState => opts.gps?.state() ?? { fix: null, area: null };
  const fixText = (g: GpsState) =>
    g.fix
      ? `obszar ${esc(g.fix.area)} · ${QUALITY[g.fix.quality](g.fix).short}${g.fix.map !== state.map ? ` · ${MAP_NAMES[g.fix.map]}` : ""}`
      : g.area
        ? `obszar ${esc(g.area)} · bez położenia na atlasie`
        : "";
  const fixWhy = (g: GpsState) =>
    g.fix
      ? `Obszar z mapy klienta. ${QUALITY[g.fix.quality](g.fix).why} Przypisanie zmienisz w Edycja → GPS.`
      : "Ten obszar mapy klienta nie ma przypisania do atlasu. Ustawisz je w Edycja → GPS.";
  const drawMe = () => {
    const g = gpsState();
    const f = g.fix;
    gMe.toggleAttribute("hidden", !f || f.map !== state.map);
    if (f) {
      gMe.setAttribute("transform", `translate(${f.x},${f.y})`);
      gMe.setAttribute("class", `ad-me q-${f.quality}`);
    }
    const btn = root.querySelector<HTMLButtonElement>(".ad-locate");
    if (btn) btn.disabled = !f;
  };
  const showMe = () => {
    const f = gpsState().fix;
    if (!f) return;
    setMap(f.map);
    const fitS = fitScale(stageBox, MAP_BOX);
    view = centerOn(f, Math.max(view.scale, fitS * 2.5), stageBox, MAP_BOX);
    applyView();
    render();
    drawMe();
  };
  const gpsHead = () => {
    const g = gpsState();
    const t = fixText(g);
    if (!t) return "";
    return `<div class="ad-gps"><span class="ad-gps-dot${g.fix ? "" : " off"}"></span><span class="ad-gps-txt" title="${esc(fixWhy(g))}">Jesteś: ${t}</span>${g.fix ? '<button class="ad-btn" data-act="show-me">Pokaż</button>' : ""}</div>`;
  };
  /** Kroki przesunięcia kropki w pikselach mapy (zwykły klik i z Shiftem). */
  const NUDGE = 1;
  const NUDGE_BIG = 10;
  const NUDGE_DIRS: Record<number, [number, number, string]> = {
    7: [-1, -1, "↖"],
    8: [0, -1, "↑"],
    9: [1, -1, "↗"],
    4: [-1, 0, "←"],
    6: [1, 0, "→"],
    1: [-1, 1, "↙"],
    2: [0, 1, "↓"],
    3: [1, 1, "↘"],
  };
  /** Strzałki: przesuwają zaznaczony punkt kontrolny. */
  const nudgePad = () => {
    const what = "punkt";
    const cells = [7, 8, 9, 4, 5, 6, 1, 2, 3]
      .map((n) =>
        n === 5
          ? '<span class="ad-lp ad-nudge-c" aria-hidden="true"></span>'
          : `<button type="button" class="ad-lp ad-nudge" data-nudge="${n}" title="Przesuń ${what} o ${NUDGE} px (z Shiftem o ${NUDGE_BIG} px)">${NUDGE_DIRS[n][2]}</button>`,
      )
      .join("");
    const txt = `Strzałki tutaj albo na klawiaturze: o ${NUDGE} px mapy, z Shiftem o ${NUDGE_BIG} px.`;
    return `<div class="ad-labelpos"><div class="ad-lp-grid" role="group" aria-label="Przesuń ${what}">${cells}</div>
      <div class="ad-lp-text"><b>Przesuń ${what}</b><br>${txt}</div></div>`;
  };

  const anchorWhere = (a: AnchorInfo) =>
    !a.found
      ? "brak lokacji na mapie"
      : a.steps === 0
        ? "tutaj"
        : a.steps !== null
          ? `${a.steps} ${plural(a.steps, "krok", "kroki", "kroków")} stąd`
          : a.map !== state.map
            ? ""
            : "bez drogi stąd";
  const anchorTitle = (a: AnchorInfo) => (a.place || a.label ? esc(a.title) : a.name ? esc(a.name) : `Lokacja #${a.roomId}`);
  /** Nazwa punktu kontrolnego: miasto atlasu albo własna. */
  const anchorNameForm = (a: AnchorInfo) => {
    // Jedno pole: nazwa miasta z listy pod nim (filtrowanej wpisywanym tekstem) albo własna.
    const cur = a.place || a.label ? a.title : "";
    return `<form class="ad-form ad-aname" data-form="aname" autocomplete="off">
      <div class="ad-combo-field"><span class="ad-combo-lbl" id="ad-aname-lbl">Nazwa w napisie GPS</span>
        ${combo("alabel", cur, "", 'aria-labelledby="ad-aname-lbl" maxlength="60"')}</div>
      <div class="ad-form-hint">${a.place ? "Teraz: miasto z atlasu (kropka w jego punkcie)." : a.label ? "Teraz: własna nazwa (kropka w rombie)." : "Teraz: bez nazwy („przy Twoim punkcie”)."} Miasto z listy stawia kropkę w mieście, inna nazwa zostaje w rombie, puste pole usuwa nazwę.</div>
      <div class="ad-actions tight"><button type="submit" class="ad-btn">Zapisz nazwę</button></div></form>`;
  };
  /**
   * Pole z listą miast pod nim (lista nad treścią, filtrowana wpisywanym
   * tekstem): nazwa punktu kontrolnego (alabel) i „+ Dodaj miasto…” (aadd).
   */
  const combo = (name: "alabel" | "aadd", value: string, placeholder: string, attrs: string) =>
    `<div class="ad-combo"><input class="ad-aadd ad-combo-in" name="${name}" type="text" value="${esc(value)}"${placeholder ? ` placeholder="${esc(placeholder)}"` : ""} ${attrs} role="combobox" aria-autocomplete="list" autocomplete="off">
      <ul class="ad-suggest" role="listbox" hidden></ul></div>`;
  /** Miasta pasujące do wpisanego tekstu (bez polskich znaków i wielkości liter), najpierw z obecnej mapy; puste pole: wszystkie. */
  const suggestCities = (text: string) => {
    const q = normLabel(text);
    return places
      .filter((p) => isPlaced(p) && normLabel(p.name).includes(q))
      .sort(
        (x, y) =>
          Number(normLabel(y.name).startsWith(q)) - Number(normLabel(x.name).startsWith(q)) ||
          Number(y.map === state.map) - Number(x.map === state.map) ||
          x.name.localeCompare(y.name, "pl"),
      );
  };
  const comboInput = (el: Element | null) => el?.closest(".ad-combo")?.querySelector<HTMLInputElement>(".ad-combo-in") ?? null;
  const hideSuggest = () => {
    for (const ul of panel.querySelectorAll<HTMLUListElement>(".ad-suggest")) ul.hidden = true;
  };
  const fillSuggest = (input: HTMLInputElement) => {
    const ul = input.closest(".ad-combo")?.querySelector<HTMLUListElement>(".ad-suggest");
    if (!ul) return;
    // „+ Dodaj miasto…”: bez miast, które obszar już ma.
    const info = input.name === "aadd" ? currentArea() : null;
    const have = info?.assign.kind === "places" && state.areaPending?.name !== info.name ? info.assign.places : [];
    const hits = suggestCities(input.value).filter((p) => !have.includes(p.id));
    const exact = !!input.value.trim() && hits.length === 1 && normLabel(hits[0].name) === normLabel(input.value);
    ul.hidden = !hits.length || exact;
    ul.innerHTML = hits
      .map(
        (p) =>
          `<li><button type="button" role="option" data-suggest="${esc(p.id)}">${esc(p.name)}${p.map !== state.map ? `<span class="ad-tag">${MAP_NAMES[p.map]}</span>` : ""}</button></li>`,
      )
      .join("");
  };



  /** Obszar w edycji GPS: wybrany z listy albo ten, w którym stoisz. */
  const editedArea = (areas: AreaInfo[], g: GpsState) => {
    const name = state.areaSel ?? g.area;
    return name ? (areas.find((a) => a.name === name) ?? null) : null;
  };
  /** Rodzaj przypisania widoczny w edycji (z wyborem, na który gracz jeszcze nie wskazał miasta ani punktu). */
  const areaKind = (info: AreaInfo) => (state.areaPending?.name === info.name ? state.areaPending.kind : info.assign.kind);
  const nameOfPlace = (id: string) => places.find((p) => p.id === id)?.name ?? id;
  const assignText = (a: AreaAssign) =>
    a.kind === "places"
      ? a.places.length === 1
        ? nameOfPlace(a.places[0])
        : `${a.places.length} ${plural(a.places.length, "miasto", "miasta", "miast")}: ${a.places.map(placeName).join(", ")}`
      : a.kind === "point"
        ? `punkt na atlasie (${MAP_NAMES[a.map]})`
        : "bez położenia";

  const renderGpsEdit = (tabs: string) => {
    const gps = opts.gps!;
    const g = gpsState();
    const anchors = gps.anchors();
    const areas = gps.areas();
    if (state.anchorSel !== null && !anchors[state.anchorSel]) state.anchorSel = null;
    const sel = state.anchorSel !== null ? anchors[state.anchorSel] : undefined;
    const info = editedArea(areas, g);
    const homeBtn = gps.canGoHome() ? '<button class="ad-btn" data-act="a-home" title="Mapa klienta wraca do lokacji sprzed oglądania">Wróć do mojej lokacji</button>' : "";
    let head: string;
    if (state.calibrating) {
      head = `<div class="ad-head"><div class="ad-kicker">GPS · nowy punkt kontrolny</div><h2 class="ad-name">Jestem tutaj</h2>
        <div class="ad-sum">Kliknij na atlasie miejsce, w którym stoi teraz postać.</div>
        <div class="ad-note">Obszar mapy klienta: ${esc(g.area ?? "")}. Punkt kontrolny pokazuje kropkę w tej lokacji i w jej okolicy.</div></div>
        <div class="ad-actions"><button class="ad-btn" data-act="calib-cancel">Anuluj</button></div>`;
    } else if (sel) {
      head = `<div class="ad-head"><div class="ad-kicker">GPS · punkt kontrolny · ${MAP_NAMES[sel.map]}</div><h2 class="ad-name">${esc(sel.area)}</h2>
        <div class="ad-sum">${[anchorTitle(sel), anchorWhere(sel)].filter(Boolean).join(" · ")}</div>
        <div class="ad-note">${
          sel.found
            ? "Mapa klienta pokazuje tę lokację. Popraw punkt: przeciągnij romb, kliknij atlas albo użyj strzałek."
            : "Tej lokacji nie ma już na mapie klienta (mapa się zmieniła?): usuń punkt albo zrób nowy."
        }</div></div>
        ${anchorNameForm(sel)}
        ${nudgePad()}
        <div class="ad-actions">${homeBtn}
          <button class="ad-btn" data-act="a-go" ${sel.found ? "" : "disabled"} title="Ustawia mapę klienta w tej lokacji (nic nie wysyła do gry)">Pokaż na mapie gry</button>
          <button class="ad-btn" data-act="a-lead" ${sel.found ? "" : "disabled"} title="Mapa klienta wyznaczy drogę z Twojej lokacji, jak „Prowadź”">Prowadź</button>
          <button class="ad-btn danger" data-act="a-del">Usuń</button>
          <button class="ad-btn" data-act="a-done">Gotowe</button>
        </div>`;
    } else if (info) {
      const kind = areaKind(info);
      const seg = (k: AreaAssign["kind"], label: string) =>
        `<button type="button" class="ad-sort-btn" data-akind="${k}" aria-pressed="${kind === k}">${label}</button>`;
      let body = "";
      if (kind === "places") {
        const ids = info.assign.kind === "places" && state.areaPending?.name !== info.name ? info.assign.places : [];
        const chips = ids
          .map((id) => `<span class="ad-achip">${esc(nameOfPlace(id))}<button type="button" data-arm="${esc(id)}" title="Usuń z obszaru" aria-label="Usuń ${esc(nameOfPlace(id))}">×</button></span>`)
          .join("");
        body = `<div class="ad-achips">${chips || '<span class="ad-note">Brak miast.</span>'}</div>
          <div class="ad-aadd-wrap">${combo("aadd", "", "+ Dodaj miasto…", 'aria-label="Dodaj miasto do obszaru"')}</div>
          <div class="ad-note">Albo kliknij miasto na atlasie (kliknięcie drugi raz usuwa). Przy kilku miastach kropka staje przy najbliższym w krokach.</div>`;
      } else if (kind === "point") {
        body =
          info.assign.kind === "point" && state.areaPending?.name !== info.name
            ? `<div class="ad-note">Punkt ustawiony (${MAP_NAMES[info.assign.map]}). Kliknij na atlasie, żeby go przenieść.</div>`
            : '<div class="ad-note">Kliknij na atlasie miejsce, gdzie leży ten obszar.</div>';
      } else body = '<div class="ad-note">Kropki nie będzie; panel pokaże tylko nazwę obszaru.</div>';
      head = `<div class="ad-head"><div class="ad-kicker">GPS · obszar mapy klienta${info.here ? ' · <span class="ad-here">tu jesteś</span>' : ""}</div><h2 class="ad-name">${esc(info.name)}</h2>
        <div class="ad-sum">${esc(assignText(info.assign))} <span class="ad-tag">${info.auto ? "automatycznie" : "ustawione przez Ciebie"}</span></div></div>
        <div class="ad-abody"><div class="ad-sort ad-akind" role="group" aria-label="Rodzaj przypisania">${seg("places", "Miasta")}${seg("point", "Punkt")}${seg("none", "Brak")}</div>
        ${body}</div>
        <div class="ad-actions">
          <button class="ad-btn" data-act="area-go" title="Ustawia mapę klienta w tym obszarze (nic nie wysyła do gry)">Pokaż na mapie gry</button>
          ${info.auto ? "" : '<button class="ad-btn" data-act="area-auto">Przywróć automatyczne</button>'}
          ${info.here ? `<button class="ad-btn" data-act="calib" title="Następne kliknięcie atlasu zapisze punkt kontrolny tam, gdzie stoisz">Jestem tutaj</button>` : ""}
          ${state.areaSel && state.areaSel !== g.area && g.area ? '<button class="ad-btn" data-act="area-here">Mój obszar</button>' : ""}
          ${homeBtn}
        </div>`;
    } else {
      head = `<div class="ad-head"><div class="ad-kicker">Tryb edycji · GPS</div><h2 class="ad-name">Obszary</h2>
        <div class="ad-sum">Mapa klienta nie zna teraz Twojej lokacji. Wybierz obszar z listy.</div></div>`;
    }

    // Obszary: ten, w którym stoisz, pierwszy; potem bez położenia, potem reszta.
    const sorted = [...areas].sort(
      (a, b) =>
        Number(b.here) - Number(a.here) ||
        Number(a.assign.kind !== "none") - Number(b.assign.kind !== "none") ||
        a.name.localeCompare(b.name, "pl"),
    );
    const areaItem = (a: AreaInfo) =>
      `<li><div class="ad-item${info?.name === a.name ? " is-sel" : ""}" role="button" tabindex="0" data-area="${esc(a.name)}" title="Edytuj przypisanie obszaru">
        <div class="ad-row"><span class="ad-nm">${esc(a.name)}${a.here ? ' <span class="ad-here">tu jesteś</span>' : ""}</span><span class="ad-tag">${a.auto ? "auto" : "zmienione"}</span></div>
        <div class="ad-sub">${esc(assignText(a.assign))}${a.controls ? ` · ${a.controls} ${plural(a.controls, "punkt", "punkty", "punktów")}` : ""}</div></div></li>`;
    const noneCount = areas.filter((a) => a.assign.kind === "none").length;
    const areaList = `<div class="ad-sec">
      ${noneCount ? `<div class="ad-hint">${noneCount} ${plural(noneCount, "obszar", "obszary", "obszarów")} bez położenia (na górze listy).</div>` : ""}
      <ul class="ad-list">${sorted.map(areaItem).join("")}</ul></div>`;

    const item = (a: AnchorInfo) =>
      `<li><div class="ad-item${a.index === state.anchorSel ? " is-sel" : ""}${a.found ? "" : " is-lost"}" role="button" tabindex="0" data-anchor="${a.index}" title="Pokaż na atlasie i na mapie gry">
        <div class="ad-row"><i class="ad-dia" aria-hidden="true"></i><span class="ad-nm">${anchorTitle(a)}</span><span class="ad-tag">${[esc(a.area), anchorWhere(a), a.map !== state.map ? MAP_NAMES[a.map] : ""].filter(Boolean).join(" · ")}</span></div></div></li>`;
    const ctrlList = anchors.length
      ? `<div class="ad-sec"><ul class="ad-list">${[...anchors]
          .sort((a, b) => a.area.localeCompare(b.area, "pl") || (a.steps ?? Infinity) - (b.steps ?? Infinity))
          .map(item)
          .join("")}</ul></div>`
      : "";
    const lost = gps.lost();
    const lostTxt = [
      lost.user ? `${lost.user} ${plural(lost.user, "punkt kontrolny", "punkty kontrolne", "punktów kontrolnych")} bez obszaru na mapie` : "",
      lost.stops ? `${lost.stops} ${plural(lost.stops, "przystanek", "przystanki", "przystanków")} nieznalezionych na mapie` : "",
    ]
      .filter(Boolean)
      .join(", ");
    const gtab = (v: "areas" | "controls", label: string, n: number, title: string) =>
      `<button type="button" role="tab" data-glist="${v}" title="${title}" aria-selected="${state.gpsList === v}">${label}<span class="n">${n}</span></button>`;
    const gtabs = `<div class="ad-etabs ad-gtabs" role="tablist" aria-label="Lista">${gtab("areas", "Obszary", areas.length, "Wszystkie obszary mapy klienta i ich przypisania")}${gtab("controls", "Punkty", anchors.length, "Punkty kontrolne ze wszystkich obszarów")}</div>`;
    const ctrlEmpty = `<div class="ad-sec"><div class="ad-hint">Nie masz jeszcze punktów kontrolnych. Stań w lokacji, kliknij „Jestem tutaj”, potem miejsce na atlasie.</div></div>`;
    panel.innerHTML = `${tabs}${head}${gtabs}<div class="ad-scroll">${state.gpsList === "areas" ? areaList : ctrlList || ctrlEmpty}
      <div class="ad-sec"><h3>Jak to działa</h3>
        <div class="ad-hint">Każdy obszar mapy klienta wskazuje miasto, kilka miast (kropka przy najbliższym w krokach) albo punkt na atlasie. Domyślnie: obszar nazwany jak miasto to to miasto, obszar z przystankami to te miasta. Punkt kontrolny („Jestem tutaj”) pokazuje kropkę w swojej okolicy. Prawy przycisk na lokacji mapy klienta: „Atlas: pokaż na atlasie”, „Atlas: przypisz obszar”.${lostTxt ? ` Uwaga: ${lostTxt}.` : ""}</div>
        <div class="ad-actions tight"><button class="ad-btn" data-act="recalc" title="Czyta mapę klienta od nowa (po jej zmianach)">Odśwież z mapy klienta</button></div></div>
      </div>${footer}`;
  };

  /** Romby kalibracji na atlasie (tylko w zakładce GPS edycji). */
  const gpsEditing = () => !!opts.gps && state.edit && state.tab === "gps";
  const drawAnchors = () => {
    gAnchors.textContent = "";
    if (!gpsEditing()) {
      for (const c of gCities.querySelectorAll(".ad-city.in-area")) c.classList.remove("in-area");
      root.classList.remove("is-area-places");
      return;
    }
    const k = pinK();
    for (const a of opts.gps!.anchors()) {
      if (a.map !== state.map) continue;
      const cls = ["ad-anchor"];
      if (a.index === state.anchorSel) cls.push("is-sel");
      if (!a.found) cls.push("is-lost");
      const g = svgEl("g", { class: cls.join(" "), "data-i": a.index, transform: `translate(${a.x},${a.y})` }, gAnchors);
      const pin = svgEl("g", { class: "ad-apin", transform: `scale(${k})` }, g);
      svgEl("circle", { class: "hit", r: 9 }, pin);
      svgEl("rect", { class: "d", x: -2.75, y: -2.75, width: 5.5, height: 5.5, transform: "rotate(45)" }, pin);
      const t = svgEl("title", {}, g);
      t.textContent = `${a.area} · ${a.place || a.label ? a.title : a.name || `#${a.roomId}`}`;
    }
    // Zaznaczony na wierzchu.
    const s = gAnchors.querySelector(".ad-anchor.is-sel");
    if (s) gAnchors.appendChild(s);
    // Obszar w edycji: jego miasta wyróżnione, jego punkt jako duże kółko.
    const info = state.anchorSel === null && !state.calibrating ? editedArea(opts.gps!.areas(), gpsState()) : null;
    const inArea = new Set(info && areaKind(info) === "places" && info.assign.kind === "places" ? info.assign.places : []);
    for (const c of gCities.querySelectorAll<SVGGElement>(".ad-city")) c.classList.toggle("in-area", inArea.has(c.dataset.id ?? ""));
    root.classList.toggle("is-area-places", !!info && areaKind(info) === "places");
    if (info && info.assign.kind === "point" && areaKind(info) === "point" && info.assign.map === state.map) {
      const g = svgEl("g", { class: "ad-areapt", transform: `translate(${info.assign.x},${info.assign.y})` }, gAnchors);
      const pin = svgEl("g", { class: "ad-apin", transform: `scale(${k})` }, g);
      svgEl("circle", { class: "halo", r: 22 }, pin);
      svgEl("circle", { class: "c", r: 4 }, pin);
    }
  };

  /** Zaznacza kalibrację: mapa klienta staje w jej lokacji, atlas pokazuje romb. */
  const selectAnchor = (i: number, focus: boolean) => {
    const gps = opts.gps;
    const a = gps?.anchors()[i];
    if (!gps || !a) return;
    state.anchorSel = i;
    state.calibrating = false;
    state.gpsList = "controls";
    gps.goTo(i);
    if (a.map !== state.map) setMap(a.map);
    if (focus) {
      const fitS = fitScale(stageBox, MAP_BOX);
      view = centerOn(a, Math.max(view.scale, fitS * 2.5), stageBox, MAP_BOX);
      applyView();
    }
    render();
  };
  /** Zmienia przypisanie obszaru w edycji. */
  const setAreaAssign = (name: string, a: AreaAssign | null) => {
    state.areaPending = null;
    opts.gps?.setArea(name, a);
    render();
  };
  const toggleAreaPlace = (info: AreaInfo, id: string) => {
    const cur = info.assign.kind === "places" && state.areaPending?.name !== info.name ? info.assign.places : [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (next.length) setAreaAssign(info.name, { kind: "places", places: next });
    else {
      opts.gps?.setArea(info.name, { kind: "none" });
      state.areaPending = { name: info.name, kind: "places" };
      render();
    }
  };
  const currentArea = () => (opts.gps ? editedArea(opts.gps.areas(), gpsState()) : null);
  const nudgeSelected = (dx: number, dy: number) => {
    const gps = opts.gps;
    const a = state.anchorSel !== null ? gps?.anchors()[state.anchorSel] : undefined;
    if (!gps || !a) return false;
    gps.moveAnchor(a.index, a.map, a.x + dx, a.y + dy);
    return true;
  };

  const renderPanel = () => {
    root.classList.toggle("is-search", !!state.query.trim() && !state.edit);
    if (state.edit) return renderEdit();
    if (state.query.trim()) return renderSearch();
    const p = state.sel ? byId.get(state.sel) : undefined;
    if (!p) {
      const n = places.filter((x) => x.map === state.map && isPlaced(x)).length;
      panel.innerHTML = `<div class="ad-head"><div class="ad-kicker">${MAP_NAMES[state.map]}</div><h2 class="ad-name">Wybierz miasto</h2>
        <div class="ad-sum">${n} miejsc na mapie</div>${gpsHead()}</div>
        <div class="ad-scroll"><div class="ad-hint">Kliknij punkt na mapie, żeby zobaczyć, dokąd płyną statki i jadą dyliżanse.
        Kliknięcie celu na liście przenosi do tego miasta.<br><br>Kółko myszy albo dwa palce przybliżają mapę, przeciąganie ją przesuwa.</div></div>${footer}`;
      return;
    }
    const c = currentConnections()!;
    const sum = `${c.ship.length} ${plural(c.ship.length, "cel", "cele", "celów")} statkiem · ${c.carriage.length} ${plural(c.carriage.length, "cel", "cele", "celów")} dyliżansem`;
    panel.innerHTML = `<div class="ad-head"><div class="ad-kicker">${MAP_NAMES[p.map]}</div><h2 class="ad-name">${esc(p.name)}</h2>
      <div class="ad-sum">${sum}</div>${placeNote(p)}
      ${c.ship.length + c.carriage.length > 1 ? `<div class="ad-sort" role="group" aria-label="Kolejność połączeń"><span>Kolejność:</span>${SORT_MODES.map((m) => `<button type="button" data-sort="${m.value}" title="${m.title}" aria-pressed="${m.value === state.sort}">${m.label}</button>`).join("")}</div>` : ""}</div>
      <div class="ad-scroll">${
        p.kind === "custom" && !c.ship.length && !c.carriage.length
          ? '<div class="ad-hint">Stąd nie ma statku ani dyliżansu. Połączenia pojawią się same, gdy nazwa miejsca będzie taka jak nazwa przystanku w grze.</div>'
          : `${state.filters.ship ? section("ship", c.ship) : ""}${state.filters.carriage ? section("carriage", c.carriage) : ""}`
      }</div>${footer}`;
  };

  // ---------- stan ----------
  const syncBar = () => {
    for (const el of root.querySelectorAll<HTMLElement>(".ad-tab")) el.setAttribute("aria-selected", String(el.dataset.map === state.map));
    for (const el of root.querySelectorAll<HTMLElement>(".ad-toggle")) {
      const on = state.filters[el.dataset.f as keyof Filters];
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-pressed", String(on));
    }
    const edit = $<HTMLElement>(".ad-edit");
    edit.classList.toggle("is-active", state.edit);
    edit.setAttribute("aria-pressed", String(state.edit));
    root.classList.toggle("is-edit", state.edit);
    root.classList.toggle("no-labels", !state.filters.labels);
    root.classList.toggle("is-gps", gpsEditing());
    opts.gps?.highlight(gpsEditing());
  };

  const render = () => {
    syncBar();
    drawAnchors();
    renderRoutes();
    layoutLabels();
    renderPanel();
  };

  const setMap = (m: MapId) => {
    if (m === state.map) return;
    state.map = m;
    store.set(KEY_MAP, m);
    img.src = opts.images[m];
    renderCities();
    home();
    drawMe();
    drawAnchors();
  };

  const select = (id: string | null, focus = false) => {
    state.sel = id;
    if (id) {
      state.adding = false;
      state.calibrating = false;
    }
    state.hl = null;
    const p = id ? byId.get(id) : undefined;
    // Także miejsce bez punktu: punkt stawia się na jego własnej mapie.
    if (p && p.map !== state.map) setMap(p.map);
    if (focus && p && isPlaced(p)) {
      const fitS = fitScale(stageBox, MAP_BOX);
      if (view.scale > fitS * 1.05) {
        view = centerOn(p, view.scale, stageBox, MAP_BOX);
        applyView();
      }
    }
    render();
  };

  const saveOverrides = () => {
    store.set(KEY_POSITIONS, overrides);
    rebuildPlaces();
    renderCities();
    render();
  };

  /** Zapisuje własne miejsca i liczy wszystko od nowa (połączenia, poprawki, mapa). */
  const saveCustom = (next: CustomPlace[], sel: string | null) => {
    custom = next;
    store.set(KEY_CUSTOM, custom);
    rebuildDefs();
    overrides = sanitizeOverrides(overrides, ids);
    labelOverrides = sanitizeLabels(labelOverrides, ids);
    store.set(KEY_POSITIONS, overrides);
    store.set(KEY_LABELS, labelOverrides);
    rebuildPlaces();
    renderCities();
    select(sel);
  };

  const submitForm = (form: HTMLFormElement) => {
    const data = new FormData(form);
    if (form.dataset.form === "aname") {
      if (state.anchorSel === null) return;
      const label = String(data.get("alabel") ?? "").trim();
      // Nazwa miasta (najpierw z obecnej mapy) przypisuje punkt do miasta.
      const city = [...places]
        .sort((x, y) => Number(y.map === state.map) - Number(x.map === state.map))
        .find((p) => isPlaced(p) && normLabel(p.name) === normLabel(label));
      opts.gps?.nameAnchor(state.anchorSel, city ? { place: city.id } : label ? { label } : null);
      render();
      return;
    }
    const raw = { name: String(data.get("name") ?? ""), map: String(data.get("map") ?? state.map), note: String(data.get("note") ?? "") };
    if (form.dataset.form === "add") {
      const id = newCustomId(raw.name, ids);
      const [c] = sanitizeCustom([{ id, ...raw }]);
      if (!c) return;
      state.adding = false;
      saveCustom([...custom, c], c.id);
    } else if (state.sel && isCustomId(state.sel)) {
      const id = state.sel;
      const [c] = sanitizeCustom([{ id, ...raw }]);
      const old = custom.find((x) => x.id === id);
      if (!c || !old) return;
      // Punkt i napis leżały na starej mapie.
      if (c.map !== old.map) {
        const { [id]: _p, ...pos } = overrides;
        const { [id]: _l, ...lab } = labelOverrides;
        overrides = pos;
        labelOverrides = lab;
      }
      saveCustom(
        custom.map((x) => (x.id === id ? c : x)),
        id,
      );
    }
  };

  const setLabel = (id: string, n: number) => {
    const { [id]: _, ...rest } = labelOverrides;
    labelOverrides = isLabelPos(n) ? { ...rest, [id]: n } : rest;
    store.set(KEY_LABELS, labelOverrides);
    layoutLabels();
    renderPanel();
  };

  const placeAt = (id: string, x: number, y: number) => {
    overrides = { ...overrides, [id]: { map: state.map, x: clamp(Math.round(x), 0, MAP_W), y: clamp(Math.round(y), 0, MAP_H) } };
    saveOverrides();
  };

  // ---------- zdarzenia ----------
  const listeners: Array<() => void> = [];
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
    el.addEventListener(type, fn as EventListener, o);
    listeners.push(() => el.removeEventListener(type, fn as EventListener, o));
  };

  on(root, "click", (e) => {
    const t = e.target as HTMLElement;
    const seg = t.closest<HTMLElement>(".ad-tab");
    if (seg) {
      setMap(seg.dataset.map as MapId);
      select(null);
      return;
    }
    const tog = t.closest<HTMLElement>(".ad-toggle");
    if (tog) {
      const f = tog.dataset.f as keyof Filters;
      state.filters[f] = !state.filters[f];
      store.set(KEY_FILTERS, state.filters);
      render();
      return;
    }
    if (t.closest(".ad-edit")) {
      state.edit = !state.edit;
      state.exportOpen = false;
      state.adding = false;
      state.calibrating = false;
      state.anchorSel = null;
      render();
      return;
    }
    const etab = t.closest<HTMLElement>("[data-etab]");
    if (etab) {
      state.tab = etab.dataset.etab as "places" | "gps";
      state.sel = null;
      state.adding = false;
      state.calibrating = false;
      state.anchorSel = null;
      render();
      return;
    }
    const sug = t.closest<HTMLElement>("[data-suggest]");
    if (sug) {
      const id = sug.dataset.suggest!;
      if (comboInput(sug)?.name === "aadd") {
        const info = currentArea();
        if (info) toggleAreaPlace(info, id);
        return;
      }
      if (state.anchorSel !== null) opts.gps?.nameAnchor(state.anchorSel, { place: id });
      render();
      return;
    }
    const glist = t.closest<HTMLElement>("[data-glist]");
    if (glist) {
      state.gpsList = glist.dataset.glist as "areas" | "controls";
      render();
      return;
    }
    const areaItem = t.closest<HTMLElement>("[data-area]");
    if (areaItem) {
      state.areaSel = areaItem.dataset.area ?? null;
      state.areaPending = null;
      state.anchorSel = null;
      state.calibrating = false;
      const info = currentArea();
      // Atlas pokazuje miasto albo punkt obszaru.
      const a = info?.assign;
      const pt = a?.kind === "point" ? a : a?.kind === "places" ? places.find((p) => p.id === a.places[0] && isPlaced(p)) : undefined;
      if (pt && pt.x !== undefined && pt.y !== undefined) {
        if (pt.map !== state.map) setMap(pt.map);
        view = centerOn({ x: pt.x, y: pt.y }, Math.max(view.scale, fitScale(stageBox, MAP_BOX) * 1.6), stageBox, MAP_BOX);
        applyView();
      }
      render();
      return;
    }
    const akind = t.closest<HTMLElement>("[data-akind]");
    if (akind) {
      const info = currentArea();
      const k = akind.dataset.akind as AreaAssign["kind"];
      if (!info) return;
      if (k === "none") setAreaAssign(info.name, { kind: "none" });
      else if (info.assign.kind === k) {
        state.areaPending = null;
        render();
      } else {
        state.areaPending = { name: info.name, kind: k };
        render();
      }
      return;
    }
    const arm = t.closest<HTMLElement>("[data-arm]");
    if (arm) {
      const info = currentArea();
      if (info) toggleAreaPlace(info, arm.dataset.arm ?? "");
      return;
    }
    const anchorItem = t.closest<HTMLElement>("[data-anchor]");
    if (anchorItem) {
      selectAnchor(Number(anchorItem.dataset.anchor), true);
      return;
    }
    const z = t.closest<HTMLElement>("[data-zoom]");
    if (z) {
      if (z.dataset.zoom === "me") showMe();
      else if (z.dataset.zoom === "fit") fit();
      else if (z.dataset.zoom === "fill") setMode("fill");
      else zoomBy(z.dataset.zoom === "in" ? 1.6 : 1 / 1.6);
      return;
    }
    const nudgeBtn = t.closest<HTMLElement>("[data-nudge]");
    if (nudgeBtn) {
      const [dx, dy] = NUDGE_DIRS[Number(nudgeBtn.dataset.nudge)];
      const step = (e as MouseEvent).shiftKey ? NUDGE_BIG : NUDGE;
      nudgeSelected(dx * step, dy * step);
      // Panel rysuje się od nowa (onChange); fokus wraca na ten sam przycisk.
      root.querySelector<HTMLElement>(`[data-nudge="${nudgeBtn.dataset.nudge}"]`)?.focus();
      return;
    }
    const sortBtn = t.closest<HTMLElement>("[data-sort]");
    if (sortBtn) {
      state.sort = sortBtn.dataset.sort as SortMode;
      store.set(KEY_SORT, state.sort);
      renderPanel();
      return;
    }
    const act = t.closest<HTMLElement>("[data-act]");
    if (act) {
      const a = act.dataset.act;
      if (a === "show-me") {
        showMe();
      } else if (a === "calib") {
        state.calibrating = true;
        state.sel = null;
        state.adding = false;
        state.anchorSel = null;
        render();
      } else if (a === "a-go" && state.anchorSel !== null) {
        selectAnchor(state.anchorSel, true);
      } else if (a === "a-lead" && state.anchorSel !== null) {
        opts.gps?.lead(state.anchorSel);
      } else if (a === "a-home") {
        opts.gps?.goHome();
      } else if (a === "a-done") {
        state.anchorSel = null;
        render();
      } else if (a === "a-del" && state.anchorSel !== null) {
        if (act.dataset.confirm) {
          const i = state.anchorSel;
          state.anchorSel = null;
          opts.gps?.removeAnchor(i);
          render();
        } else {
          act.dataset.confirm = "1";
          act.textContent = "Na pewno usunąć?";
        }
      } else if (a === "area-go") {
        const info = currentArea();
        if (info) opts.gps?.showArea(info.name);
      } else if (a === "area-auto") {
        const info = currentArea();
        if (info) setAreaAssign(info.name, null);
      } else if (a === "area-here") {
        state.areaSel = null;
        state.areaPending = null;
        render();
      } else if (a === "calib-cancel") {
        state.calibrating = false;
        render();
      } else if (a === "recalc") {
        opts.gps?.recalc();
      } else if (a === "add") {
        state.adding = true;
        state.sel = null;
        render();
        panel.querySelector<HTMLInputElement>('.ad-form input[name="name"]')?.focus();
      } else if (a === "cancel-add") {
        state.adding = false;
        render();
      } else if (a === "delete" && state.sel && isCustomId(state.sel)) {
        if (act.dataset.confirm) {
          const id = state.sel;
          saveCustom(
            custom.filter((x) => x.id !== id),
            null,
          );
        } else {
          act.dataset.confirm = "1";
          act.textContent = "Na pewno usunąć?";
        }
      } else if (a === "reset" && state.sel) {
        const { [state.sel]: _, ...rest } = overrides;
        overrides = rest;
        saveOverrides();
      } else if (a === "unsel") select(null);
      else if (a === "export") {
        state.exportOpen = !state.exportOpen;
        render();
      } else if (a === "reset-all") {
        if (act.dataset.confirm) {
          // Punkty własnych miejsc zostają: to nie poprawki, tylko ich jedyne położenie.
          const keepOwn = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([id]) => isCustomId(id)));
          overrides = keepOwn(overrides);
          labelOverrides = keepOwn(labelOverrides);
          store.set(KEY_LABELS, labelOverrides);
          saveOverrides();
        } else {
          act.dataset.confirm = "1";
          act.textContent = "Na pewno?";
        }
      }
      return;
    }
    const lp = t.closest<HTMLElement>(".ad-lp[data-label]");
    if (lp && state.sel) {
      setLabel(state.sel, Number(lp.dataset.label));
      return;
    }
    const pick = t.closest<HTMLElement>("[data-pick]");
    if (pick) {
      select(pick.dataset.pick!);
      return;
    }
    const go = t.closest<HTMLElement>(".ad-item[data-go]");
    if (go && go.dataset.go) {
      state.query = "";
      search.value = "";
      select(go.dataset.go, true);
    }
  });

  on(root, "mouseover", (e) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>(".ad-item[data-go]");
    const id = item?.dataset.go || null;
    if (id !== state.hl && !state.edit && state.sel) {
      state.hl = id;
      renderRoutes();
    }
  });
  const isCombo = (el: EventTarget | null): el is HTMLInputElement => el instanceof HTMLInputElement && el.classList.contains("ad-combo-in");
  on(panel, "input", (e) => {
    if (isCombo(e.target)) fillSuggest(e.target);
  });
  // Kliknięcie pola od razu pokazuje listę (pustego: wszystkie miasta).
  on(panel, "focusin", (e) => {
    if (isCombo(e.target)) fillSuggest(e.target);
  });
  on(panel, "click", (e) => {
    if (isCombo(e.target)) fillSuggest(e.target);
  });
  // Kliknięcie gdziekolwiek poza polem i jego listą chowa listę (także na atlasie,
  // który nie zabiera fokusu); Tab poza pole też.
  on(
    root.ownerDocument.documentElement,
    "pointerdown",
    (e) => {
      const t = e.target as Element | null;
      if (!t?.closest?.(".ad-combo")) hideSuggest();
    },
    { capture: true },
  );
  on(panel, "focusout", (e) => {
    const next = (e as FocusEvent).relatedTarget as Element | null;
    const from = (e.target as Element).closest?.(".ad-combo");
    if (from && !(next && from.contains(next))) from.querySelector<HTMLUListElement>(".ad-suggest")!.hidden = true;
  });
  // Strzałki chodzą po liście, Esc ją chowa; Enter w „+ Dodaj miasto…” dodaje pierwsze pasujące.
  on(panel, "keydown", (e) => {
    const t = e.target as HTMLElement;
    const field = comboInput(t);
    if (!field) return;
    const ul = field.closest(".ad-combo")!.querySelector<HTMLUListElement>(".ad-suggest")!;
    const btns = [...ul.querySelectorAll<HTMLButtonElement>("[data-suggest]")];
    const i = btns.indexOf(t as HTMLButtonElement);
    if (e.key === "Enter" && t === field && field.name === "aadd") {
      const exact = btns.find((b) => normLabel(b.firstChild?.textContent ?? "") === normLabel(field.value));
      const pick = exact ?? (field.value.trim() ? btns[0] : undefined);
      if (pick) pick.click();
    } else if (ul.hidden) return;
    else if (e.key === "Escape") {
      ul.hidden = true;
      field.focus();
    } else if (e.key === "ArrowDown") btns[Math.min(i + 1, btns.length - 1)]?.focus();
    else if (e.key === "ArrowUp" && i >= 0) (i === 0 ? field : btns[i - 1])?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  on(panel, "mouseleave", () => {
    if (state.hl) {
      state.hl = null;
      renderRoutes();
    }
  });

  on(search, "input", () => {
    state.query = search.value;
    renderPanel();
  });

  on(root, "submit", (e) => {
    e.preventDefault();
    submitForm(e.target as HTMLFormElement);
  });

  on(root, "keydown", (e) => {
    // Pola formularza własnego miejsca: klawisze należą do pola.
    const field = (e.target as HTMLElement).closest?.(".ad-form");
    if (field) {
      if (e.key === "Escape" && state.adding) {
        state.adding = false;
        render();
      }
      return;
    }
    if (e.target === search) {
      if (e.key === "Escape") {
        search.value = "";
        state.query = "";
        renderPanel();
      }
      return;
    }
    if (gpsEditing()) {
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const d = arrows[e.key];
      if (d && state.anchorSel !== null) {
        e.preventDefault();
        const step = e.shiftKey ? NUDGE_BIG : NUDGE;
        nudgeSelected(d[0] * step, d[1] * step);
        return;
      }
      if (e.key === "Escape" && (state.calibrating || state.anchorSel !== null || state.areaSel !== null || state.areaPending)) {
        if (state.calibrating || state.anchorSel !== null) {
          state.calibrating = false;
          state.anchorSel = null;
        } else {
          state.areaSel = null;
          state.areaPending = null;
        }
        render();
        return;
      }
    }
    if (state.edit && state.sel && /^[1-9]$/.test(e.key)) {
      e.preventDefault();
      setLabel(state.sel, Number(e.key));
      return;
    }
    if (e.key === "Escape") select(null);
    else if (e.key === "+" || e.key === "=") zoomBy(1.6);
    else if (e.key === "-") zoomBy(1 / 1.6);
    else if (e.key === "Enter" || e.key === " ") {
      const go = (e.target as HTMLElement).closest<HTMLElement>(".ad-item[data-go],[data-pick],[data-anchor],[data-area]");
      if (go) {
        e.preventDefault();
        go.click();
      }
    }
  });

  // Mysz i dotyk na mapie: przeciąganie przesuwa, dwa palce przybliżają,
  // krótkie kliknięcie wybiera miasto. W trybie edycji przeciągnięcie punktu go przesuwa.
  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: {
    kind: "pan" | "pinch" | "drag" | "none";
    moved: boolean;
    startX: number;
    startY: number;
    dragId?: string;
    dragAnchor?: number;
    pinchDist?: number;
  } = {
    kind: "none",
    moved: false,
    startX: 0,
    startY: 0,
  };
  const local = (e: PointerEvent | WheelEvent | MouseEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const cityAt = (e: Event) => {
    if (gpsEditing()) {
      const info = state.calibrating || state.anchorSel !== null ? null : currentArea();
      if (!info || areaKind(info) !== "places") return null;
    }
    return (e.target as Element).closest?.(".ad-city")?.getAttribute("data-id") ?? null;
  };
  const anchorAt = (e: Event) => {
    const v = gpsEditing() ? (e.target as Element).closest?.(".ad-anchor")?.getAttribute("data-i") : null;
    return v != null ? Number(v) : null;
  };

  on(stage, "pointerdown", (e) => {
    if ((e.target as Element).closest(".ad-zoom")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stage.setPointerCapture?.(e.pointerId);
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { kind: "pinch", moved: true, startX: 0, startY: 0, pinchDist: Math.hypot(a.x - b.x, a.y - b.y) };
      return;
    }
    const ai = anchorAt(e);
    if (ai !== null) {
      gesture = { kind: "drag", moved: false, startX: p.x, startY: p.y, dragAnchor: ai };
      return;
    }
    const id = cityAt(e);
    // W zakładce GPS miasta się nie przesuwa (kliknięcie dodaje je do obszaru).
    gesture = { kind: state.edit && id && !gpsEditing() ? "drag" : "pan", moved: false, startX: p.x, startY: p.y, dragId: id ?? undefined };
  });

  on(stage, "pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId)!;
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (gesture.kind === "pinch" && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (gesture.pinchDist) zoomBy(dist / gesture.pinchDist, mid.x, mid.y);
      gesture.pinchDist = dist;
      return;
    }
    if (!gesture.moved && Math.hypot(p.x - gesture.startX, p.y - gesture.startY) < DRAG_PX) return;
    gesture.moved = true;
    if (gesture.kind === "pan") {
      stage.classList.add("is-panning");
      view = clampView({ ...view, tx: view.tx + p.x - prev.x, ty: view.ty + p.y - prev.y }, stageBox, MAP_BOX);
      applyView();
    } else if (gesture.kind === "drag" && gesture.dragAnchor !== undefined) {
      const m = toMap(view, p.x, p.y);
      const node = gAnchors.querySelector(`.ad-anchor[data-i="${gesture.dragAnchor}"]`);
      node?.setAttribute("transform", `translate(${clamp(m.x, 0, MAP_W)},${clamp(m.y, 0, MAP_H)})`);
      node?.classList.add("dragging");
    } else if (gesture.kind === "drag" && gesture.dragId) {
      const m = toMap(view, p.x, p.y);
      const node = cityNode(gesture.dragId);
      node?.setAttribute("transform", `translate(${clamp(m.x, 0, MAP_W)},${clamp(m.y, 0, MAP_H)})`);
      node?.classList.add("dragging");
    }
  });

  const endPointer = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    stage.classList.remove("is-panning");
    if (gesture.kind === "pinch") {
      if (pointers.size === 0) gesture = { kind: "none", moved: false, startX: 0, startY: 0 };
      return;
    }
    const p = local(e);
    if (gesture.kind === "drag" && gesture.dragAnchor !== undefined) {
      const i = gesture.dragAnchor;
      if (gesture.moved) {
        const m = toMap(view, p.x, p.y);
        opts.gps?.moveAnchor(i, state.map, m.x, m.y);
      }
      if (e.type === "pointerup" && state.anchorSel !== i) selectAnchor(i, false);
      else drawAnchors();
    } else if (gesture.kind === "drag" && gesture.dragId && gesture.moved) {
      const m = toMap(view, p.x, p.y);
      state.sel = gesture.dragId;
      placeAt(gesture.dragId, m.x, m.y);
    } else if (!gesture.moved && e.type === "pointerup") {
      const id = cityAt(e) ?? gesture.dragId ?? null;
      if (gpsEditing()) {
        const m = toMap(view, p.x, p.y);
        const x = clamp(m.x, 0, MAP_W);
        const y = clamp(m.y, 0, MAP_H);
        const info = state.calibrating || state.anchorSel !== null ? null : currentArea();
        if (state.calibrating) {
          if (opts.gps?.here(state.map, x, y)) {
            state.calibrating = false;
            state.anchorSel = opts.gps.anchors().length - 1;
            state.gpsList = "controls";
          }
        } else if (state.anchorSel !== null) opts.gps?.moveAnchor(state.anchorSel, state.map, x, y);
        else if (info && areaKind(info) === "point") {
          setAreaAssign(info.name, { kind: "point", map: state.map, x: Math.round(x), y: Math.round(y) });
          return;
        } else if (info && areaKind(info) === "places" && id) {
          toggleAreaPlace(info, id);
          return;
        }
        render();
      } else if (id) select(state.sel === id && !state.edit ? null : id);
      else if (state.edit && state.sel) {
        const m = toMap(view, p.x, p.y);
        placeAt(state.sel, m.x, m.y);
      } else select(null);
    }
    gesture = { kind: "none", moved: false, startX: 0, startY: 0 };
  };
  on(stage, "pointerup", endPointer);
  on(stage, "pointercancel", endPointer);

  on(
    stage,
    "wheel",
    (e) => {
      e.preventDefault();
      const p = local(e);
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      zoomBy(Math.exp(-e.deltaY * unit * 0.0015), p.x, p.y);
    },
    { passive: false },
  );
  on(stage, "dblclick", (e) => {
    if (state.edit) return;
    const p = local(e);
    zoomBy(2, p.x, p.y);
  });

  let probeTimer: ReturnType<typeof setTimeout> | undefined;

  // ---------- start ----------
  img.src = opts.images[state.map];
  renderCities();
  render();
  drawMe();
  // Pierwszy pomiar po wstawieniu do okna.
  requestAnimationFrame(() => home());

  return {
    root,
    setDisplay(next) {
      const viewChanged = next.startView !== display.startView;
      display = { ...next };
      // Nowy widok po otwarciu widać od razu; przy zamkniętym oknie: po jego otwarciu (ResizeObserver).
      if (viewChanged) {
        measure();
        if (stageBox.w > 0) home();
        else modeView = { mode: display.startView === "whole" ? "whole" : "fill", view };
      }
      applyView();
      layoutLabels();
    },
    updateGps() {
      // Wypełnione okno, którego gracz nie ruszał: mapa idzie za kropką (także gdy pozycja przyszła po otwarciu).
      if (modeView?.mode === "fill" && modeView.view === view && stageBox.w > 0) setMode("fill");
      drawMe();
      drawAnchors();
      opts.gps?.highlight(gpsEditing());
      if (!state.sel || state.edit) renderPanel();
    },
    showRoom(roomId) {
      const f = opts.gps?.locateRoom(roomId);
      if (!f) return false;
      setMap(f.map);
      const go = () => {
        measure();
        if (stageBox.w === 0) return;
        const fitS = fitScale(stageBox, MAP_BOX);
        view = centerOn(f, Math.max(view.scale, fitS * 2.5), stageBox, MAP_BOX);
        applyView();
      };
      go();
      // Świeżo otwarte okno: pierwsze dopasowanie mapy (fit) przychodzi w następnej klatce.
      requestAnimationFrame(go);
      gProbe.setAttribute("transform", `translate(${f.x},${f.y})`);
      gProbe.removeAttribute("hidden");
      clearTimeout(probeTimer);
      probeTimer = setTimeout(() => gProbe.setAttribute("hidden", ""), 6000);
      render();
      return true;
    },
    editArea(name: string) {
      state.edit = true;
      state.tab = "gps";
      state.sel = null;
      state.adding = false;
      state.anchorSel = null;
      state.calibrating = false;
      state.areaSel = name;
      state.areaPending = null;
      render();
    },
    calibrate() {
      state.edit = true;
      state.tab = "gps";
      state.sel = null;
      state.adding = false;
      state.anchorSel = null;
      state.calibrating = true;
      render();
    },
    hidden() {
      opts.gps?.highlight(false);
    },
    reload() {
      custom = sanitizeCustom(store.get(KEY_CUSTOM, []));
      rebuildDefs();
      overrides = sanitizeOverrides(store.get(KEY_POSITIONS, {}), ids);
      labelOverrides = sanitizeLabels(store.get(KEY_LABELS, {}), ids);
      rebuildPlaces();
      const f = store.get<Partial<Filters>>(KEY_FILTERS, {}) ?? {};
      state.filters = { ship: f.ship !== false, carriage: f.carriage !== false, labels: f.labels !== false };
      const sort = store.get<unknown>(KEY_SORT, "time");
      state.sort = SORT_MODES.some((m) => m.value === sort) ? (sort as SortMode) : "time";
      Object.assign(state, { sel: null, hl: null, adding: false, calibrating: false, anchorSel: null, exportOpen: false });
      const m = store.get<unknown>(KEY_MAP, state.map);
      if (MAP_IDS.includes(m as MapId) && m !== state.map) setMap(m as MapId);
      else renderCities();
      render();
      drawMe();
    },
    dispose() {
      resizeObserver?.disconnect();
      clearTimeout(layoutTimer);
      clearTimeout(probeTimer);
      opts.gps?.highlight(false);
      for (const off of listeners) off();
      listeners.length = 0;
    },
  };
}

function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const d = n % 10;
  const dd = n % 100;
  return d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many;
}
