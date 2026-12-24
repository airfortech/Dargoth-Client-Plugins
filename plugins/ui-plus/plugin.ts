import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { DEFAULT_COLLAPSE, DEFAULT_FOLD, DEFAULT_KEEP_CLOSE, DEFAULTS, sanitize, sanitizeCollapsed, sanitizeFold, type FoldMode, type Collapsed, type Settings } from "./src/settings";
import { buildExport, exportFileName, KEYS, parseImport, sanitizeStored } from "./src/backup";
import { downloadText, pickTextFile } from "./src/fileIo";
import { modalResizeCss, sanitizeSizes, startModalResize, type ModalSizes } from "./src/modalResize";
import { createSettingsContent } from "./src/settingsWindow";
import { splitLineCss, watchSplitLineDrag } from "./src/splitLine";
import { collapsedStack, mainAnchor, startModalCollapse } from "./src/modalCollapse";
import { clampFade, FADE_DEFAULT, modalCollapseCss, modalFadeCss } from "./src/modalCollapseCss";
import { startWindowMenu } from "./src/windowMenu";
import { windowMenuCss } from "./src/windowMenuCss";
import { installStyle, removeStyle, type StyleHost } from "./src/styleTag";

export const stableId = "ui-plus";

/** Ta sama wersja co w PluginInfo w init() (wpisana tam wprost dla katalogu). */
const VERSION = "1.0.0";
const STYLE_ID = "ui-plus-style";
const MENU_STYLE_ID = "ui-plus-window-menu";
const FOLD_KEY = "okna";
const KEEP_CLOSE_KEY = "oknaZamknij";
const COLLAPSE_STYLE_ID = "ui-plus-modal-collapse";
const COLLAPSE_KEY = "duzeOkna";
const FADE_KEY = "przezroczystosc";
const FADED_KEY = "przezroczyste";
const RESIZE_STYLE_ID = "ui-plus-modal-resize";
const RESIZE_KEY = "zmianaRozmiaru";
const SIZES_KEY = "rozmiaryOkien";
const STORAGE_KEY = "ustawienia";
const COLLAPSED_KEY = "schowane";

let stopDragWatch: (() => void) | undefined;
let stopModalCollapse: (() => void) | undefined;
let stopWindowMenu: (() => void) | undefined;
let stopModalResize: (() => void) | undefined;

// Style trafiają do strony przez `document` (PluginApi nie ma wstrzykiwania stylów).
const host = (): StyleHost => document as unknown as StyleHost;

