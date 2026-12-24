// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../src/model";
import { contentRect, createCategoryPopovers, preferredSide, effectiveSide, expandRect, popoverLimits, popoverPosition } from "../src/categoryPopover";
import { createPanel } from "../src/panel";
import { createStore } from "../src/store";

const view = { left: 0, top: 0, width: 1000, height: 600 };

describe("popoverPosition", () => {
  const panel = { left: 10, top: 10, width: 400, height: 60 };
  const size = { width: 300, height: 200 };
  it("pod panelem, przy jego lewej krawędzi", () => {
    expect(popoverPosition(panel, size, view, "below", false, false)).toEqual({ left: 10, top: 76 });
  });
  it("nad panelem", () => {
    const low = { left: 10, top: 380, width: 400, height: 60 };
    expect(popoverPosition(low, size, view, "above", false, false)).toEqual({ left: 10, top: 174 });
  });
  it("z prawej i z lewej, przy górnej krawędzi panelu", () => {
    const col = { left: 400, top: 50, width: 90, height: 300 };
    expect(popoverPosition(col, size, view, "right", false, false)).toEqual({ left: 496, top: 50 });
    expect(popoverPosition(col, size, view, "left", false, false)).toEqual({ left: 94, top: 50 });
  });
  it("panel przy prawej (dolnej) krawędzi: okienko wyrównane do prawej (dolnej) krawędzi panelu", () => {
    const right = { left: 590, top: 10, width: 400, height: 60 };
    expect(popoverPosition(right, size, view, "below", true, false)).toEqual({ left: 690, top: 76 });
    const bottom = { left: 400, top: 300, width: 90, height: 290 };
    expect(popoverPosition(bottom, size, view, "left", false, true)).toEqual({ left: 94, top: 390 });
  });
  it("granice to okno gry: okienko dosunięte do jego krawędzi, nie do krawędzi przeglądarki", () => {
    const game = { left: 300, top: 20, width: 500, height: 400 };
    const p = popoverPosition({ left: 600, top: 30, width: 190, height: 200 }, size, game, "below", true, false);
    expect(p).toEqual({ left: 490, top: 216 }); // dół okna gry: 20 + 400 - 200 - 4
    const q = popoverPosition({ left: 310, top: 30, width: 190, height: 200 }, size, game, "left", false, false);
    expect(q.left).toBe(304); // lewa krawędź okna gry + margines
  });
  it("popoverLimits: okienko ma tyle miejsca, ile jest po wybranej stronie panelu", () => {
    const game = { left: 0, top: 0, width: 800, height: 500 };
    const panel = { left: 640, top: 10, width: 150, height: 200 };
    // z lewej: od lewej krawędzi okna (+4) do lewej krawędzi panelu (-6)
    expect(popoverLimits(game, panel, "left", false, false)).toEqual({ maxWidth: 560, maxHeight: 500 - 10 - 4 });
    const narrow = { left: 400, top: 10, width: 150, height: 200 };
    expect(popoverLimits(game, narrow, "left", false, false).maxWidth).toBe(390);
    expect(popoverLimits(game, narrow, "right", false, false).maxWidth).toBe(800 - 550 - 6 - 4);
    expect(popoverLimits(game, narrow, "below", false, false)).toEqual({ maxWidth: 800 - 400 - 4, maxHeight: 500 - 210 - 6 - 4 });
    expect(popoverLimits(game, { left: 10, top: 300, width: 300, height: 60 }, "above", false, false).maxHeight).toBe(300 - 6 - 4);
  });
  it("niskie okno gry: wysokość okienka liczona od górnej krawędzi panelu w dół, więc okienko nie jest podsuwane w górę", () => {
    const game = { left: 0, top: 5, width: 800, height: 370 };
    const panel = { left: 640, top: 12, width: 150, height: 200 };
    const lim = popoverLimits(game, panel, "left", false, false);
    expect(lim.maxHeight).toBe(5 + 370 - 12 - 4);
    const p = popoverPosition(panel, { width: 500, height: lim.maxHeight }, game, "left", false, false);
    expect(p.top).toBe(12);
    // wyrównanie do dołu panelu: od dolnej krawędzi panelu w górę
    expect(popoverLimits(game, panel, "right", false, true).maxHeight).toBe(212 - 5 - 4);
    // pod panelem wyrównanym do prawej: szerokość od prawej krawędzi panelu w lewo (najwyżej 560)
    expect(popoverLimits(game, { left: 100, top: 12, width: 200, height: 60 }, "below", true, false).maxWidth).toBe(300 - 4);
  });
  it("z lewej przy wąskim miejscu: okienko zwężone, prawą krawędzią przy panelu, bez nachodzenia", () => {
    const game = { left: 0, top: 0, width: 800, height: 500 };
    const panel = { left: 400, top: 10, width: 150, height: 200 };
    const lim = popoverLimits(game, panel, "left", true, false);
    const p = popoverPosition(panel, { width: lim.maxWidth, height: 300 }, game, "left", true, false);
    expect(p.left + lim.maxWidth).toBe(panel.left - 6);
  });
  it("effectiveSide: z boku nie ma miejsca po żadnej stronie (panel poziomo na całą szerokość): pod albo nad panelem", () => {
    const game = { left: 0, top: 0, width: 650, height: 600 };
    expect(effectiveSide(game, { left: 95, top: 13, width: 553, height: 35 }, "left")).toBe("below");
    expect(effectiveSide(game, { left: 95, top: 540, width: 553, height: 35 }, "right")).toBe("above");
  });
  it("effectiveSide: wybrana strona, a przeciwna tylko gdy po wybranej nie zmieści się nawet najwęższe okienko", () => {
    const game = { left: 0, top: 0, width: 800, height: 500 };
    expect(effectiveSide(game, { left: 400, top: 10, width: 150, height: 200 }, "left")).toBe("left");
    expect(effectiveSide(game, { left: 70, top: 10, width: 600, height: 40 }, "left")).toBe("right");
    expect(effectiveSide(game, { left: 10, top: 450, width: 600, height: 40 }, "below")).toBe("above");
    // brak miejsca po obu bokach: pod panelem (tam jest miejsce)
    expect(effectiveSide(game, { left: 60, top: 10, width: 680, height: 40 }, "left")).toBe("below");
    // nigdzie nie ma miejsca: zostaje wybrana
    expect(effectiveSide(game, { left: 60, top: 10, width: 680, height: 470 }, "left")).toBe("left");
  });
  it("górna krawędź okienka równo z górną krawędzią panelu, także gdy panel leży przy samej krawędzi okna", () => {
    const game = { left: 0, top: 0, width: 800, height: 500 };
    const panel = { left: 600, top: 1, width: 150, height: 200 };
    expect(popoverPosition(panel, { width: 300, height: 200 }, game, "left", false, false).top).toBe(1);
    const bottomPanel = { left: 600, top: 299, width: 150, height: 200 };
    expect(popoverPosition(bottomPanel, { width: 300, height: 100 }, game, "left", false, true).top).toBe(399);
    const leftPanel = { left: 2, top: 10, width: 400, height: 60 };
    expect(popoverPosition(leftPanel, { width: 300, height: 100 }, game, "below", false, false).left).toBe(2);
  });
  it("z ramką motywu: okienko podniesione o ramkę, żeby jego widoczna ramka była równo z przyciskami", () => {
    const game = { left: 0, top: 0, width: 800, height: 500 };
    const panel = { left: 600, top: 9, width: 150, height: 200 };
    const ex = expandRect(panel, 4);
    expect(ex).toEqual({ left: 596, top: 5, width: 158, height: 208 });
    const p = popoverPosition(ex, { width: 300, height: 200 }, game, "left", false, false);
    expect(p.top + 4).toBe(panel.top);
  });
  it("strona nie przeskakuje, gdy brak miejsca: okienko tylko mieści się w oknie", () => {
    const low = { left: 10, top: 500, width: 400, height: 60 };
    expect(popoverPosition(low, size, view, "below", false, false)).toEqual({ left: 10, top: 396 });
  });
});

