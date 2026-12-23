// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { buttonMenuItems, sectionMenuItems } from "../src/buttonMenu";
import { createContextMenu, menuPosition, type MenuItem } from "../src/contextMenu";
import { createStore } from "../src/store";

afterEach(() => (document.body.innerHTML = ""));

describe("menuPosition", () => {
  const view = { width: 1000, height: 600 };
  it("przy kursorze, a przy krawędzi okna dosunięte do środka", () => {
    expect(menuPosition(100, 50, { width: 180, height: 150 }, view)).toEqual({ left: 100, top: 50 });
    expect(menuPosition(950, 50, { width: 180, height: 150 }, view)).toEqual({ left: 950 - 180, top: 50 });
    expect(menuPosition(100, 580, { width: 180, height: 150 }, view)).toEqual({ left: 100, top: 580 - 150 });
  });
});

describe("menu kontekstowe", () => {
  function setup() {
    const layer = document.createElement("div");
    document.body.appendChild(layer);
    const menu = createContextMenu(document, () => layer);
    return { layer, menu };
  }
  it("pokazuje pozycje, klik wykonuje akcję i zamyka menu", () => {
    const { layer, menu } = setup();
    const a = vi.fn();
    menu.show(10, 10, [{ label: "Edytuj przycisk", onClick: a }, { label: "Usuń przycisk", onClick() {}, danger: true }]);
    const items = layer.querySelectorAll<HTMLButtonElement>(".pp-menu [role=menuitem]");
    expect(Array.from(items).map((i) => i.textContent)).toEqual(["Edytuj przycisk", "Usuń przycisk"]);
    expect(items[1].classList.contains("is-danger")).toBe(true);
    items[0].click();
    expect(a).toHaveBeenCalled();
    expect(layer.querySelector(".pp-menu")).toBeNull();
  });
  it("klik poza menu i Esc zamykają je; nowe menu zastępuje poprzednie", () => {
    const { layer, menu } = setup();
    menu.show(10, 10, [{ label: "A", onClick() {} }]);
    menu.show(20, 20, [{ label: "B", onClick() {} }]);
    expect(layer.querySelectorAll(".pp-menu").length).toBe(1);
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    expect(layer.querySelector(".pp-menu")).toBeNull();
    menu.show(10, 10, [{ label: "A", onClick() {} }]);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(layer.querySelector(".pp-menu")).toBeNull();
  });
  it("klik wewnątrz menu go nie zamyka przed wykonaniem akcji", () => {
    const { layer, menu } = setup();
    menu.show(10, 10, [{ label: "A", onClick() {} }]);
    layer.querySelector(".pp-menu")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    expect(layer.querySelector(".pp-menu")).not.toBeNull();
  });
});

describe("podmenu", () => {
  it("najechanie na pozycję z podmenu rozwija listę obok; wybór wykonuje akcję i zamyka całe menu", () => {
    const layer = document.createElement("div");
    document.body.appendChild(layer);
    const menu = createContextMenu(document, () => layer);
    const go = vi.fn();
    menu.show(10, 10, [{ label: "Edytuj przycisk", onClick() {} }, { label: "Przenieś", submenu: [{ label: "Panel", onClick: go }] }]);
    const items = layer.querySelectorAll<HTMLButtonElement>(".pp-menu-item");
    expect(items[1].getAttribute("aria-haspopup")).toBe("menu");
    expect(layer.querySelector(".pp-submenu")).toBeNull();
    items[1].dispatchEvent(new MouseEvent("mouseenter"));
    const sub = layer.querySelector(".pp-submenu")!;
    expect(sub).not.toBeNull();
    expect(items[1].getAttribute("aria-expanded")).toBe("true");
    // najechanie na inną pozycję zwija podmenu
    items[0].dispatchEvent(new MouseEvent("mouseenter"));
    expect(layer.querySelector(".pp-submenu")).toBeNull();
    items[1].click(); // klik też rozwija (bez myszy: Enter)
    layer.querySelector<HTMLButtonElement>(".pp-submenu .pp-menu-item")!.click();
    expect(go).toHaveBeenCalled();
    expect(layer.querySelector(".pp-menu")).toBeNull();
    menu.destroy();
  });
  it("podmenu przy prawej krawędzi okna otwiera się po lewej", async () => {
    const { submenuPosition } = await import("../src/contextMenu");
    const item = { left: 800, top: 100, width: 180, height: 26 };
    expect(submenuPosition(item, { width: 160, height: 80 }, { width: 1200, height: 600 })).toEqual({ left: 978, top: 96 });
    expect(submenuPosition(item, { width: 160, height: 80 }, { width: 1000, height: 600 })).toEqual({ left: 642, top: 96 });
    expect(submenuPosition({ ...item, top: 560 }, { width: 160, height: 80 }, { width: 1200, height: 600 }).top).toBe(516);
  });
});

