import type { PluginApi, PluginInfo, PersistentPopupHandle } from "@arkadia/plugin-types";
import TRANSPORTS from "./src/data/transports.json";
import { PLACES } from "./src/data/placesData";
import { ISHTAR_IMAGE, STARY_IMAGE } from "./src/data/mapImages";
import { ATLAS_CSS } from "./src/css";
import { createAtlasView, type AtlasView } from "./src/view";
import { sanitize, type Settings } from "./src/settings";
import { createSettingsContent } from "./src/settingsWindow";
import { createWindowPlacer, measure } from "./src/windowPlacer";
import { createGpsTracker, type GpsTracker } from "./src/gpsTracker";
import type { Transport } from "./src/connections";
import PACK_RAW from "./src/data/zestaw.json";
import { applyPack, entries, hasData, KEY_PACK, PACK_KEYS, packChanges, packId, readPack, readState, type PackChange, type PackData } from "./src/pack";
import { createPackContent, type PackReview } from "./src/packWindow";
import { sanitizeCustom } from "./src/custom";
import { BACKUP_KEYS, buildBackup, clearCounts, clearGroups, type Backup, type ClearId } from "./src/backup";

export const stableId = "atlas-domen";

const VERSION = "1.0.0";
const TITLE = "Atlas domen";
const STYLE_ID = "atlas-domen-style";
const KEY_SETTINGS = "ustawienia";
/** Nazwa stanu, który podświetla przycisk Atlas obok linii komend, gdy okno jest otwarte. */
const OPEN_STATE = "atlas-domen-open";
/**
 * Przyciski Atlas: obok linii komend (i jego kafelek w menu ⋯) oraz własne
 * przyciski pluginu w stopce i w widżecie.
 */
const LAUNCHERS =
  '[data-footer-button^="plugin:"][data-footer-button$=":atlas"], [data-footer-button-sheet^="plugin:"][data-footer-button-sheet$=":atlas"], .ad-launch';

let view: AtlasView | undefined;
let gps: GpsTracker | undefined;
/** Sprzątanie wszystkiego, co init dołożył (nasłuchy, timery, przyciski). */
let cleanups: Array<() => void> = [];