describe("strona okienka z ustawień", () => {
  it("poziomo: pod panelem, a nad nim, gdy panel jest wyrównany do dołu; pionowo: strona z ustawień", () => {
    const base = { ...DEFAULT_SETTINGS, popupSide: "left" as const };
    expect(preferredSide({ ...base, orientation: "horizontal", anchor: 9 })).toBe("below");
    expect(preferredSide({ ...base, orientation: "horizontal", anchor: 4 })).toBe("below");
    expect(preferredSide({ ...base, orientation: "horizontal", anchor: 1 })).toBe("above");
    expect(preferredSide({ ...base, orientation: "vertical", anchor: 9 })).toBe("left");
  });
});

describe("okienko liczy od przycisków, nie od całej ramki", () => {
  const box = (l: number, t: number, w: number, h: number) => () => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h, x: l, y: t, toJSON() {} }) as DOMRect;
  it("ramka szersza od przycisków (układ poziomy wyrównany do prawej): obrys samych przycisków i przełącznika", () => {
    const root = document.createElement("div");
    root.getBoundingClientRect = box(0, 10, 1000, 300);
    const add = (cls: string, l: number, w: number) => {
      const b = document.createElement("button");
      b.className = cls;
      b.getBoundingClientRect = box(l, 10, w, 24);
      root.appendChild(b);
    };
    add("pp-btn", 800, 80);
    add("pp-btn", 884, 80);
    add("pp-toggle", 968, 22);
    const bar = document.createElement("div");
    bar.className = "pp-toolbar";
    bar.getBoundingClientRect = box(0, -30, 300, 22);
    root.appendChild(bar);
    expect(contentRect(root)).toEqual({ left: 800, top: 10, width: 190, height: 24 });
  });
  it("bez przycisków: cała ramka", () => {
    const root = document.createElement("div");
    root.getBoundingClientRect = box(5, 6, 70, 80);
    expect(contentRect(root)).toEqual({ left: 5, top: 6, width: 70, height: 80 });
  });
});

