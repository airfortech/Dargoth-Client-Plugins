// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { sanitizeConfig } from "../src/model";
import { createPanel } from "../src/panel";
import { createStore } from "../src/store";

function setup(raw: unknown) {
  let saved: unknown = raw;
  const store = createStore({ get: () => saved, set: (_k, v) => (saved = v) });
  const run = vi.fn();
  const open = vi.fn();
  const edit = vi.fn();
  const menu = vi.fn();
  const panel = createPanel(document, store, { runCommand: run, toggleCategory: open, isCategoryOpen: () => false, editButton: edit, buttonMenu: menu });
  return { store, run, open, edit, menu, panel, root: () => document.getElementById("przyciski-plus-panel")! };
}
const cfg = {
  settings: { mode: "browser", anchor: 3, offX: 10, offY: 20, orientation: "vertical", maxSize: 50, maxUnit: "%" },
  buttons: [
    { id: "a", label: "Look", kind: "command", command: "  ob  " },
    { id: "b", label: "Puste", kind: "command", command: "   " },
    { id: "c", label: "Brak", kind: "category", categoryId: "nie-ma" },
    { id: "d", label: "Ziola", kind: "category", categoryId: "k1" },
  ],
  categories: [{ id: "k1", title: "Ziola", sections: [] }],
};

afterEach(() => (document.body.innerHTML = "", document.head.innerHTML = ""));