describe("pozycje menu przycisku", () => {
  const raw = {
    buttons: [{ id: "a", label: "A", command: "x" }, { id: "b", label: "B", command: "y" }],
    categories: [
      { id: "k", title: "K", sections: [{ id: "s", buttons: [{ id: "x", label: "X", command: "z" }] }, { id: "s2", title: "Teren", buttons: [] }] },
      { id: "k2", title: "", sections: [] },
    ],
  };
  const deps = () => {
    let saved: unknown = raw;
    const store = createStore({ get: () => saved, set: (_k, v) => (saved = v) });
    return { store, edit: vi.fn(), openSettings: vi.fn() };
  };
  /** Wybór pozycji; z dwiema etykietami: pozycja podmenu. */
  const pick = (items: MenuItem[], label: string, sub?: string) => {
    const it = items.find((i) => i.label === label)!;
    if (sub) it.submenu!.find((i) => i.label === sub)!.onClick!();
    else it.onClick!();
  };
  const subLabels = (items: MenuItem[], label: string) => items.find((i) => i.label === label)?.submenu?.map((i) => i.label);

  it("przycisk panelu: edycja, dodanie obok (z formularzem), usunięcie, tryb edycji, ustawienia", () => {
    const d = deps();
    const items = buttonMenuItems({ kind: "main", id: "a" }, d);
    expect(items.map((i) => i.label)).toEqual(["Edytuj przycisk", "Dodaj przycisk obok", "Przenieś", "Usuń przycisk", "Włącz tryb edycji", "Ustawienia Przyciski+"]);
    pick(items, "Edytuj przycisk");
    expect(d.edit).toHaveBeenCalledWith({ kind: "main", id: "a" });
    pick(items, "Dodaj przycisk obok");
    const ids = d.store.get().buttons.map((b) => b.id);
    expect(ids[0]).toBe("a");
    expect(ids[2]).toBe("b");
    expect(d.edit).toHaveBeenLastCalledWith({ kind: "main", id: ids[1] });
    pick(items, "Usuń przycisk");
    expect(d.store.get().buttons.map((b) => b.id)).not.toContain("a");
    pick(items, "Włącz tryb edycji");
    expect(d.store.editMode).toBe(true);
    expect(buttonMenuItems({ kind: "main", id: "b" }, d).map((i) => i.label)).toContain("Wyłącz tryb edycji");
    pick(items, "Ustawienia Przyciski+");
    expect(d.openSettings).toHaveBeenCalled();
  });
  it("przycisk w okienku: dodanie obok w tej samej sekcji, usunięcie", () => {
    const d = deps();
    const t = { kind: "cat" as const, catId: "k", secId: "s", id: "x" };
    const items = buttonMenuItems(t, d);
    pick(items, "Dodaj przycisk obok");
    const sec = d.store.get().categories[0].sections[0].buttons;
    expect(sec.length).toBe(2);
    expect(d.edit).toHaveBeenLastCalledWith({ kind: "cat", catId: "k", secId: "s", id: sec[1].id });
    pick(items, "Usuń przycisk");
    expect(d.store.get().categories[0].sections[0].buttons.map((b) => b.id)).not.toContain("x");
  });
  it("„Przenieś” rozwija listę miejsc: okienka kategorii i panel (bez sekcji tego okienka)", () => {
    const d = deps();
    expect(subLabels(buttonMenuItems({ kind: "main", id: "b" }, d), "Przenieś")).toEqual(["Okienko „K”", "Okienko „Kategoria”"]);
    const t = { kind: "cat" as const, catId: "k", secId: "s", id: "x" };
    expect(subLabels(buttonMenuItems(t, d), "Przenieś")).toEqual(["Panel", "Okienko „Kategoria”"]);
    pick(buttonMenuItems({ kind: "main", id: "b" }, d), "Przenieś", "Okienko „K”");
    expect(d.store.get().buttons.map((b) => b.id)).toEqual(["a"]);
    expect(d.store.get().categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["x", "b"]);
    pick(buttonMenuItems(t, d), "Przenieś", "Panel");
    expect(d.store.get().buttons.map((b) => b.id)).toEqual(["a", "x"]);
    expect(d.store.get().buttons[1]).toMatchObject({ kind: "command", command: "z" });
  });
  it("menu sekcji: dodanie przycisku, przeniesienie do innego okienka, usunięcie", () => {
    const d = deps();
    const items = sectionMenuItems("k", "s", d);
    expect(items.map((i) => i.label)).toEqual(["Dodaj przycisk w sekcji", "Przenieś", "Usuń sekcję", "Włącz tryb edycji", "Ustawienia Przyciski+"]);
    expect(subLabels(items, "Przenieś")).toEqual(["Okienko „Kategoria”"]);
    pick(items, "Dodaj przycisk w sekcji");
    expect(d.store.get().categories[0].sections[0].buttons).toHaveLength(2);
    pick(items, "Przenieś", "Okienko „Kategoria”");
    expect(d.store.get().categories[0].sections.map((s) => s.id)).toEqual(["s2"]);
    expect(d.store.get().categories[1].sections.map((s) => s.id)).toEqual(["s"]);
    pick(sectionMenuItems("k", "s2", d), "Usuń sekcję");
    expect(d.store.get().categories[0].sections).toHaveLength(0);
    // jedyna kategoria: nie ma dokąd przenieść
    const one = deps();
    one.store.update((c) => ({ ...c, categories: [c.categories[0]] }));
    expect(sectionMenuItems("k", "s", one).some((i) => i.label === "Przenieś")).toBe(false);
  });
  it("w trybie edycji po zmianach: „Anuluj zmiany” cofa je i kończy tryb edycji", () => {
    const d = deps();
    expect(buttonMenuItems({ kind: "main", id: "a" }, d).some((i) => i.label === "Anuluj zmiany")).toBe(false);
    d.store.setEditMode(true);
    expect(buttonMenuItems({ kind: "main", id: "a" }, d).some((i) => i.label === "Anuluj zmiany")).toBe(false);
    pick(buttonMenuItems({ kind: "main", id: "a" }, d), "Usuń przycisk");
    const items = buttonMenuItems({ kind: "main", id: "b" }, d);
    expect(items.map((i) => i.label).slice(-3)).toEqual(["Wyłącz tryb edycji", "Anuluj zmiany", "Ustawienia Przyciski+"]);
    pick(items, "Anuluj zmiany");
    expect(d.store.editMode).toBe(false);
    expect(d.store.get().buttons.map((b) => b.id)).toEqual(["a", "b"]);
  });
  it("przycisk otwierający kategorię nie ma pozycji przenoszenia", () => {
    const d = deps();
    d.store.update((c) => ({ ...c, buttons: [...c.buttons, { id: "kb", label: "K", kind: "category", command: "", categoryId: "k", color: "", textTone: "" }] }));
    expect(buttonMenuItems({ kind: "main", id: "kb" }, d).some((i) => i.label.startsWith("Przenieś"))).toBe(false);
  });
});
