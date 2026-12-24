import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { downloadText, pickTextFile } from "../../shared/fileIo";
import { exportFileName } from "../../shared/settingsBackup";
import { footerTextCss } from "./src/footerText";
import { ACTION_BUTTON_CSS } from "./src/actionButtonCss";
import { LOGIN_CSS } from "./src/loginCss";
import { buildExport, KEYS, parseImport, sanitizeStored } from "./src/backup";
import { DEFAULTS, sanitize, type Settings } from "./src/settings";
import { createSettingsContent } from "./src/settingsWindow";
import { installStyle, removeStyle, type StyleHost } from "./src/styleTag";
import { startOwnVitals } from "./src/ownVitals";
import { vitalsCss, vitalsOrder, vitalsPerRow, type FooterSettings } from "./src/vitals";
import type { CharState } from "./src/vitalsModel";

export const stableId = "forge-plus";

const VERSION = "1.0.0";
const STYLE_ID = "forge-plus-style";
const VITALS_STYLE_ID = "forge-plus-vitals";
const STORAGE_KEY = "ustawienia";
const CLIENT_POLL_MS = 2000;

let pollTimer: ReturnType<typeof setInterval> | undefined;
let stopOwnVitals: (() => void) | undefined;
let stopGmcp: (() => void) | undefined;

// Style trafiają do strony przez `document` (PluginApi nie ma wstrzykiwania stylów).
const host = (): StyleHost => document as unknown as StyleHost;

export async function init(api: PluginApi): Promise<PluginInfo> {
  let settings: Settings = sanitize(api.storage.global.get(STORAGE_KEY, {}));
  let client: FooterSettings | null = null;
  const applied = { main: "", vitals: "" };
  // Stan postaci z gry (gra podaje tylko to, co się zmieniło, więc sklejamy) i forma z opcji postaci.
  const gmcp0 = api.gmcp.get() as { char?: { state?: CharState; options?: { form?: number } } };
  let charState: CharState = { ...(gmcp0?.char?.state ?? {}) };
  let charForm: number | undefined = gmcp0?.char?.options?.form;
  let ownVitals: ReturnType<typeof startOwnVitals> | undefined;

  const render = () => {
    const s = settings;
    const look = { nameSize: s.nameSize, valueSize: s.valueSize, lineHeight: s.lineHeight, rowGap: s.rowGap, columnGap: s.columnGap };

    const main =
      (s.fixActionButtons ? ACTION_BUTTON_CSS : "") +
      (s.hideOnLogin ? LOGIN_CSS : "") +
      (s.footer ? footerTextCss(look) : "");
    if (main !== applied.main) {
      applied.main = main;
      if (main) installStyle(host(), STYLE_ID, main);
      else removeStyle(host(), STYLE_ID);
    }

    const vitals = s.footer ? vitalsCss({ ...look, perRow: s.vitalsPerRow > 0 ? s.vitalsPerRow : vitalsPerRow(client) }) : "";
    if (vitals !== applied.vitals) {
      applied.vitals = vitals;
      if (vitals) installStyle(host(), VITALS_STYLE_ID, vitals);
      else removeStyle(host(), VITALS_STYLE_ID);
    }

    if (s.footer && !ownVitals) {
      ownVitals = startOwnVitals(document as unknown as Parameters<typeof startOwnVitals>[0], () => ({
        state: charState,
        form: charForm,
        order: vitalsOrder(client),
      }));
      stopOwnVitals = () => ownVitals?.stop();
    } else if (!s.footer && ownVitals) {
      ownVitals.stop();
      ownVitals = undefined;
      stopOwnVitals = undefined;
    } else ownVitals?.refresh();
  };

  const onState = (next: CharState) => {
    if (!next || typeof next !== "object") return;
    charState = { ...charState, ...next };
    ownVitals?.refresh();
  };
  const onOptions = (options: { form?: number }) => {
    if (!options || !("form" in options)) return;
    charForm = options.form;
    ownVitals?.refresh();
  };
  api.events.on("gmcp.char.state", onState);
  api.events.on("gmcp.char.options", onOptions);
  stopGmcp = () => {
    api.events.off("gmcp.char.state", onState);
    api.events.off("gmcp.char.options", onOptions);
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
        reset: () => {
          settings = { ...DEFAULTS };
          api.storage.global.set(STORAGE_KEY, settings);
          render();
        },
        exportSettings: () => {
          const now = new Date();
          const raw: Record<string, unknown> = {};
          for (const key of api.storage.global.keys()) raw[key] = api.storage.global.get(key);
          downloadText(document, exportFileName(stableId, now), buildExport(stableId, VERSION, raw, now));
        },
        importSettings: async () => {
          const text = await pickTextFile(document);
          if (text === null) return { ok: false, message: "" };
          const parsed = parseImport(text, stableId);
          if (!parsed.ok) return { ok: false, message: parsed.error };
          // Import zastępuje ustawienia: klucz nieobecny w pliku wraca do domyślnego.
          const stored = sanitizeStored(parsed.data);
          for (const key of Object.values(KEYS)) {
            if (key in stored) api.storage.global.set(key, stored[key]);
            else api.storage.global.remove(key);
          }
          settings = (stored[KEYS.settings] as Settings | undefined) ?? { ...DEFAULTS };
          render();
          return { ok: true, message: `Wczytano ustawienia z pliku (Forge+ ${parsed.pluginVersion}, ${parsed.exportedAt}).` };
        },
      }),
  });
  api.ui.addPopupMenuEntry("Forge+", () => (popup.isOpen ? popup.close() : void popup.open()));

  return {
    name: "Forge+",
    // Wpisane wprost (nie VERSION): katalog odczytuje wersję z PluginInfo.
    version: "1.0.0",
    description: "Poprawki motywu Forge i nowe stylowanie stopki.",
  };
}

export async function destroy(): Promise<void> {
  clearInterval(pollTimer);
  pollTimer = undefined;
  stopGmcp?.();
  stopGmcp = undefined;
  stopOwnVitals?.();
  stopOwnVitals = undefined;
  removeStyle(host(), STYLE_ID);
  removeStyle(host(), VITALS_STYLE_ID);
}
