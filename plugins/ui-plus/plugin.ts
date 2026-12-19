import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { sanitize, sanitizeCollapsed, type Collapsed, type Settings } from "./src/settings";
import { createSettingsContent } from "./src/settingsWindow";
import { splitLineCss, watchSplitLineDrag } from "./src/splitLine";
import { installStyle, removeStyle, type StyleHost } from "./src/styleTag";

export const stableId = "ui-plus";

const VERSION = "0.2.0";
const STYLE_ID = "ui-plus-style";
const STORAGE_KEY = "ustawienia";
const COLLAPSED_KEY = "schowane";

let stopDragWatch: (() => void) | undefined;

// Style trafiają do strony przez `document` (PluginApi nie ma wstrzykiwania stylów).
const host = (): StyleHost => document as unknown as StyleHost;

export async function init(api: PluginApi): Promise<PluginInfo> {
  let settings: Settings = sanitize(api.storage.global.get(STORAGE_KEY, {}));
  let collapsed: Collapsed = sanitizeCollapsed(api.storage.global.get(COLLAPSED_KEY, {}), settings);
  let appliedCss = "";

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
    initialWidth: 400,
    initialHeight: "50vh",
    createContent: () =>
      createSettingsContent(api, {
        get: () => settings,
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
    description: "Opcjonalne poprawki interfejsu: separator przewijania (przesuwany na sam dół albo wyłączony) osobno w głównym oknie, walce, czacie i pozostałych oknach. Opcje w oknie UI+ (menu Wtyczki).",
  };
}

export async function destroy(): Promise<void> {
  stopDragWatch?.();
  stopDragWatch = undefined;
  removeStyle(host(), STYLE_ID);
}