export async function init(api: PluginApi): Promise<PluginInfo> {
  let settings: Settings = sanitize(api.storage.global.get(STORAGE_KEY, {}));
  let collapsed: Collapsed = sanitizeCollapsed(api.storage.global.get(COLLAPSED_KEY, {}), settings);
  let fold: FoldMode = sanitizeFold(api.storage.global.get<unknown>(FOLD_KEY, DEFAULT_FOLD));
  let keepClose = api.storage.global.get<unknown>(KEEP_CLOSE_KEY, DEFAULT_KEEP_CLOSE) !== false;
  let appliedCss = "";

  const applyFold = () => {
    if (fold !== "off") {
      installStyle(host(), MENU_STYLE_ID, windowMenuCss(fold, keepClose));
      stopWindowMenu ??= startWindowMenu(document);
    } else {
      stopWindowMenu?.();
      stopWindowMenu = undefined;
      removeStyle(host(), MENU_STYLE_ID);
    }
  };
  applyFold();

  // Przyciski w nagłówkach dużych okien: zwijanie i przezroczystość.
  let collapse = api.storage.global.get<unknown>(COLLAPSE_KEY, DEFAULT_COLLAPSE) !== false;
  const storedFade = api.storage.global.get<{ enabled?: unknown; opacity?: unknown }>(FADE_KEY, {});
  let fade = storedFade?.enabled === true;
  let fadeOpacity = storedFade?.opacity === undefined ? FADE_DEFAULT : clampFade(storedFade.opacity);
  let faded: Record<string, boolean> = { ...api.storage.global.get<Record<string, boolean>>(FADED_KEY, {}) };

  // Pasek zwiniętego okna jest w rogu okna głównego, które zmienia położenie
  // z układem strony, więc styl odświeżamy przy każdym przeglądzie okien.
  let toolsCss = "";
  const refreshToolsCss = () => {
    const css =
      (collapse ? modalCollapseCss(mainAnchor(document), collapsedStack(document)) : "") +
      (fade ? modalFadeCss(fadeOpacity) : "");
    if (css === toolsCss) return;
    toolsCss = css;
    if (css) installStyle(host(), COLLAPSE_STYLE_ID, css);
    else removeStyle(host(), COLLAPSE_STYLE_ID);
  };
  const applyModalTools = () => {
    if (collapse || fade) {
      refreshToolsCss();
      stopModalCollapse ??= startModalCollapse(
        document,
        () => ({
          collapse,
          fade,
          isFaded: (id) => faded[id] === true,
          setFaded: (id, on) => {
            faded[id] = on;
            api.storage.global.set(FADED_KEY, faded);
          },
        }),
        refreshToolsCss,
      );
    } else {
      stopModalCollapse?.();
      stopModalCollapse = undefined;
      toolsCss = "";
      removeStyle(host(), COLLAPSE_STYLE_ID);
    }
  };
  applyModalTools();

  // Ręczna zmiana rozmiaru dużych okien (domyślnie włączona); rozmiary są pamiętane osobno dla okien.
  let resize = api.storage.global.get<unknown>(RESIZE_KEY, true) !== false;
  let sizes: ModalSizes = sanitizeSizes(api.storage.global.get(SIZES_KEY, {}));
  const applyResize = () => {
    if (resize) {
      installStyle(host(), RESIZE_STYLE_ID, modalResizeCss(sizes));
      stopModalResize ??= startModalResize(
        document,
        () => sizes,
        (next, final) => {
          sizes = next;
          installStyle(host(), RESIZE_STYLE_ID, modalResizeCss(sizes));
          if (final) api.storage.global.set(SIZES_KEY, sizes);
        },
      );
    } else {
      stopModalResize?.();
      stopModalResize = undefined;
      removeStyle(host(), RESIZE_STYLE_ID);
    }
  };
  applyResize();

  const render = () => {
    const css = splitLineCss(settings, collapsed);
    if (css !== appliedCss) {
      appliedCss = css;
      if (css) installStyle(host(), STYLE_ID, css);
      else removeStyle(host(), STYLE_ID);
    }
  };

  const saveCollapsed = (next: Collapsed) => {
    collapsed = next;
    api.storage.global.set(COLLAPSED_KEY, next);
    render();
  };

  // Kopia ustawień do pliku: eksport bierze znane klucze z pamięci, import je zastępuje
  // (klucze nieobecne w pliku wracają do domyślnych) i od razu stosuje.
  const readStored = () => {
    const raw: Record<string, unknown> = {};
    for (const key of api.storage.global.keys()) raw[key] = api.storage.global.get(key);
    return sanitizeStored(raw);
  };
  const reload = (stored: Record<string, unknown>) => {
    settings = (stored[KEYS.split] as Settings | undefined) ?? { ...DEFAULTS };
    collapsed = sanitizeCollapsed(stored[KEYS.collapsed], settings);
    fold = (stored[KEYS.fold] as FoldMode | undefined) ?? DEFAULT_FOLD;
    keepClose = stored[KEYS.keepClose] !== false;
    collapse = stored[KEYS.collapse] !== false;
    const f = stored[KEYS.fade] as { enabled: boolean; opacity: number } | undefined;
    fade = f?.enabled === true;
    fadeOpacity = f?.opacity ?? FADE_DEFAULT;
    faded = { ...((stored[KEYS.faded] as Record<string, boolean> | undefined) ?? {}) };
    resize = stored[KEYS.resize] !== false;
    sizes = (stored[KEYS.sizes] as ModalSizes | undefined) ?? {};
    stopModalCollapse?.();
    stopModalCollapse = undefined;
    applyFold();
    applyModalTools();
    applyResize();
    render();
  };
  const exportSettings = () => {
    const now = new Date();
    downloadText(document, exportFileName(stableId, now), buildExport(stableId, VERSION, readStored(), now));
  };
  const importSettings = async (): Promise<{ ok: boolean; message: string }> => {
    const text = await pickTextFile(document);
    if (text === null) return { ok: false, message: "" };
    const parsed = parseImport(text, stableId);
    if (!parsed.ok) return { ok: false, message: parsed.error };
    for (const key of Object.values(KEYS)) {
      if (key in parsed.data) api.storage.global.set(key, parsed.data[key]);
      else api.storage.global.remove(key);
    }
    reload(parsed.data);
    return { ok: true, message: `Wczytano ustawienia z pliku (UI+ ${parsed.pluginVersion}, ${parsed.exportedAt}).` };
  };

  // Przeciąganie linii na dół obserwujemy zawsze; reaguje tylko w oknach w trybie „na sam dół”.
  stopDragWatch = watchSplitLineDrag(
    document as unknown as Parameters<typeof watchSplitLineDrag>[0],
    (key) => settings[key],
    (key) => collapsed[key],
    (key, value) => saveCollapsed({ ...collapsed, [key]: value }),
  );
  render();

  const popup = await api.ui.registerPersistentPopup({
    id: "ustawienia",
    title: "UI+",
    initialWidth: 640,
    initialHeight: "75vh",
    createContent: () =>
      createSettingsContent(api, {
        get: () => settings,
        getModalTools: () => ({ collapse, fade, opacity: fadeOpacity }),
        setModalTools: (next) => {
          collapse = next.collapse;
          fade = next.fade;
          fadeOpacity = clampFade(next.opacity);
          api.storage.global.set(COLLAPSE_KEY, collapse);
          api.storage.global.set(FADE_KEY, { enabled: fade, opacity: fadeOpacity });
          applyModalTools();
        },
        getKeepClose: () => keepClose,
        setKeepClose: (next) => {
          keepClose = next;
          api.storage.global.set(KEEP_CLOSE_KEY, next);
          applyFold();
        },
        getFold: () => fold,
        setFold: (next) => {
          fold = next;
          api.storage.global.set(FOLD_KEY, next);
          applyFold();
        },
        exportSettings,
        importSettings,
        getResize: () => resize,
        setResize: (next) => {
          resize = next;
          api.storage.global.set(RESIZE_KEY, next);
          applyResize();
        },
        resetAll: () => {
          for (const key of Object.values(KEYS)) api.storage.global.remove(key);
          reload({});
        },
        resetSizes: () => {
          sizes = {};
          api.storage.global.set(SIZES_KEY, sizes);
          applyResize();
        },
        set: (next) => {
          settings = next;
          api.storage.global.set(STORAGE_KEY, next);
          // Schowany bywa tylko panel okna w trybie „na sam dół”; zmiana trybu przywraca panel.
          saveCollapsed(sanitizeCollapsed(collapsed, next));
        },
      }),
  });
  api.ui.addPopupMenuEntry("UI+", () => (popup.isOpen ? popup.close() : void popup.open()));

  return {
    name: "UI+",
    // Wpisane wprost (nie VERSION): katalog odczytuje wersję z PluginInfo.
    version: "1.0.0",
    description: "Drobne usprawnienia w oknach klienta: separator przewijania, ikony nagłówka pod ⋯, zwijanie, przezroczystość i zmiana rozmiaru dużych okien. Ustawienia: Menu → Wtyczki → UI+.",
  };
}

export async function destroy(): Promise<void> {
  stopModalCollapse?.();
  stopModalCollapse = undefined;
  removeStyle(host(), COLLAPSE_STYLE_ID);
  stopWindowMenu?.();
  stopWindowMenu = undefined;
  removeStyle(host(), MENU_STYLE_ID);
  stopModalResize?.();
  stopModalResize = undefined;
  removeStyle(host(), RESIZE_STYLE_ID);
  stopDragWatch?.();
  stopDragWatch = undefined;
  removeStyle(host(), STYLE_ID);
}