const raw = {
  buttons: [{ id: "b1", label: "Ziola", kind: "category", categoryId: "k1" }],
  categories: [{ id: "k1", title: "Ziola", sections: [{ id: "s1", title: "HP", buttons: [{ id: "x", label: "Chivasso", command: " echo hp ", color: "#2e7d32" }, { id: "y", label: "Puste", command: "" }] }] }],
};

function setup() {
  let saved: unknown = raw;
  const store = createStore({ get: () => saved, set: (_k, v) => (saved = v) });
  const run = vi.fn();
  let pops: ReturnType<typeof createCategoryPopovers> | null = null;
  const edit = vi.fn();
  const panel = createPanel(document, store, {
    runCommand: run,
    toggleCategory: (c, b) => pops?.toggle(c, b),
    isCategoryOpen: (c) => pops?.isOpen(c) ?? false,
    onLayout: () => pops?.reposition(),
    editButton: edit,
  });
  const menu = vi.fn();
  const secMenu = vi.fn();
  pops = createCategoryPopovers(document, store, run, () => panel.refresh(), edit, menu, secMenu);
  const mainBtn = () => document.querySelector<HTMLButtonElement>('#przyciski-plus-panel [data-id="b1"]')!;
  const pop = () => document.querySelector<HTMLElement>(".pp-pop");
  return { store, run, pops, panel, mainBtn, pop, edit, menu, secMenu };
}

