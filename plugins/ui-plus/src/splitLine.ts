/**
 * Separator przewijania: pozioma linia z panelem najnowszych linii, który
 * klient nakłada na dół okna po przewinięciu w górę.
 *
 * Główne okno gry ma #split-bottom, okna poboczne (walka, czat, okna pluginów)
 * wspólne `.popup-split-*`. Klient nie pozwala zjechać panelem poniżej 60 px,
 * więc dolnych kilku linii nie widać. Plugin nie ma dostępu do silnika, więc
 * działa tylko przez style i przez nasłuch przeciągania linii (nie zmienia
 * zachowania klienta, tylko je uzupełnia).
 */
import type { Collapsed, Mode, Settings, WindowKey } from "./settings";
import { WINDOW_KEYS } from "./settings";

const MAIN_WRAPPER_ID = "main_text_output_msg_wrapper";
const MAIN_HANDLE_ID = "split-handle";
const POPUP_HANDLE_CLASS = "popup-split-handle";
const POPUP_PANE_CLASS = "popup-split-bottom";
const COMBAT_SCROLLER = "combat-popup__messages";
const CHAT_SCROLLER = "chat-popup__messages";

/** Gdy linia jest bliżej dolnej krawędzi okna niż tyle px, panel się chowa. */
export const COLLAPSE_BELOW_PX = 30;

/** Selektor panelu (z `body`, żeby wygrać z regułą klienta) i jego uchwytu, dla każdego okna. */
const TARGETS: Record<WindowKey, { pane: string; handle: string }> = {
  main: { pane: "body #split-bottom", handle: "#split-handle" },
  combat: { pane: `body .${COMBAT_SCROLLER} > .${POPUP_PANE_CLASS}`, handle: `.${POPUP_HANDLE_CLASS}` },
  chat: { pane: `body .${CHAT_SCROLLER} > .${POPUP_PANE_CLASS}`, handle: `.${POPUP_HANDLE_CLASS}` },
  // Każdy inny panel poboczny niż walki i czatu.
  other: {
    pane: `body .${POPUP_PANE_CLASS}:not(.${COMBAT_SCROLLER} > *, .${CHAT_SCROLLER} > *)`,
    handle: `.${POPUP_HANDLE_CLASS}`,
  },
};

/** Wyłączony separator: panel i linia znikają, przewijanie jest zwykłe. */
function offCss(pane: string): string {
  return `${pane} { display: none !important; }\n`;
}

/**
 * Schowany panel: niewidoczny i nie łapie myszy (tekst pod nim jest widać i da
 * się go zaznaczyć), widoczna zostaje tylko cienka linia przy dolnej krawędzi
 * z powiększonym polem chwytu. Wysokości panelu nie ruszamy: klient ustawia ją
 * inline i zapisuje tę wartość jako preferowaną.
 */
function collapsedCss(pane: string, handle: string): string {
  return `${pane} { visibility: hidden; }
${pane} > ${handle} {
  visibility: visible;
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  margin: 0;
}
${pane} > ${handle}::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: -8px;
  bottom: -8px;
}
`;
}

/** Style do wstrzyknięcia; pusty, gdy plugin niczego nie zmienia. */
export function splitLineCss(settings: Settings, collapsed: Collapsed): string {
  let css = "";
  for (const key of WINDOW_KEYS) {
    const { pane, handle } = TARGETS[key];
    const mode: Mode = settings[key];
    if (mode === "off") css += offCss(pane);
    else if (mode === "toBottom" && collapsed[key]) css += collapsedCss(pane, handle);
  }
  return css;
}

/** Czy linia przeciągnięta na odległość `distanceFromBottom` od dołu okna ma schować panel. */
export function shouldCollapse(distanceFromBottom: number): boolean {
  return distanceFromBottom < COLLAPSE_BELOW_PX;
}

interface Box {
  getBoundingClientRect(): { bottom: number };
}
interface DragTarget {
  closest?: (selector: string) => DragTarget | null;
  id?: string;
  classList?: { contains(name: string): boolean };
  parentElement?: (DragTarget & Box) | null;
}
interface DragDocument {
  getElementById(id: string): Box | null;
  addEventListener(type: string, listener: (e: any) => void, options?: unknown): void;
  removeEventListener(type: string, listener: (e: any) => void, options?: unknown): void;
}

/** Które okno i który przewijany element ma uchwyt, za który gracz złapał (albo nic). */
function locate(doc: DragDocument, target: DragTarget | null): { key: WindowKey; scroller: Box } | null {
  if (!target?.closest) return null;
  const handle = target.closest(`#${MAIN_HANDLE_ID}, .${POPUP_HANDLE_CLASS}`);
  if (!handle) return null;
  if (handle.id === MAIN_HANDLE_ID) {
    const scroller = doc.getElementById(MAIN_WRAPPER_ID);
    return scroller ? { key: "main", scroller } : null;
  }
  const scroller = handle.closest?.(`.${POPUP_PANE_CLASS}`)?.parentElement;
  if (!scroller) return null;
  const key: WindowKey = scroller.classList?.contains(COMBAT_SCROLLER)
    ? "combat"
    : scroller.classList?.contains(CHAT_SCROLLER)
      ? "chat"
      : "other";
  return { key, scroller };
}

/**
 * Obserwuje przeciąganie linii (nie przejmuje go: silnik klienta robi swoje) i
 * zgłasza, gdy linia dotarła na sam dół okna (`true`) albo wróciła wyżej
 * (`false`). Reaguje tylko w oknach w trybie „na sam dół” i tylko na zmiany
 * względem stanu z początku przeciągania. Zwraca funkcję odpinającą nasłuch.
 */
export function watchSplitLineDrag(
  doc: DragDocument,
  getMode: (key: WindowKey) => Mode,
  getCollapsed: (key: WindowKey) => boolean,
  onChange: (key: WindowKey, collapsed: boolean) => void,
): () => void {
  let drag: { key: WindowKey; scroller: Box; state: boolean } | null = null;

  const move = (e: { clientY?: number; touches?: ArrayLike<{ clientY: number }> }) => {
    const y = e.touches?.[0]?.clientY ?? e.clientY;
    if (!drag || typeof y !== "number") return;
    const next = shouldCollapse(drag.scroller.getBoundingClientRect().bottom - y);
    if (next !== drag.state) {
      drag.state = next;
      onChange(drag.key, next);
    }
  };

  const end = () => {
    drag = null;
    doc.removeEventListener("mousemove", move);
    doc.removeEventListener("touchmove", move);
    doc.removeEventListener("mouseup", end);
    doc.removeEventListener("touchend", end);
  };

  const start = (e: { target: unknown }) => {
    end();
    const found = locate(doc, e.target as DragTarget | null);
    if (!found || getMode(found.key) !== "toBottom") return;
    drag = { ...found, state: getCollapsed(found.key) };
    doc.addEventListener("mousemove", move);
    doc.addEventListener("touchmove", move, { passive: true });
    doc.addEventListener("mouseup", end);
    doc.addEventListener("touchend", end);
  };

  doc.addEventListener("mousedown", start, true);
  doc.addEventListener("touchstart", start, { capture: true, passive: true });

  return () => {
    end();
    doc.removeEventListener("mousedown", start, true);
    doc.removeEventListener("touchstart", start, { capture: true });
  };
}
