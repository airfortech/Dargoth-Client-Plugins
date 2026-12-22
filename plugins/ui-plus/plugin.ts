import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { sanitize, sanitizeCollapsed, sanitizeFold, type FoldMode, type Collapsed, type Settings } from "./src/settings";
import { modalResizeCss, sanitizeSizes, startModalResize, type ModalSizes } from "./src/modalResize";
import { createSettingsContent } from "./src/settingsWindow";
import { splitLineCss, watchSplitLineDrag } from "./src/splitLine";
import { collapsedStack, mainAnchor, startModalCollapse } from "./src/modalCollapse";
import { clampFade, FADE_DEFAULT, modalCollapseCss, modalFadeCss } from "./src/modalCollapseCss";
import { startWindowMenu } from "./src/windowMenu";
import { windowMenuCss } from "./src/windowMenuCss";
import { installStyle, removeStyle, type StyleHost } from "./src/styleTag";

export const stableId = "ui-plus";

const VERSION = "0.8.0";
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
  let fold: FoldMode = sanitizeFold(api.storage.global.get<unknown>(FOLD_KEY, "off"));
  let keepClose = api.storage.global.get<unknown>(KEEP_CLOSE_KEY, false) === true;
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
  let collapse = api.storage.global.get<unknown>(COLLAPSE_KEY, false) === true;
  const storedFade = api.storage.global.get<{ enabled?: unknown; opacity?: unknown }>(FADE_KEY, {});
  let fade = storedFade?.enabled === true;
  let fadeOpacity = storedFade?.opacity === undefined ? FADE_DEFAULT : clampFade(storedFade.opacity);
  const faded: Record<string, boolean> = { ...api.storage.global.get<Record<string, boolean>>(FADED_KEY, {}) };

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
        getResize: () => resize,
        setResize: (next) => {
          resize = next;
          api.storage.global.set(RESIZE_KEY, next);
          applyResize();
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
    version: VERSION,
    description: "Opcjonalne poprawki interfejsu: separator przewijania (osobno w głównym oknie, walce, czacie i pozostałych oknach) zawijanie toolbara okien, zwijanie i przezroczystość dużych okien oraz ręczna zmiana ich rozmiaru. Opcje w oknie UI+ (menu Wtyczki).",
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
