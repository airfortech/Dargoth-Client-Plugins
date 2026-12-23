// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NOT_COLLAPSED, type Collapsed, type Settings } from "../src/settings";
import { COLLAPSE_BELOW_PX, shouldCollapse, splitLineCss, watchSplitLineDrag } from "../src/splitLine";

/** Selektory z CSS (bez komentarzy), do sprawdzenia, że celują w elementy klienta po id. */
function selectors(css: string): string[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim());
}

const S = (o: Partial<Settings> = {}): Settings => ({ main: "default", combat: "default", chat: "default", other: "default", ...o });
const C = (o: Partial<Collapsed> = {}): Collapsed => ({ ...NOT_COLLAPSED, ...o });

describe("splitLineCss", () => {
  it("bez opcji nic nie zmienia", () => {
    expect(splitLineCss(S(), C())).toBe("");
  });

  it("schowanie bez trybu „na sam dół” nic nie robi", () => {
    expect(splitLineCss(S(), C({ main: true }))).toBe("");
  });

  it("wyłączony separator głównego okna chowa cały panel", () => {
    const css = splitLineCss(S({ main: "off" }), C());
    expect(css).toMatch(/#split-bottom\s*\{\s*display:\s*none\s*!important/);
    expect(css).not.toContain("popup-split");
  });

  it("każde okno poboczne ma własny selektor, bez wpływu na pozostałe", () => {
    const combat = splitLineCss(S({ combat: "off" }), C());
    expect(combat).toContain(".combat-popup__messages > .popup-split-bottom");
    expect(combat).not.toContain("chat-popup");
    expect(combat).not.toContain("#split-bottom");
    const chat = splitLineCss(S({ chat: "off" }), C());
    expect(chat).toContain(".chat-popup__messages > .popup-split-bottom");
    expect(chat).not.toContain("combat-popup");
    const other = splitLineCss(S({ other: "off" }), C());
    expect(other).toContain(":not(.combat-popup__messages > *, .chat-popup__messages > *)");
  });

  it("schowany panel jest niewidoczny, a uchwyt zostaje widoczny i nie zmienia wysokości panelu", () => {
    const css = splitLineCss(S({ chat: "toBottom" }), C({ chat: true }));
    expect(css).toMatch(/\.chat-popup__messages > \.popup-split-bottom\s*\{\s*visibility:\s*hidden/);
    expect(css).toMatch(/> \.popup-split-handle\s*\{[^}]*visibility:\s*visible/);
    expect(css).not.toMatch(/height/);
  });

  it("wyłączenie i schowanie dotyczą różnych okien jednocześnie", () => {
    const css = splitLineCss(S({ main: "off", combat: "toBottom" }), C({ combat: true }));
    expect(css).toContain("display: none");
    expect(css).toContain("visibility: hidden");
  });

  it("selektory zaczynają się od body (przebijają regułę klienta) i nie dodają klas do elementów klienta", () => {
    const all = splitLineCss(S({ main: "off", combat: "toBottom", chat: "toBottom", other: "toBottom" }), C({ combat: true, chat: true, other: true }));
    for (const sel of selectors(all)) expect(sel.startsWith("body ")).toBe(true);
  });
});

describe("shouldCollapse", () => {
  it("chowa tuż przy dolnej krawędzi, nie wyżej", () => {
    expect(shouldCollapse(0)).toBe(true);
    expect(shouldCollapse(-10)).toBe(true);
    expect(shouldCollapse(COLLAPSE_BELOW_PX - 1)).toBe(true);
    expect(shouldCollapse(COLLAPSE_BELOW_PX)).toBe(false);
    expect(shouldCollapse(60)).toBe(false);
  });
});

describe("watchSplitLineDrag", () => {
  const BOTTOM = 600;
  let events: Array<[string, boolean]>;
  let modes: Settings;
  let collapsed: Collapsed;
  let stop: () => void;

  const mouse = (type: string, target: Element | Document, clientY = 0) =>
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientY }));
  const el = (id: string) => document.getElementById(id)!;
  const rect = (id: string) => (el(id).getBoundingClientRect = () => ({ bottom: BOTTOM }) as DOMRect);

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="main_text_output_msg_wrapper"><div id="split-bottom"><div id="split-handle"></div></div></div>
      <div id="combat" class="combat-popup__messages"><div class="popup-split-bottom"><div class="popup-split-handle" id="combat-h"></div></div></div>
      <div id="chat" class="chat-popup__messages"><div class="popup-split-bottom"><div class="popup-split-handle" id="chat-h"></div></div></div>
      <div id="plug" class="plugin-list"><div class="popup-split-bottom"><div class="popup-split-handle" id="plug-h"></div></div></div>
      <button id="other"></button>`;
    for (const id of ["main_text_output_msg_wrapper", "combat", "chat", "plug"]) rect(id);
    modes = { main: "toBottom", combat: "toBottom", chat: "toBottom", other: "toBottom" };
    collapsed = { ...NOT_COLLAPSED };
    events = [];
    stop = watchSplitLineDrag(document, (k) => modes[k], (k) => collapsed[k], (k, c) => {
      collapsed[k] = c;
      events.push([k, c]);
    });
  });
  afterEach(() => stop());

  it("przeciągnięcie linii głównego okna na dół zgłasza schowanie, raz", () => {
    mouse("mousedown", el("split-handle"), 400);
    mouse("mousemove", document, 300);
    expect(events).toEqual([]);
    mouse("mousemove", document, BOTTOM - 5);
    mouse("mousemove", document, BOTTOM - 2);
    mouse("mouseup", document);
    expect(events).toEqual([["main", true]]);
  });

  it("rozpoznaje okno walki, czatu i pozostałe", () => {
    for (const [handle, key] of [["combat-h", "combat"], ["chat-h", "chat"], ["plug-h", "other"]] as const) {
      mouse("mousedown", el(handle), 400);
      mouse("mousemove", document, BOTTOM - 1);
      mouse("mouseup", document);
      expect(events.at(-1)).toEqual([key, true]);
    }
  });

  it("przeciągnięcie schowanej linii w górę zgłasza przywrócenie", () => {
    collapsed.chat = true;
    mouse("mousedown", el("chat-h"), BOTTOM - 1);
    mouse("mousemove", document, BOTTOM - 100);
    mouse("mouseup", document);
    expect(events).toEqual([["chat", false]]);
  });

  it("okno w innym trybie niż „na sam dół” jest ignorowane", () => {
    modes.combat = "default";
    mouse("mousedown", el("combat-h"), 400);
    mouse("mousemove", document, BOTTOM);
    mouse("mouseup", document);
    expect(events).toEqual([]);
  });

  it("ruch myszy bez chwycenia linii nic nie robi", () => {
    mouse("mousedown", el("other"), 400);
    mouse("mousemove", document, BOTTOM);
    expect(events).toEqual([]);
  });

  it("po puszczeniu przycisku ruch jest ignorowany", () => {
    mouse("mousedown", el("split-handle"), 400);
    mouse("mouseup", document);
    mouse("mousemove", document, BOTTOM);
    expect(events).toEqual([]);
  });

  it("po odpięciu nasłuchu nic się nie dzieje", () => {
    stop();
    mouse("mousedown", el("split-handle"), 400);
    mouse("mousemove", document, BOTTOM);
    expect(events).toEqual([]);
  });
});
