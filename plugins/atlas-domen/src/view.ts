import { connectionsFrom, edgeKey, formatTime, routeEdges, type Destination, type Transport, type TransportKind } from "./connections";
import { arcPath, centerOn, clampView, fitScale, toMap, zoomAt, type Box, type View } from "./geometry";
import { customToDef, isCustomId, MAX_NAME, MAX_NOTE, newCustomId, sanitizeCustom, type CustomPlace } from "./custom";
import { DEFAULTS as DEFAULT_SETTINGS, pinScale, type Settings } from "./settings";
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
}

export type Display = Pick<Settings, "size" | "growth">;

export interface AtlasView {
  root: HTMLElement;
  /** Zmienia wielkość kropek i napisów od razu. */
  setDisplay(display: Display): void;
  dispose(): void;
}

interface Filters {
  ship: boolean;
  carriage: boolean;
  labels: boolean;
}

const KEY_MAP = "mapa";
const KEY_FILTERS = "filtry";
const KEY_POSITIONS = "polozenia";
const KEY_LABELS = "napisy";
const KEY_CUSTOM = "wlasne";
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
          </svg>
        </div>
        <div class="ad-shade"></div>
        <div class="ad-zoom">
          <button type="button" data-zoom="in" title="Przybliż (+)">+</button>
          <button type="button" data-zoom="out" title="Oddal (−)">−</button>
          <button type="button" data-zoom="fit" title="Cała mapa">⤢</button>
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
  const pinSize = () => pinScale(display, stageBox.w > 0 ? view.scale / fitScale(stageBox, MAP_BOX) : 1);
  /** Skala grupy kropki w układzie mapy: znosi powiększenie mapy i nakłada pinSize. */
  const pinK = () => pinSize() / view.scale;
  const applyView = () => {
    world.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`;
    const k = pinK();
    root.style.setProperty("--ad-k", String(k));
    for (const pin of gCities.querySelectorAll<SVGGElement>(".ad-pin")) pin.setAttribute("transform", `scale(${k})`);
    scheduleLayout();
  };
  const fit = () => {
    measure();
    view = clampView({ scale: 0, tx: 0, ty: 0 }, stageBox, MAP_BOX);
    applyView();
  };
  const zoomBy = (factor: number, px = stageBox.w / 2, py = stageBox.h / 2) => {
    view = zoomAt(view, px, py, factor, stageBox, MAP_BOX);
    applyView();
  };

  let resizeObserver: ResizeObserver | undefined;
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => {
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
      svgEl("path", { d: path, class: `ad-route halo ${e.kind}${hl}` }, gRoutes);
      svgEl("path", { d: path, class: `ad-route ${e.kind}${hl}` }, gRoutes);
      for (const id of [e.a, e.b]) if (id !== state.sel) cityNode(id)?.classList.add("dest", e.kind);
    }
  };

  // ---------- panel ----------
  const placeName = (label: string) => {
    const id = resolve(label);
    return id ? byId.get(id)!.name : label;
  };

  const footer = `<div class="ad-foot"><span class="s"><i></i>statek</span><span class="c"><i></i>dyliżans</span><span class="a"><i></i>położenie przybliżone</span><span class="w"><i></i>własne miejsce</span></div>`;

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
        const via = l.via.length ? ` · przez ${l.via.map(placeName).join(", ")}` : "";
        const time = d.legs.length > 1 && l.seconds !== null ? ` (${formatTime(l.seconds)})` : "";
        return `<div class="ad-sub">${esc(l.transport)}${time}${esc(via)}</div>`;
      })
      .join("");
    const name = to ? to.name : d.label;
    return `<li><div class="ad-item" role="button" tabindex="${disabled ? -1 : 0}" ${disabled ? 'aria-disabled="true"' : ""} data-go="${to ? to.id : ""}" data-kind="${kind}">
      <div class="ad-row"><span class="ad-dot"></span><span class="ad-nm">${esc(name)}</span>${tag}<span class="ad-time">${best !== null ? "~" + formatTime(best) : ""}</span></div>${subs}</div></li>`;
  };

  const section = (kind: TransportKind, list: Destination[]) => {
    const title = kind === "ship" ? "Statki" : "Dyliżanse";
    const icon = kind === "ship" ? ICON_SHIP : ICON_WHEEL;
    const body = list.length
      ? `<ul class="ad-list">${list.map((d) => destItem(d, kind)).join("")}</ul>`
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
    panel.innerHTML = `${head}<div class="ad-scroll">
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

  const renderPanel = () => {
    root.classList.toggle("is-search", !!state.query.trim() && !state.edit);
    if (state.edit) return renderEdit();
    if (state.query.trim()) return renderSearch();
    const p = state.sel ? byId.get(state.sel) : undefined;
    if (!p) {
      const n = places.filter((x) => x.map === state.map && isPlaced(x)).length;
      panel.innerHTML = `<div class="ad-head"><div class="ad-kicker">${MAP_NAMES[state.map]}</div><h2 class="ad-name">Wybierz miasto</h2>
        <div class="ad-sum">${n} miejsc na mapie</div></div>
        <div class="ad-scroll"><div class="ad-hint">Kliknij punkt na mapie, żeby zobaczyć, dokąd płyną statki i jadą dyliżanse.
        Kliknięcie celu na liście przenosi do tego miasta.<br><br>Kółko myszy albo dwa palce przybliżają mapę, przeciąganie ją przesuwa.</div></div>${footer}`;
      return;
    }
    const c = currentConnections()!;
    const sum = `${c.ship.length} ${plural(c.ship.length, "cel", "cele", "celów")} statkiem · ${c.carriage.length} ${plural(c.carriage.length, "cel", "cele", "celów")} dyliżansem`;
    panel.innerHTML = `<div class="ad-head"><div class="ad-kicker">${MAP_NAMES[p.map]}</div><h2 class="ad-name">${esc(p.name)}</h2>
      <div class="ad-sum">${sum}</div>${placeNote(p)}</div>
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
  };

  const render = () => {
    syncBar();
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
    fit();
  };

  const select = (id: string | null, focus = false) => {
    state.sel = id;
    if (id) state.adding = false;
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
      render();
      return;
    }
    const z = t.closest<HTMLElement>("[data-zoom]");
    if (z) {
      if (z.dataset.zoom === "fit") fit();
      else zoomBy(z.dataset.zoom === "in" ? 1.6 : 1 / 1.6);
      return;
    }
    const act = t.closest<HTMLElement>("[data-act]");
    if (act) {
      const a = act.dataset.act;
      if (a === "add") {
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
    if (state.edit && state.sel && /^[1-9]$/.test(e.key)) {
      e.preventDefault();
      setLabel(state.sel, Number(e.key));
      return;
    }
    if (e.key === "Escape") select(null);
    else if (e.key === "+" || e.key === "=") zoomBy(1.6);
    else if (e.key === "-") zoomBy(1 / 1.6);
    else if (e.key === "Enter" || e.key === " ") {
      const go = (e.target as HTMLElement).closest<HTMLElement>(".ad-item[data-go],[data-pick]");
      if (go) {
        e.preventDefault();
        go.click();
      }
    }
  });

  // Mysz i dotyk na mapie: przeciąganie przesuwa, dwa palce przybliżają,
  // krótkie kliknięcie wybiera miasto. W trybie edycji przeciągnięcie punktu go przesuwa.
  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: { kind: "pan" | "pinch" | "drag" | "none"; moved: boolean; startX: number; startY: number; dragId?: string; pinchDist?: number } = {
    kind: "none",
    moved: false,
    startX: 0,
    startY: 0,
  };
  const local = (e: PointerEvent | WheelEvent | MouseEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const cityAt = (e: Event) => (e.target as Element).closest?.(".ad-city")?.getAttribute("data-id") ?? null;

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
    const id = cityAt(e);
    gesture = { kind: state.edit && id ? "drag" : "pan", moved: false, startX: p.x, startY: p.y, dragId: id ?? undefined };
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
    if (gesture.kind === "drag" && gesture.dragId && gesture.moved) {
      const m = toMap(view, p.x, p.y);
      state.sel = gesture.dragId;
      placeAt(gesture.dragId, m.x, m.y);
    } else if (!gesture.moved && e.type === "pointerup") {
      const id = cityAt(e) ?? gesture.dragId ?? null;
      if (id) select(state.sel === id && !state.edit ? null : id);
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

  // ---------- start ----------
  img.src = opts.images[state.map];
  renderCities();
  render();
  // Pierwszy pomiar po wstawieniu do okna.
  requestAnimationFrame(() => fit());

  return {
    root,
    setDisplay(next) {
      display = { ...next };
      applyView();
      layoutLabels();
    },
    dispose() {
      resizeObserver?.disconnect();
      clearTimeout(layoutTimer);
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