export async function init(api: PluginApi): Promise<PluginInfo> {
  // Style trafiają do strony przez `document` (PluginApi nie ma wstrzykiwania stylów).
  document.getElementById(STYLE_ID)?.remove();
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = ATLAS_CSS;
  document.head.appendChild(style);

  let settings: Settings = sanitize(api.storage.global.get(KEY_SETTINGS, {}));
  /** Czy okno atlasu jest otwarte (ustawiane po rejestracji okna). */
  let atlasOpen = () => false;

  gps = createGpsTracker(api, {
    transports: TRANSPORTS as Transport[],
    enabled: () => settings.gps,
    // Kropkę rysujemy tylko przy otwartym oknie; po otwarciu i tak liczy się od nowa.
    onChange: () => {
      if (view && atlasOpen()) view.updateGps();
    },
  });

  const getView = () =>
    (view ??= createAtlasView({
      places: PLACES,
      transports: TRANSPORTS as Transport[],
      images: { ishtar: ISHTAR_IMAGE, stary: STARY_IMAGE },
      store: {
        get: (key, fallback) => api.storage.global.get(key, fallback),
        set: (key, value) => api.storage.global.set(key, value),
      },
      display: settings,
      gps,
    }));

  const popup: PersistentPopupHandle = await api.ui.registerPersistentPopup({
    id: "atlas",
    title: TITLE,
    createContent: () => getView().root,
    initialWidth: "min(1300px, 94vw)",
    initialHeight: "min(840px, 88vh)",
  });

  atlasOpen = () => popup.isOpen;

  // Położenie okna atlasu z ustawień (w trybie swobodnym nic nie robi).
  const placer = createWindowPlacer(document, () => settings.window);
  cleanups.push(() => placer.dispose());

  // ---------- przyciski Atlas ----------
  // Własne przyciski (stopka, widżet) świecą przez aria-pressed, a przycisk
  // obok linii komend przez stan klienta. Klient wstawia kopię elementu, więc
  // przyciski szukamy po klasie, a kliknięcia łapiemy na `document`.
  let shownOpen: boolean | undefined;
  const syncButtons = (force = false) => {
    const open = popup.isOpen;
    if (open !== shownOpen || force) {
      shownOpen = open;
      api.ui.setFooterButtonState(OPEN_STATE, open);
    }
    // Klient może narysować przycisk od nowa, więc poprawiamy każdy, który odstaje.
    for (const b of document.querySelectorAll(".ad-launch"))
      if (b.getAttribute("aria-pressed") !== String(open)) b.setAttribute("aria-pressed", String(open));
  };

  // Nieprzypięte okno klient zamyka przy każdym wciśnięciu myszy poza nim,
  // także na przycisku Atlas. Wtedy puszczenie przycisku widziało zamknięte
  // okno i otwierało je znowu. Dlatego zapamiętujemy, czy okno było otwarte
  // w chwili wciśnięcia przycisku, i od tego zależy przełączenie.
  let openAtPress: boolean | undefined;
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  const onPointerDown = (e: PointerEvent) => {
    clearTimeout(pressTimer);
    const onButton = (e.target as Element | null)?.closest?.(LAUNCHERS);
    openAtPress = onButton ? popup.isOpen : undefined;
  };
  // Gdy przycisk puszczono poza nim (bez kliknięcia), zapomnij wciśnięcie.
  const onPointerUp = () => {
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => (openAtPress = undefined), 1000);
  };
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerUp, true);
  cleanups.push(() => {
    clearTimeout(pressTimer);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("pointerup", onPointerUp, true);
    document.removeEventListener("pointercancel", onPointerUp, true);
  });

  const openAtlas = () => {
    if (popup.isOpen) return;
    void popup.open().then(() => {
      view?.root.focus();
      view?.updateGps();
      syncButtons();
    });
  };
  const toggle = () => {
    const wasOpen = openAtPress ?? popup.isOpen;
    openAtPress = undefined;
    if (wasOpen) {
      if (popup.isOpen) popup.close();
      syncButtons();
    } else openAtlas();
  };

  const BUTTON_HTML =
    '<button type="button" class="ad-launch" title="Atlas domen: pokaż / ukryj" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7l2.2 5L12 17l-2.2-5z" fill="currentColor"/></svg><span>Atlas</span></button>';
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element | null)?.closest?.(".ad-launch")) toggle();
  };
  document.addEventListener("click", onClick);
  cleanups.push(() => document.removeEventListener("click", onClick));

  let removeButton: (() => void) | undefined;
  const placeButton = () => {
    removeButton?.();
    removeButton = undefined;
    if (settings.button === "commandBar") {
      const h = api.ui.registerFooterButton("atlas", { label: "Atlas", command: "/atlas", state: OPEN_STATE });
      removeButton = () => h.remove();
    } else if (settings.button === "footer") {
      const h = api.ui.registerFooterComponent("atlas", BUTTON_HTML, "end");
      removeButton = () => h.remove();
    } else if (settings.button === "widget") {
      const h = api.ui.registerWidget("atlas", BUTTON_HTML, { label: TITLE, corner: "tr" });
      removeButton = () => h.remove();
    }
    // Element pojawia się po narysowaniu przez klienta.
    setTimeout(() => syncButtons(true), 50);
  };
  placeButton();
  cleanups.push(() => {
    removeButton?.();
    api.ui.setFooterButtonState(OPEN_STATE, false);
  });

  // Okno zamyka się też krzyżykiem i otwiera samo po przeładowaniu, a klient
  // nie zgłasza otwarcia, więc stan sprawdzamy co pół sekundy.
  popup.onClose(() => {
    view?.hidden();
    queueMicrotask(() => syncButtons());
  });
  const stateTimer = setInterval(() => syncButtons(), 500);
  cleanups.push(() => clearInterval(stateTimer));

  // ---------- zestaw z pluginu ----------
  // Dane dostarczane z pluginem trafiają do pamięci gracza jak jego własne.
  const PACK = readPack(PACK_RAW);
  const PACK_ID = packId(PACK.data);
  const packSize = PACK_KEYS.reduce((n, k) => n + entries(k, PACK.data[k]).size, 0);
  const mineData = (): PackData => Object.fromEntries(PACK_KEYS.map((k) => [k, api.storage.global.get<unknown>(k, undefined)]));
  const packState = () => readState(api.storage.global.get<unknown>(KEY_PACK, undefined));
  const packPending = () => packSize > 0 && packState()?.id !== PACK_ID;
  const markPack = () => api.storage.global.set(KEY_PACK, { id: PACK_ID, data: PACK.data });
  const writePack = (changes: PackChange[], take: (c: PackChange) => boolean) => {
    const out = applyPack(mineData(), changes, take);
    for (const [k, v] of Object.entries(out)) api.storage.global.set(k, v);
    markPack();
    view?.reload();
    gps?.reload();
  };
  const placeName = (id: string) =>
    PLACES.find((p) => p.id === id)?.name ??
    sanitizeCustom(api.storage.global.get<unknown>("wlasne", [])).find((c) => c.id === id)?.name ??
    sanitizeCustom(PACK.data.wlasne).find((c) => c.id === id)?.name ??
    id;
  let packMode: PackReview["mode"] = "update";
  /** Okno zamyka plugin (po wyborze albo „Później”), a nie gracz krzyżykiem. */
  let packQuiet = false;
  let packToast: ReturnType<typeof api.notifications.show> | undefined;
  let packReview: PackReview | null = null;
  const packPopup = await api.ui.registerPersistentPopup({
    id: "zestaw",
    title: `${TITLE}: zestaw z pluginu`,
    createContent: () =>
      createPackContent(api, {
        review: () => {
          // Bez nowego zestawu okno (np. przywrócone po przeładowaniu) porównuje wprost.
          const mode = packMode === "update" && packPending() ? "update" : "compare";
          const base = mode === "update" ? (packState()?.data ?? null) : null;
          packReview = { mode, plugin: PACK.plugin, changes: packChanges(base, mineData(), PACK.data) };
          return packReview;
        },
        placeName,
        apply: (ids) => writePack(packReview?.changes ?? [], (c) => ids.includes(c.id)),
        skip: () => markPack(),
        close: () => closePack(),
        later: () => closePack(),
      }),
    initialWidth: "min(600px, 94vw)",
    initialHeight: "min(680px, 86vh)",
  });
  const closePack = () => {
    packQuiet = true;
    packPopup.setPinned(false);
    packPopup.close();
    packQuiet = false;
  };
  const openPack = (mode: PackReview["mode"]) => {
    packToast?.dismiss();
    packToast = undefined;
    packMode = mode;
    if (packPopup.isOpen) closePack();
    // Przypięte: nieprzypięte okno klient zamyka kliknięciem obok niego.
    void packPopup.open().then(() => {
      if (mode === "update") packPopup.setPinned(true);
    });
  };
  // Zamknięte krzyżykiem bez wyboru: przypomnienie, dane gracza bez zmian.
  packPopup.onClose(() => {
    if (packQuiet) return;
    packPopup.setPinned(false);
    if (!packPending()) return;
    packToast = api.notifications.show({
      title: "Atlas domen: nowy zestaw danych",
      text: "Okno zamknęło się bez wyboru, więc Twoje dane są bez zmian. Pokaże się znowu przy następnym uruchomieniu albo w opcjach Atlasu.",
      sticky: true,
      actions: [{ label: "Pokaż zmiany", primary: true, onClick: () => openPack("update") }, { label: "Później" }],
    });
  });
  cleanups.push(() => packToast?.dismiss());
  if (packPending()) {
    const state = packState();
    const changes = packChanges(state?.data ?? null, mineData(), PACK.data);
    // Nic do pokazania albo gracz bez danych: zestaw wchodzi bez pytania.
    if (!changes.length) markPack();
    else if (!state && !hasData(mineData())) writePack(changes, (c) => c.take);
    else {
      const t = setTimeout(() => openPack("update"), 1500);
      cleanups.push(() => clearTimeout(t));
    }
  }

  // ---------- ustawienia ----------
  const settingsPopup = await api.ui.registerPersistentPopup({
    id: "ustawienia",
    title: `${TITLE}: ustawienia`,
    createContent: () =>
      createSettingsContent(api, {
        get: () => settings,
        set: (next) => {
          const placeChanged = next.button !== settings.button;
          const gpsChanged = next.gps !== settings.gps;
          settings = sanitize(next);
          api.storage.global.set(KEY_SETTINGS, settings);
          view?.setDisplay(settings);
          if (placeChanged) placeButton();
          if (gpsChanged) view?.updateGps();
          placer.update();
        },
        measure: () => measure(document),
        backup: () => buildBackup((k) => api.storage.global.get<unknown>(k, undefined), VERSION, new Date()),
        restore: (b: Backup) => {
          // Import zastępuje dane: klucz nieobecny w pliku wraca do domyślnego.
          for (const k of BACKUP_KEYS) {
            if (b.data[k] !== undefined) api.storage.global.set(k, b.data[k]);
            else api.storage.global.remove(k);
          }
          // Ustawienia od razu, potem kalibracje i atlas zbudowany od nowa z pamięci.
          settings = sanitize(api.storage.global.get(KEY_SETTINGS, {}));
          api.storage.global.set(KEY_SETTINGS, settings);
          placeButton();
          placer.update();
          view?.setDisplay(settings);
          // Najpierw miejsca (z nich liczą się kotwice przystanków), potem kalibracje.
          view?.reload();
          gps?.reload();
          return settings;
        },
        counts: () => clearCounts((k) => api.storage.global.get<unknown>(k, undefined)),
        clear: (ids: ClearId[]) => {
          clearGroups(ids, (k, v) => api.storage.global.set(k, v));
          view?.reload();
          gps?.reload();
        },
        openAtlas,
        pack: () => (packSize ? { size: packSize, plugin: PACK.plugin, pending: packPending() } : null),
        openPack,
      }),
    initialWidth: "min(460px, 94vw)",
    initialHeight: "content",
  });
  // Menu → Wtyczki → Atlas domen otwiera ustawienia (atlas ma własny przycisk).
  api.ui.addPopupMenuEntry(TITLE, () => void settingsPopup.open());

  // Prawy przycisk na lokacji mapy klienta (sekcja Pluginy).
  const openThen = (fn: () => void) => {
    if (popup.isOpen) fn();
    else
      void popup.open().then(() => {
        view?.root.focus();
        syncButtons();
        fn();
      });
  };
  api.map.addRoomMenuEntry("Atlas: pokaż na atlasie", (roomId) => {
    if (!settings.gps) return;
    openThen(() => view?.showRoom(roomId));
  });
  api.map.addRoomMenuEntry("Atlas: przypisz obszar", (roomId) => {
    if (!settings.gps) return;
    const area = gps?.areaOf(roomId);
    if (area) openThen(() => view?.editArea(area));
  });
  api.map.addRoomMenuEntry("Atlas: punkt kontrolny tutaj", (roomId) => {
    if (!settings.gps) return;
    // Mapa klienta staje w tej lokacji (lokalnie, nic nie idzie do gry).
    if (!gps?.visit(roomId)) return;
    openThen(() => view?.calibrate());
  });

  api.aliases.register(/^\/atlas$/i, () => {
    toggle();
    return true;
  });
  api.keys.register({ id: "atlas-domen.toggle", label: "Atlas domen: pokaż / ukryj", onPress: toggle });

  return {
    // Nazwa i wersja wpisane wprost: katalog odczytuje PluginInfo z kodu i nie rozumie zmiennych.
    name: "Atlas domen",
    // Wpisane wprost (nie VERSION): katalog odczytuje wersję z PluginInfo.
    version: "1.0.0",
    description: "Mapy Ishtar i Starego Świata z połączeniami statków i dyliżansów oraz GPS.",
  };
}

export async function destroy(): Promise<void> {
  for (const fn of cleanups) fn();
  cleanups = [];
  gps?.dispose();
  gps = undefined;
  view?.dispose();
  view = undefined;
  document.getElementById(STYLE_ID)?.remove();
}