afterEach(() => {
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

describe("okienka kategorii", () => {
  it("klik przycisku kategorii otwiera własne okienko; ponowny klik je zamyka", () => {
    const { mainBtn, pop } = setup();
    mainBtn().click();
    expect(pop()).not.toBeNull();
    expect(pop()!.querySelector(".pp-pop-title")!.textContent).toBe("Ziola");
    expect(mainBtn().getAttribute("aria-expanded")).toBe("true");
    mainBtn().click();
    expect(pop()).toBeNull();
    expect(mainBtn().getAttribute("aria-expanded")).toBe("false");
  });
  it("ukrycie przycisków zamyka okienko kategorii", () => {
    const { store, mainBtn, pop } = setup();
    mainBtn().click();
    expect(pop()).not.toBeNull();
    store.setHidden(true);
    expect(pop()).toBeNull();
  });
  it("klik przycisku w okienku wysyła komendę i nie zamyka okienka; pusta komenda nic nie robi", () => {
    const { mainBtn, pop, run } = setup();
    mainBtn().click();
    const [hp, empty] = Array.from(pop()!.querySelectorAll<HTMLButtonElement>(".pp-btn"));
    hp.click();
    empty.click();
    document.body.click(); // klik poza okienkiem
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith("echo hp");
    expect(pop()).not.toBeNull();
    expect(hp.style.getPropertyValue("--pp-bg")).toBe("#2e7d32");
  });
  it("okienko ma budowę okna klienta (ramka, nagłówek i tytuł z motywu), a treść przewija się pod nagłówkiem", () => {
    const { mainBtn, pop } = setup();
    mainBtn().click();
    const p = pop()!;
    expect(p.classList.contains("managed-panel")).toBe(true);
    expect(p.classList.contains("floating-panel")).toBe(true);
    const head = p.querySelector(":scope > .pp-pop-head")!;
    expect(head.classList.contains("managed-panel__header")).toBe(true);
    expect(head.querySelector(".managed-panel__title")!.textContent).toBe("Ziola");
    const body = p.querySelector(":scope > .pp-pop-body")!;
    expect(body.querySelectorAll(".pp-btn").length).toBe(2);
  });
  it("✕ zamyka okienko", () => {
    const { mainBtn, pop } = setup();
    mainBtn().click();
    pop()!.querySelector<HTMLButtonElement>(".pp-pop-close")!.click();
    expect(pop()).toBeNull();
  });
  it("usunięcie kategorii zamyka okienko, zmiana tytułu je odświeża", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.update((c) => ({ ...c, categories: c.categories.map((k) => ({ ...k, title: "Nowe" })) }));
    expect(pop()!.querySelector(".pp-pop-title")!.textContent).toBe("Nowe");
    store.update((c) => ({ ...c, categories: [] }));
    expect(pop()).toBeNull();
  });
  it("w trybie edycji klik nie wysyła, a przeciąganie zmienia kolejność w sekcji", () => {
    const { mainBtn, pop, run, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    const [a, b] = Array.from(pop()!.querySelectorAll<HTMLButtonElement>(".pp-btn"));
    a.click();
    expect(run).not.toHaveBeenCalled();
    a.dispatchEvent(new Event("dragstart"));
    b.dispatchEvent(new Event("drop", { bubbles: true }));
    expect(store.get().categories[0].sections[0].buttons.map((x) => x.id)).toEqual(["y", "x"]);
  });
  it("sekcje bez przycisków się nie pokazują", () => {
    const { mainBtn, pop, store } = setup();
    store.update((c) => ({ ...c, categories: c.categories.map((k) => ({ ...k, sections: [...k.sections, { id: "pusta", title: "Pusta", buttons: [] }] })) }));
    mainBtn().click();
    expect(Array.from(pop()!.querySelectorAll(".pp-pop-sec-title")).map((t) => t.textContent)).toEqual(["HP"]);
  });
  it("otwarcie drugiej kategorii zamyka pierwszą", () => {
    const { store, pops } = setup();
    store.update((c) => ({
      ...c,
      buttons: [...c.buttons, { id: "b2", label: "Drugie", kind: "category", command: "", categoryId: "k2", color: "", textTone: "" }],
      categories: [...c.categories, { id: "k2", title: "Drugie", sections: [] }],
    }));
    pops.toggle("k1", "b1");
    pops.toggle("k2", "b2");
    const pops2 = Array.from(document.querySelectorAll(".pp-pop .pp-pop-title")).map((t) => t.textContent);
    expect(pops2).toEqual(["Drugie"]);
    expect(pops.isOpen("k1")).toBe(false);
    expect(document.querySelector<HTMLElement>('#przyciski-plus-panel [data-id="b1"]')!.getAttribute("aria-expanded")).toBe("false");
  });
  it("tryb edycji: zmiana tytułu okienka i sekcji w polach tekstowych", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    const title = pop()!.querySelector<HTMLInputElement>(".pp-pop-head input.pp-pop-title-input")!;
    title.value = "Zielarstwo";
    title.dispatchEvent(new Event("change"));
    expect(store.get().categories[0].title).toBe("Zielarstwo");
    const sec = pop()!.querySelector<HTMLInputElement>(".pp-pop-sec input.pp-pop-sec-input")!;
    expect(sec.placeholder).toBe("Nazwa sekcji (opcjonalnie)");
    sec.value = "Życie";
    sec.dispatchEvent(new Event("change"));
    expect(store.get().categories[0].sections[0].title).toBe("Życie");
  });
  it("tryb edycji: + w sekcji dodaje przycisk i otwiera formularz, ✕ usuwa sekcję, „+ Sekcja” dodaje sekcję", () => {
    const { mainBtn, pop, store, edit } = setup();
    mainBtn().click();
    store.setEditMode(true);
    pop()!.querySelector<HTMLButtonElement>(".pp-pop-sec .pp-sec-add")!.click();
    const btns = store.get().categories[0].sections[0].buttons;
    expect(btns.length).toBe(3);
    expect(edit).toHaveBeenCalledWith({ kind: "cat", catId: "k1", secId: "s1", id: btns[2].id });
    Array.from(pop()!.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "+ Sekcja")!.click();
    expect(store.get().categories[0].sections.length).toBe(2);
    // nowa, pusta sekcja jest widoczna w trybie edycji
    expect(pop()!.querySelectorAll(".pp-pop-sec").length).toBe(2);
    pop()!.querySelectorAll<HTMLButtonElement>(".pp-pop-sec .pp-sec-del")[1].click();
    expect(store.get().categories[0].sections.length).toBe(1);
  });
  it("tryb edycji: ✎ na przycisku w okienku otwiera jego formularz", () => {
    const { mainBtn, pop, store, edit } = setup();
    mainBtn().click();
    store.setEditMode(true);
    pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="x"] .pp-pen')!.click();
    expect(edit).toHaveBeenCalledWith({ kind: "cat", catId: "k1", secId: "s1", id: "x" });
  });
  it("tryb edycji: przeciąganie do innej sekcji (na przycisk albo na pusty obszar sekcji)", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    Array.from(pop()!.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "+ Sekcja")!.click();
    const rows = () => pop()!.querySelectorAll<HTMLElement>(".pp-pop-row");
    pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="x"]')!.dispatchEvent(new Event("dragstart"));
    rows()[1].dispatchEvent(new Event("drop", { bubbles: true }));
    const secs = store.get().categories[0].sections;
    expect(secs[0].buttons.map((b) => b.id)).toEqual(["y"]);
    expect(secs[1].buttons.map((b) => b.id)).toEqual(["x"]);
    pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="y"]')!.dispatchEvent(new Event("dragstart"));
    pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="x"]')!.dispatchEvent(new Event("drop", { bubbles: true }));
    expect(store.get().categories[0].sections[1].buttons.map((b) => b.id)).toEqual(["y", "x"]);
  });
  it("zmiana motywu odświeża otwarte okienko (kolory tekstu liczone dla nowego motywu)", () => {
    const { mainBtn, pop, pops } = setup();
    mainBtn().click();
    const before = pop()!.querySelector(".pp-btn")!;
    document.body.className = "theme-inny";
    pops.reposition();
    expect(pop()!.querySelector(".pp-btn")).not.toBe(before);
  });
  it("prawy klik na przycisku w okienku otwiera menu z celem w sekcji", () => {
    const { mainBtn, pop, menu } = setup();
    mainBtn().click();
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 6 });
    pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="y"]')!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(menu).toHaveBeenCalledWith({ kind: "cat", catId: "k1", secId: "s1", id: "y" }, 5, 6);
  });
  it("tryb edycji: sekcję przenosi się za uchwyt ⠿, razem z przyciskami; przyciski dalej przeciąga się osobno", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    Array.from(pop()!.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "+ Sekcja")!.click();
    const ids = () => store.get().categories[0].sections.map((s) => s.id);
    const [first, second] = ids();
    const grips = () => pop()!.querySelectorAll<HTMLElement>(".pp-pop-sec .pp-sec-grip");
    const boxes = () => pop()!.querySelectorAll<HTMLElement>(".pp-pop-sec");
    expect(grips().length).toBe(2);
    expect(grips()[0].draggable).toBe(true);
    grips()[0].dispatchEvent(new Event("dragstart"));
    boxes()[1].dispatchEvent(new Event("drop", { bubbles: true }));
    expect(ids()).toEqual([second, first]);
    expect(store.get().categories[0].sections[1].buttons.map((b) => b.id)).toEqual(["x", "y"]);
    // upuszczenie przycisku na sekcję nie przenosi sekcji
    pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="x"]')!.dispatchEvent(new Event("dragstart"));
    boxes()[0].dispatchEvent(new Event("drop", { bubbles: true }));
    expect(ids()).toEqual([second, first]);
  });
  it("tryb edycji: przycisk z komendą przeciąga się z panelu do okienka i z okienka do panelu", () => {
    const { mainBtn, pop, store } = setup();
    store.update((c) => ({ ...c, buttons: [...c.buttons, { id: "m", label: "Mapa", kind: "command", command: "mapa", categoryId: "", color: "", textTone: "" }] }));
    mainBtn().click();
    store.setEditMode(true);
    const panelBtn = (id: string) => document.querySelector<HTMLElement>(`#przyciski-plus-panel [data-id="${id}"]`)!;
    const popBtn = (id: string) => pop()!.querySelector<HTMLElement>(`.pp-btn[data-btn-id="${id}"]`)!;
    // panel -> okienko: przed przyciskiem "y"
    panelBtn("m").dispatchEvent(new Event("dragstart"));
    const over = new Event("dragover", { bubbles: true, cancelable: true });
    popBtn("y").dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    popBtn("y").dispatchEvent(new Event("drop", { bubbles: true, cancelable: true }));
    expect(store.get().buttons.map((b) => b.id)).toEqual(["b1"]);
    expect(store.get().categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["x", "m", "y"]);
    // okienko -> panel: na przycisk kategorii (przed nim)
    popBtn("x").dispatchEvent(new Event("dragstart"));
    panelBtn("b1").dispatchEvent(new Event("drop", { bubbles: true, cancelable: true }));
    expect(store.get().buttons.map((b) => b.id)).toEqual(["x", "b1"]);
    expect(store.get().buttons[0]).toMatchObject({ kind: "command", command: " echo hp ", color: "#2e7d32" });
    // okienko -> pusty obszar panelu: na koniec
    popBtn("y").dispatchEvent(new Event("dragstart"));
    document.getElementById("przyciski-plus-panel")!.dispatchEvent(new Event("drop", { bubbles: true, cancelable: true }));
    expect(store.get().buttons.map((b) => b.id)).toEqual(["x", "b1", "y"]);
    expect(pop()).not.toBeNull(); // okienko zostaje otwarte
  });
  it("w czasie przeciągania puste miejsce ramki panelu przyjmuje upuszczenie (zwykle przepuszcza kliknięcia)", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    const root = document.getElementById("przyciski-plus-panel")!;
    expect(root.hasAttribute("data-drop")).toBe(false);
    pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="x"]')!.dispatchEvent(new Event("dragstart", { bubbles: true }));
    expect(root.hasAttribute("data-drop")).toBe(true);
    document.body.dispatchEvent(new Event("dragend", { bubbles: true }));
    expect(root.hasAttribute("data-drop")).toBe(false);
    const css = document.getElementById("przyciski-plus-style")!.textContent!.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/#przyciski-plus-panel\[data-drop\]\s*\{[^}]*pointer-events:\s*auto/);
  });
  it("tryb edycji: przycisk otwierający kategorię nie wchodzi do okienka", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    mainBtn().dispatchEvent(new Event("dragstart"));
    const btn = pop()!.querySelector<HTMLElement>('.pp-btn[data-btn-id="y"]')!;
    const over = new Event("dragover", { bubbles: true, cancelable: true });
    btn.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(false);
    btn.dispatchEvent(new Event("drop", { bubbles: true, cancelable: true }));
    pop()!.querySelector(".pp-pop-row")!.dispatchEvent(new Event("drop", { bubbles: true, cancelable: true }));
    expect(store.get().buttons.map((b) => b.id)).toEqual(["b1"]);
    expect(store.get().categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["x", "y"]);
  });
  it("podgląd miejsca: znacznik pokazuje, gdzie trafi przycisk; upuszczenie wstawia go tam", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    const popBtn = (id: string) => pop()!.querySelector<HTMLElement>(`.pp-btn[data-btn-id="${id}"]`)!;
    popBtn("y").getBoundingClientRect = () => ({ left: 100, top: 0, width: 50, height: 20, right: 150, bottom: 20, x: 100, y: 0, toJSON() {} }) as DOMRect;
    popBtn("x").dispatchEvent(new Event("dragstart"));
    popBtn("y").dispatchEvent(new MouseEvent("dragover", { bubbles: true, cancelable: true, clientX: 140, clientY: 5 }));
    const ph = pop()!.querySelector(".pp-ph")!;
    expect(ph).not.toBeNull();
    expect(ph.previousElementSibling).toBe(popBtn("y"));
    expect(popBtn("x").classList.contains("pp-hidden")).toBe(true);
    ph.dispatchEvent(new Event("drop", { bubbles: true, cancelable: true }));
    expect(store.get().categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["y", "x"]);
    expect(document.querySelector(".pp-ph")).toBeNull();
    expect(pop()!.querySelector('.pp-btn[data-btn-id="x"]')!.classList.contains("pp-landed")).toBe(true);
  });
  it("złe miejsce: przycisk kategorii nad okienkiem nie dostaje znacznika", () => {
    const { mainBtn, pop, store } = setup();
    mainBtn().click();
    store.setEditMode(true);
    mainBtn().dispatchEvent(new Event("dragstart"));
    pop()!.querySelector('.pp-btn[data-btn-id="y"]')!.dispatchEvent(new MouseEvent("dragover", { bubbles: true, cancelable: true, clientX: 1, clientY: 1 }));
    expect(document.querySelector(".pp-ph")).toBeNull();
  });
  it("sekcję upuszczoną na przycisk innej kategorii w panelu przenosi do tej kategorii", () => {
    const { mainBtn, pop, store } = setup();
    store.update((c) => ({
      ...c,
      buttons: [...c.buttons, { id: "b2", label: "Inne", kind: "category", categoryId: "k2", command: "", color: "", textTone: "" }],
      categories: [...c.categories, { id: "k2", title: "Inne", sections: [] }],
    }));
    mainBtn().click();
    store.setEditMode(true);
    const other = document.querySelector<HTMLElement>('#przyciski-plus-panel [data-id="b2"]')!;
    pop()!.querySelector<HTMLElement>(".pp-sec-grip")!.dispatchEvent(new Event("dragstart"));
    // na własny przycisk kategorii: nie
    const own = new Event("dragover", { bubbles: true, cancelable: true });
    mainBtn().dispatchEvent(own);
    expect(own.defaultPrevented).toBe(false);
    const over = new Event("dragover", { bubbles: true, cancelable: true });
    other.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    expect(other.classList.contains("pp-target")).toBe(true);
    other.dispatchEvent(new Event("drop", { bubbles: true, cancelable: true }));
    expect(store.get().categories[0].sections).toHaveLength(0);
    expect(store.get().categories[1].sections.map((s) => s.id)).toEqual(["s1"]);
  });
  it("prawy klik na sekcji (poza polami) otwiera menu sekcji", () => {
    const { mainBtn, pop, store, secMenu } = setup();
    mainBtn().click();
    store.setEditMode(true);
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 7, clientY: 8 });
    pop()!.querySelector(".pp-pop-sec-head")!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(secMenu).toHaveBeenCalledWith("k1", "s1", 7, 8);
    const input = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    pop()!.querySelector(".pp-pop-sec-input")!.dispatchEvent(input);
    expect(input.defaultPrevented).toBe(false);
  });
  it("poza trybem edycji sekcje nie mają uchwytu", () => {
    const { mainBtn, pop } = setup();
    mainBtn().click();
    expect(pop()!.querySelector(".pp-sec-grip")).toBeNull();
  });
  it("destroy usuwa warstwę okienek", () => {
    const { pops } = setup();
    pops.destroy();
    expect(document.getElementById("przyciski-plus-popovers")).toBeNull();
  });
});
