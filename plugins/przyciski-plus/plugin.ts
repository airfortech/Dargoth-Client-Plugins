import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { createCategoryPopovers, type CategoryPopovers } from "./src/categoryPopover";
import { createEditorContent } from "./src/editorWindow";
import { measure } from "../../shared/placement";
import { EDITOR_CSS, EDITOR_STYLE_ID } from "./src/editorCss";
import { createPanel } from "./src/panel";
import { PANEL_ID } from "./src/panelCss";
import { createStore } from "./src/store";

export const stableId = "przyciski-plus";

const VERSION = "0.5.3";
let cleanup: Array<() => void> = [];

export async function init(api: PluginApi): Promise<PluginInfo> {
  await destroy();
  const store = createStore(api.storage.global as never);
  const run = (cmd: string) => void api.command.send(cmd);
  document.getElementById(EDITOR_STYLE_ID)?.remove();
  const editorStyle = document.createElement("style");
  editorStyle.id = EDITOR_STYLE_ID;
  editorStyle.textContent = EDITOR_CSS;
  document.head.appendChild(editorStyle);

  let popovers: CategoryPopovers | null = null;
  const panel = createPanel(document, store, {
    runCommand: run,
    toggleCategory: (categoryId, buttonId) => popovers?.toggle(categoryId, buttonId),
    isCategoryOpen: (id) => popovers?.isOpen(id) ?? false,
    onLayout: () => popovers?.reposition(),
  });
  popovers = createCategoryPopovers(document, store, run, () => panel.refresh());
  cleanup = [() => popovers?.destroy(), () => panel.destroy(), () => editorStyle.remove()];

  const popup = await api.ui.registerPersistentPopup({
    id: "ustawienia",
    title: "Przyciski+",
    initialWidth: 620,
    initialHeight: "75vh",
    createContent: () =>
      createEditorContent(api, store, {
        measure: () => measure(document),
        panelRect: () => {
          const r = document.getElementById(PANEL_ID)?.getBoundingClientRect();
          return r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
        },
      }),
  });
  api.ui.addPopupMenuEntry("Przyciski+", () => (popup.isOpen ? popup.close() : void popup.open()));

  return {
    name: "Przyciski+",
    version: VERSION,
    description: "Własne przyciski: komendy, aliasy i kategorie w okienkach. Ustawienia w oknie Przyciski+ (menu Wtyczki).",
  };
}

export async function destroy(): Promise<void> {
  cleanup.forEach((fn) => fn());
  cleanup = [];
}
