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
  const panel = createPanel(document, store, { runCommand: run, toggleCategory: open, isCategoryOpen: () => false });
  return { store, run, open, panel, root: () => document.getElementById("przyciski-plus-panel")! };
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
  it("w trybie edycji klik nie wysyła, drop zmienia kolejność", () => {
    const { root, run, store } = setup(cfg);
    store.setEditMode(true);
    const btns = root().querySelectorAll("button.pp-btn");
    (btns[0] as HTMLButtonElement).click();
    expect(run).not.toHaveBeenCalled();
    btns[0].dispatchEvent(new Event("dragstart"));
    btns[2].dispatchEvent(new Event("drop"));
    expect(store.get().buttons.map((b) => b.id)).toEqual(["b", "c", "a", "d"]);
  });
  it("uchwyty trybu edycji leżą poza listą przycisków i nie zmieniają ich kolejności", () => {
    const { root, store } = setup(cfg);
    store.setEditMode(true);
    const kids = Array.from(root().children);
    expect(root().querySelector(".pp-handle")).not.toBeNull();
    expect(root().querySelector(".pp-grip.pp-grip--y")).not.toBeNull(); // pionowo: zmiana wysokości
    expect(root().querySelector(".pp-grip")!.classList.contains("pp-start")).toBe(true); // kotwica na dole: uchwyt u góry
    expect(kids.filter((k) => k.classList.contains("pp-btn")).map((k) => (k as HTMLElement).dataset.id)).toEqual(["a", "b", "c", "d"]);
    store.setEditMode(false);
    expect(root().querySelector(".pp-handle")).toBeNull();
  });
  it("kolor przycisku i domyślny kolor trafiają do zmiennych CSS", () => {
    const { root } = setup({ ...cfg, settings: { ...cfg.settings, buttonColor: "#1f3fbf" }, buttons: [{ id: "x", label: "X", command: "a", color: "#b8a520" }, { id: "y", label: "Y", command: "b" }] });
    const [x, y] = Array.from(root().querySelectorAll<HTMLElement>(".pp-btn"));
    expect(x.style.getPropertyValue("--pp-bg")).toBe("#b8a520");
    expect(x.style.getPropertyValue("--pp-fg")).toBe("#141210");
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
  it("pusty panel poza edycją jest pusty", () => {
    const { root } = setup({});
    expect(root().children.length).toBe(0);
  });
  it("destroy sprząta, a ponowne createPanel nie dubluje", () => {
    const { panel, store } = setup(cfg);
    panel.destroy();
    expect(document.getElementById("przyciski-plus-panel")).toBeNull();
    expect(document.getElementById("przyciski-plus-style")).toBeNull();
    const acts = { runCommand() {}, toggleCategory() {}, isCategoryOpen: () => false };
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