describe("panel", () => {
  it("renderuje przyciski ze stylem z panelStyle", () => {
    const { root } = setup(cfg);
    expect(root().querySelectorAll("button.pp-btn").length).toBe(4);
    expect(root().style.right).toBe("10px");
    expect(root().style.bottom).toBe("20px");
    expect(root().style.height).toBe(`${Math.round(window.innerHeight / 2)}px`);
  });
  it("klik komendy wysyła przyciętą komendę, pustej nie", () => {
    const { root, run } = setup(cfg);
    const [a, b] = Array.from(root().querySelectorAll("button"));
    a.click();
    b.click();
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith("ob");
  });
  it("kategoria nieistniejąca jest disabled, istniejąca otwiera okno", () => {
    const { root, open } = setup(cfg);
    const btns = root().querySelectorAll("button");
    expect(btns[2].disabled).toBe(true);
    btns[3].click();
    expect(open).toHaveBeenCalledWith("k1", "d");
  });
  it("tryb edycji: ✎ otwiera formularz przycisku, klik w przycisk kategorii otwiera okienko, komendy nie wysyła", () => {
    const { root, store, edit, open, run } = setup(cfg);
    store.setEditMode(true);
    const pen = root().querySelector<HTMLElement>('.pp-btn[data-id="a"] .pp-pen')!;
    pen.click();
    expect(edit).toHaveBeenCalledWith({ kind: "main", id: "a" });
    expect(run).not.toHaveBeenCalled();
    root().querySelector<HTMLButtonElement>('.pp-btn[data-id="d"]')!.click();
    expect(open).toHaveBeenCalledWith("k1", "d");
  });
  it("tryb edycji: „+ Przycisk” dodaje przycisk i otwiera jego formularz, „Gotowe” kończy edycję", () => {
    const { root, store, edit } = setup(cfg);
    store.setEditMode(true);
    const tool = (t: string) => Array.from(root().querySelectorAll<HTMLButtonElement>(".pp-toolbar button")).find((b) => b.textContent === t)!;
    tool("+ Przycisk").click();
    const added = store.get().buttons.at(-1)!;
    expect(store.get().buttons.length).toBe(5);
    expect(edit).toHaveBeenCalledWith({ kind: "main", id: added.id });
    tool("Gotowe").click();
    expect(store.editMode).toBe(false);
  });
  it("pasek narzędzi mieści się w oknie przeglądarki: przesuwa się w lewo, a za szeroki zawija się", () => {
    const vw = vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(400);
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("pp-toolbar")) {
        const left = 300 + (parseFloat(this.style.left) || -4) + 4;
        return { left, right: left + 200, top: 50, bottom: 80, width: 200, height: 30, x: left, y: 50, toJSON() {} } as DOMRect;
      }
      return { left: 300, right: 360, top: 100, bottom: 400, width: 60, height: 300, x: 300, y: 100, toJSON() {} } as DOMRect;
    });
    const { root, store } = setup(cfg);
    store.setEditMode(true);
    const bar = root().querySelector<HTMLElement>(".pp-toolbar")!;
    // prawa krawędź 500 > 396: przesunięcie o 104 px w lewo od domyślnego -4 px
    expect(bar.style.left).toBe("-108px");
    expect(bar.style.maxWidth).toBe("392px");
    rect.mockRestore();
    vw.mockRestore();
  });
  it("pasek narzędzi: nad ramką, pod nią albo w środku, zależnie od miejsca w oknie", () => {
    const vh = vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(900);
    let box = { top: 300, bottom: 600 };
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const b = this.classList.contains("pp-toolbar") ? { top: 0, bottom: 26 } : box;
      return { left: 0, right: 50, width: 50, height: b.bottom - b.top, x: 0, y: b.top, ...b, toJSON() {} } as DOMRect;
    });
    const { root, store } = setup(cfg);
    const cls = () => ["pp-below", "pp-inside"].filter((c) => root().querySelector(".pp-toolbar")!.classList.contains(c));
    store.setEditMode(true);
    expect(cls()).toEqual([]);
    box = { top: 0, bottom: 600 };
    store.update((c) => c);
    expect(cls()).toEqual(["pp-below"]);
    box = { top: 0, bottom: 892 };
    store.update((c) => c);
    expect(cls()).toEqual(["pp-inside"]);
    rect.mockRestore();
    vh.mockRestore();
  });
  it("pasek narzędzi odsuwa się od uchwytu rozmiaru, gdy są po tej samej stronie ramki", () => {
    // pionowo, kotwica u góry: uchwyt na dole (pp-end); panel przy górnej krawędzi, więc pasek pod ramką
    const { root, store } = setup({ ...cfg, settings: { ...cfg.settings, anchor: 7 } });
    store.setEditMode(true);
    const bar = root().querySelector(".pp-toolbar")!;
    expect(root().querySelector(".pp-grip")!.classList.contains("pp-end")).toBe(true);
    expect(bar.classList.contains("pp-below")).toBe(true);
    expect(bar.classList.contains("pp-clear-grip")).toBe(true);
    // poziomo uchwyt jest z boku: pasek się nie odsuwa
    store.update((c) => ({ ...c, settings: { ...c.settings, orientation: "horizontal" } }));
    expect(root().querySelector(".pp-toolbar")!.classList.contains("pp-clear-grip")).toBe(false);
  });
  it("prawy klik na przycisku panelu otwiera menu (bez menu przeglądarki), także poza trybem edycji", () => {
    const { root, menu, run } = setup(cfg);
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 30, clientY: 40 });
    root().querySelector<HTMLButtonElement>('.pp-btn[data-id="a"]')!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(menu).toHaveBeenCalledWith({ kind: "main", id: "a" }, 30, 40);
    expect(run).not.toHaveBeenCalled();
  });
  it("przy oknie logowania klienta (body.auth-open) panel i okienka są ukryte", () => {
    const { root } = setup(cfg);
    const css = document.getElementById("przyciski-plus-style")!.textContent!.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/body\.auth-open #przyciski-plus-panel, body\.auth-open #przyciski-plus-popovers \{ visibility: hidden; \}/);
    expect(root().style.visibility).toBe(""); // styl na elemencie nie nadpisuje reguły
  });
  it("pasek trybu edycji: „Anuluj” cofa zmiany od wejścia w tryb edycji, „Gotowe” je zostawia", () => {
    const { root, store } = setup(cfg);
    store.setEditMode(true);
    const tools = () => Array.from(root().querySelectorAll<HTMLElement>(".pp-toolbar > *")).map((t) => t.textContent);
    expect(tools()).toEqual(["✥ Przesuń", "+ Przycisk", "Anuluj", "Gotowe"]);
    const tool = (t: string) => Array.from(root().querySelectorAll<HTMLButtonElement>(".pp-toolbar button")).find((b) => b.textContent === t)!;
    tool("+ Przycisk").click();
    expect(store.get().buttons).toHaveLength(5);
    tool("Anuluj").click();
    expect(store.editMode).toBe(false);
    expect(store.get().buttons.map((b) => b.id)).toEqual(["a", "b", "c", "d"]);
  });
  it("poza trybem edycji nie ma znaczków ✎", () => {
    const { root } = setup(cfg);
    expect(root().querySelector(".pp-pen")).toBeNull();
  });
  it("w trybie edycji klik nie wysyła, drop zmienia kolejność", () => {
    const { root, run, store } = setup(cfg);
    store.setEditMode(true);
    const btns = root().querySelectorAll("button.pp-btn");
    (btns[0] as HTMLButtonElement).click();
    expect(run).not.toHaveBeenCalled();
    btns[0].dispatchEvent(new Event("dragstart"));
    btns[2].dispatchEvent(new Event("drop", { bubbles: true }));
    expect(store.get().buttons.map((b) => b.id)).toEqual(["b", "c", "a", "d"]);
  });
  it("uchwyty trybu edycji leżą poza listą przycisków i nie zmieniają ich kolejności", () => {
    const { root, store } = setup(cfg);
    store.setEditMode(true);
    const kids = Array.from(root().children);
    expect(root().querySelector(".pp-toolbar .pp-move")).not.toBeNull();
    expect(root().querySelector(".pp-grip.pp-grip--y")).not.toBeNull(); // pionowo: zmiana wysokości
    expect(root().querySelector(".pp-grip")!.classList.contains("pp-start")).toBe(true); // kotwica na dole: uchwyt u góry
    expect(kids.filter((k) => k.classList.contains("pp-btn")).map((k) => (k as HTMLElement).dataset.id)).toEqual(["a", "b", "c", "d"]);
    store.setEditMode(false);
    expect(root().querySelector(".pp-toolbar")).toBeNull();
  });
  it("kolor przycisku i domyślny kolor trafiają do zmiennych CSS", () => {
    const { root } = setup({ ...cfg, settings: { ...cfg.settings, buttonColor: "#1f3fbf" }, buttons: [{ id: "x", label: "X", command: "a", color: "#b8a520" }, { id: "y", label: "Y", command: "b" }] });
    const [x, y] = Array.from(root().querySelectorAll<HTMLElement>(".pp-btn"));
    expect(x.style.getPropertyValue("--pp-bg")).toBe("#b8a520");
    expect(x.style.getPropertyValue("--pp-fg")).toBe("color-mix(in srgb, var(--pp-bg) 28%, #000)"); // ciemny tekst: przyciemniony żółty
    expect(y.style.getPropertyValue("--pp-bg")).toBe("#1f3fbf");
  });
  it("styl przycisków nadpisuje globalne `button { opacity: .75 }` klienta", () => {
    setup(cfg);
    const css = document.getElementById("przyciski-plus-style")!.textContent!.replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = (sel: string) => css.split("}").find((r) => r.trim().startsWith(sel))!;
    expect(rule("#przyciski-plus-panel .pp-btn {")).toMatch(/opacity:\s*1\b/);
    expect(rule("#przyciski-plus-popovers .pp-btn {")).toMatch(/opacity:\s*1\b/);
  });
  it("treść okienka kategorii leży wewnątrz ramki motywu (pas płyty jednakowy dookoła)", () => {
    setup(cfg);
    const css = document.getElementById("przyciski-plus-style")!.textContent!.replace(/\/\*[\s\S]*?\*\//g, "");
    const forged = css.split("}").find((r) => r.trim().startsWith("body.theme-forged") && r.includes(".pp-pop-body {"))!;
    expect(forged).toMatch(/margin:\s*0 5px 5px/);
    // inne motywy nie mają wewnętrznej ramki: treść bez odsunięcia
    const base = css.split("}").find((r) => r.trim().startsWith("#przyciski-plus-popovers .pp-pop-body {"))!;
    expect(base).not.toMatch(/margin/);
  });
  it("wszystkie przyciski, także kolorowe, mają obramowanie i tekst z motywu", () => {
    setup(cfg);
    const css = document.getElementById("przyciski-plus-style")!.textContent!.replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = css.split("}").find((r) => r.trim().startsWith("#przyciski-plus-panel .pp-btn {"))!;
    expect(rule).toMatch(/border:\s*1px solid var\(--popup-border-control/);
    expect(rule).not.toMatch(/--pp-bg[^;]*55%/); // obramowanie nie jest już liczone z koloru przycisku
    expect(rule).toMatch(/color:\s*var\(--pp-fg, var\(--popup-text-medium/);
  });
  it("przyciski w okienkach kategorii: obramowanie tylko po najechaniu; przyciski panelu bez zmian", () => {
    setup(cfg);
    const css = document.getElementById("przyciski-plus-style")!.textContent!.replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = css.split("}").map((r) => r.trim());
    const pop = rules.filter((r) => r.startsWith("#przyciski-plus-popovers .pp-btn {"));
    expect(pop.some((r) => /border-color:\s*transparent/.test(r))).toBe(true);
    const hover = rules.find((r) => r.startsWith("#przyciski-plus-popovers .pp-btn:hover {"))!;
    expect(hover).toMatch(/border-color:\s*var\(--control-rim-hover/);
    const panel = rules.filter((r) => r.startsWith("#przyciski-plus-panel .pp-btn {"));
    expect(panel.some((r) => /border-color:\s*transparent/.test(r))).toBe(false);
  });
  it("pusty panel poza edycją jest pusty", () => {
    const { root } = setup({});
    expect(root().children.length).toBe(0);
  });
  it("destroy sprząta, a ponowne createPanel nie dubluje", () => {
    const { panel, store } = setup(cfg);
    panel.destroy();
    expect(document.getElementById("przyciski-plus-panel")).toBeNull();
    expect(document.getElementById("przyciski-plus-style")).toBeNull();
    const acts = { runCommand() {}, toggleCategory() {}, isCategoryOpen: () => false, editButton() {} };
    createPanel(document, store, acts);
    createPanel(document, store, acts);
    expect(document.querySelectorAll("#przyciski-plus-panel").length).toBe(1);
    expect(document.querySelectorAll("#przyciski-plus-style").length).toBe(1);
  });
  it("store zapisuje przez sanitize", () => {
    const { store } = setup({});
    store.update((c) => ({ ...c, settings: { ...c.settings, maxSize: 99999, maxUnit: "px" } }));
    expect(store.get().settings.maxSize).toBe(6000);
    expect(sanitizeConfig(store.get())).toEqual(store.get());
  });
});
