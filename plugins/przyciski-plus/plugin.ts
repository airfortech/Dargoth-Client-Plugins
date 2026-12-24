import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { createButtonEditor, type ButtonEditor } from "./src/buttonEditor";
import { buttonMenuItems, sectionMenuItems } from "./src/buttonMenu";
import { createCategoryPopovers, type CategoryPopovers } from "./src/categoryPopover";
import { createContextMenu } from "./src/contextMenu";
import { createEditorContent } from "./src/editorWindow";
import { measure } from "../../shared/placement";
import { EDITOR_CSS, EDITOR_STYLE_ID } from "./src/editorCss";
import { createPanel } from "./src/panel";
import { PANEL_ID, POPOVERS_ID } from "./src/panelCss";
import { createStore } from "./src/store";

export const stableId = "przyciski-plus";

const VERSION = "0.10.0";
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
  let editor: ButtonEditor | null = null;
  const editButton = (t: Parameters<ButtonEditor["open"]>[0]) => editor?.open(t);
  // Menu pod prawym kliknięciem na przyciskach (leży w warstwie okienek, nad panelem).
  const menu = createContextMenu(document, () => document.getElementById(POPOVERS_ID));
  let openSettings = () => {};
  const buttonMenu = (t: Parameters<ButtonEditor["open"]>[0], x: number, y: number) =>
    menu.show(x, y, buttonMenuItems(t, { store, edit: editButton, openSettings: () => openSettings() }));
  const sectionMenu = (catId: string, secId: string, x: number, y: number) =>
    menu.show(x, y, sectionMenuItems(catId, secId, { store, edit: editButton, openSettings: () => openSettings() }));
  const panel = createPanel(document, store, {
    runCommand: run,
    toggleCategory: (categoryId, buttonId) => popovers?.toggle(categoryId, buttonId),
    isCategoryOpen: (id) => popovers?.isOpen(id) ?? false,
    onLayout: () => {
      popovers?.reposition();
      editor?.reposition();
    },
    editButton,
    buttonMenu,
  });
  popovers = createCategoryPopovers(document, store, run, () => panel.refresh(), editButton, buttonMenu, sectionMenu);
  // Formularz przycisku leży w warstwie okienek kategorii (nad panelem).
  editor = createButtonEditor(api, document, store, () => document.getElementById(POPOVERS_ID));
  cleanup = [() => menu.destroy(), () => editor?.destroy(), () => popovers?.destroy(), () => panel.destroy(), () => editorStyle.remove()];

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
  openSettings = () => void popup.open();
  api.ui.addPopupMenuEntry("Przyciski+", () => (popup.isOpen ? popup.close() : void popup.open()));
  api.ui.addPopupMenuEntry("Tryb edycji przycisków", () => store.setEditMode(!store.editMode));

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
