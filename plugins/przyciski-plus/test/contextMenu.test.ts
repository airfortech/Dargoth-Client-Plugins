// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { buttonMenuItems } from "../src/buttonMenu";
import { createContextMenu, menuPosition } from "../src/contextMenu";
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

describe("pozycje menu przycisku", () => {
  const raw = {
    buttons: [{ id: "a", label: "A", command: "x" }, { id: "b", label: "B", command: "y" }],
    categories: [{ id: "k", title: "K", sections: [{ id: "s", buttons: [{ id: "x", label: "X", command: "z" }] }] }],
  };
  const deps = () => {
    let saved: unknown = raw;
    const store = createStore({ get: () => saved, set: (_k, v) => (saved = v) });
    return { store, edit: vi.fn(), openSettings: vi.fn() };
  };
  const pick = (items: { label: string; onClick: () => void }[], label: string) => items.find((i) => i.label === label)!.onClick();

  it("przycisk panelu: edycja, dodanie obok (z formularzem), usunięcie, tryb edycji, ustawienia", () => {
    const d = deps();
    const items = buttonMenuItems({ kind: "main", id: "a" }, d);
    expect(items.map((i) => i.label)).toEqual(["Edytuj przycisk", "Dodaj przycisk obok", "Usuń przycisk", "Włącz tryb edycji", "Ustawienia Przyciski+"]);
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
});
