import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { footerTextCss } from "./src/footerText";
import { HEADER_CSS } from "./src/headerCss";
import { ACTION_BUTTON_CSS } from "./src/actionButtonCss";
import { SPLIT_PANE_CSS } from "./src/splitPaneCss";
import { sanitize, type Settings } from "./src/settings";
import { createSettingsContent } from "./src/settingsWindow";
import { installStyle, removeStyle, type StyleHost } from "./src/styleTag";
import { vitalsCss, vitalsOrder, vitalsPerRow, type FooterSettings } from "./src/vitals";
import { startWindowMenu } from "./src/windowMenu";
import { WINDOW_MENU_CSS } from "./src/windowMenuCss";

export const stableId = "forge-plus";

const VERSION = "0.6.1";
const STYLE_ID = "forge-plus-style";
const VITALS_STYLE_ID = "forge-plus-vitals";
const STORAGE_KEY = "ustawienia";
const CLIENT_POLL_MS = 2000;

let pollTimer: ReturnType<typeof setInterval> | undefined;
let stopWindowMenu: (() => void) | undefined;

// Style trafiają do strony przez `document` (PluginApi nie ma wstrzykiwania stylów).
const host = (): StyleHost => document as unknown as StyleHost;

export async function init(api: PluginApi): Promise<PluginInfo> {
  let settings: Settings = sanitize(api.storage.global.get(STORAGE_KEY, {}));
  let client: FooterSettings | null = null;
  const applied = { main: "", vitals: "" };

  const render = () => {
    const s = settings;

    const main =
      (s.fixNarrowHeaders ? HEADER_CSS : "") +
      (s.foldWindowButtons ? WINDOW_MENU_CSS : "") +
      (s.opaqueSplitPane ? SPLIT_PANE_CSS : "") +
      (s.fixActionButtons ? ACTION_BUTTON_CSS : "") +
      (s.tuneChips
        ? footerTextCss({ labelSize: s.chipsLabelSize, valueSize: s.chipsValueSize, lineHeight: s.chipsLineHeight, rowGap: s.chipsRowGap })
        : "");
    if (main !== applied.main) {
      applied.main = main;
      if (main) installStyle(host(), STYLE_ID, main);
      else removeStyle(host(), STYLE_ID);
    }

    if (s.foldWindowButtons && !stopWindowMenu) stopWindowMenu = startWindowMenu(document);
    if (!s.foldWindowButtons && stopWindowMenu) {
      stopWindowMenu();
      stopWindowMenu = undefined;
    }

    const vitals = s.compactVitals
      ? vitalsCss({
          perRow: s.vitalsPerRow > 0 ? s.vitalsPerRow : vitalsPerRow(client),
          order: s.vitalsClientOrder ? vitalsOrder(client) : undefined,
          valueSize: s.vitalsValueSize,
          nameSize: s.vitalsNameSize,
          lineHeight: s.vitalsLineHeight,
          rowGap: s.vitalsRowGap,
          columnGap: s.vitalsColumnGap,
        })
      : "";
    if (vitals !== applied.vitals) {
      applied.vitals = vitals;
      if (vitals) installStyle(host(), VITALS_STYLE_ID, vitals);
      else removeStyle(host(), VITALS_STYLE_ID);
    }
  };

  // Liczba statystyk w wierszu i kolejność paski biorą z ustawień klienta
  // (PluginApi nie ma zdarzenia ich zmiany, więc odczyt co 2 s).
  const readClient = async () => {
    client = (await api.settings.getUiSettings()) as unknown as FooterSettings;
    render();
  };
  await readClient();
  pollTimer = setInterval(() => void readClient().catch(() => {}), CLIENT_POLL_MS);

  const popup = await api.ui.registerPersistentPopup({
    id: "ustawienia",
    title: "Forge+",
    initialWidth: 520,
    initialHeight: "70vh",
    createContent: () =>
      createSettingsContent(api, {
        get: () => settings,
        set: (next) => {
          settings = next;
          api.storage.global.set(STORAGE_KEY, next);
          render();
        },
      }),
  });
  api.ui.addPopupMenuEntry("Forge+", () => (popup.isOpen ? popup.close() : void popup.open()));

  return {
    name: "Forge+",
    version: VERSION,
    description: "Poprawki motywu Kuźnia: nagłówki okien, przyciski okna pod ⋯, stan postaci i chipy w stopce. Opcje w oknie Forge+ (menu Wtyczki).",
  };
}

export async function destroy(): Promise<void> {
  clearInterval(pollTimer);
  pollTimer = undefined;
  stopWindowMenu?.();
  stopWindowMenu = undefined;
  removeStyle(host(), STYLE_ID);
  removeStyle(host(), VITALS_STYLE_ID);
}
