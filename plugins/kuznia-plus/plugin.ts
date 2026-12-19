import type { PluginApi, PluginInfo } from "@arkadia/plugin-types";
import { HEADER_CSS } from "./src/headerCss";
import { installStyle, removeStyle, type StyleHost } from "./src/styleTag";
import { startWindowMenu } from "./src/windowMenu";
import { WINDOW_MENU_CSS } from "./src/windowMenuCss";

export const stableId = "kuznia-plus";

const STYLE_ID = "kuznia-plus-style";

// Styl trafia do strony przez `document` (PluginApi nie ma wstrzykiwania stylów).
let stopWindowMenu: (() => void) | undefined;

const host = (): StyleHost => document as unknown as StyleHost;

export async function init(_api: PluginApi): Promise<PluginInfo> {
  installStyle(host(), STYLE_ID, HEADER_CSS + WINDOW_MENU_CSS);
  stopWindowMenu = startWindowMenu(document);
  return {
    name: "Kuźnia+",
    version: "0.2.1",
    description: "Poprawki motywu Kuźnia: nagłówki okien w wąskich oknach, przyciski okna pod ⋯.",
  };
}

export async function destroy(): Promise<void> {
  stopWindowMenu?.();
  stopWindowMenu = undefined;
  removeStyle(host(), STYLE_ID);
}
