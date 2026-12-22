// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { createButtonEditor, editorPosition } from "../src/buttonEditor";
import { createPanel } from "../src/panel";
import { createStore } from "../src/store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = React.createElement;
const components = {
  Field: ({ label, children }: { label?: string; children?: React.ReactNode }) => h("label", null, label ? h("span", null, label) : null, children),
  Input: (p: Record<string, unknown>) => h("input", p),
  Button: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => h("button", { type: "button", onClick }, children),
};
const api = { ui: { react: React, components } } as never;
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)));

describe("editorPosition", () => {
  const view = { width: 1000, height: 600 };
  it("pod przyciskiem, a gdy brak miejsca, nad nim; zawsze w oknie", () => {
    expect(editorPosition({ left: 100, top: 10, width: 80, height: 24 }, { width: 290, height: 200 }, view)).toEqual({ left: 100, top: 40 });
    expect(editorPosition({ left: 100, top: 500, width: 80, height: 24 }, { width: 290, height: 200 }, view)).toEqual({ left: 100, top: 294 });
    expect(editorPosition({ left: 900, top: 10, width: 80, height: 24 }, { width: 290, height: 200 }, view).left).toBe(1000 - 290 - 4);
  });
  it("obok przycisku (przyciski panelu): po stronie z większą ilością miejsca, równo z górą przycisku", () => {
    expect(editorPosition({ left: 700, top: 50, width: 120, height: 24 }, { width: 290, height: 200 }, view, "beside")).toEqual({ left: 700 - 6 - 290, top: 50 });
    expect(editorPosition({ left: 20, top: 50, width: 120, height: 24 }, { width: 290, height: 200 }, view, "beside")).toEqual({ left: 146, top: 50 });
    expect(editorPosition({ left: 20, top: 500, width: 120, height: 24 }, { width: 290, height: 200 }, view, "beside").top).toBe(600 - 200 - 4);
  });
});

function setup(raw: unknown) {
  let saved: unknown = raw;
  const store = createStore({ get: () => saved, set: (_k, v) => (saved = v) });
  const layer = document.createElement("div");
  layer.id = "przyciski-plus-popovers";
  document.body.appendChild(layer);
  createPanel(document, store, { runCommand() {}, toggleCategory() {}, isCategoryOpen: () => false, editButton() {} });
  const ed = createButtonEditor(api, document, store, () => layer);
  store.setEditMode(true);
  const form = () => layer.querySelector<HTMLElement>(".pp-edit");
  const input = (label: string) =>
    Array.from(form()!.querySelectorAll("label")).find((l) => l.textContent?.startsWith(label))!.querySelector<HTMLInputElement | HTMLSelectElement>("input, select")!;
  return { store, ed, form, input };
}

afterEach(async () => {
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

const setVal = (el: HTMLInputElement | HTMLSelectElement, v: string, ev: "input" | "change") => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, v);
  el.dispatchEvent(new Event(ev, { bubbles: true }));
};

describe("formularz przycisku", () => {
  it("edytuje nazwę i komendę przycisku głównego (zapis po wyjściu z pola)", async () => {
    const { store, ed, input } = setup({ buttons: [{ id: "a", label: "A", command: "x" }] });
    await act(async () => ed.open({ kind: "main", id: "a" }));
    const name = input("Nazwa") as HTMLInputElement;
    expect(name.value).toBe("A");
    await act(async () => {
      setVal(name, "Rozejrzyj", "input");
      name.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(store.get().buttons[0].label).toBe("Rozejrzyj");
  });
  it("„+ nowa kategoria” tworzy kategorię i podpina ją do przycisku", async () => {
    const { store, ed, input } = setup({ buttons: [{ id: "a", label: "Zioła", kind: "category" }] });
    await act(async () => ed.open({ kind: "main", id: "a" }));
    await act(async () => setVal(input("Kategoria") as HTMLSelectElement, "__nowa__", "change"));
    const c = store.get();
    expect(c.categories.length).toBe(1);
    expect(c.buttons[0].categoryId).toBe(c.categories[0].id);
  });
  it("„Usuń przycisk” usuwa i zamyka formularz; przycisk w kategorii też", async () => {
    const { store, ed, form } = setup({
      buttons: [{ id: "a", label: "A", command: "x" }],
      categories: [{ id: "k", title: "K", sections: [{ id: "s", buttons: [{ id: "b", label: "B", command: "y" }] }] }],
    });
    await act(async () => ed.open({ kind: "main", id: "a" }));
    await act(async () => Array.from(form()!.querySelectorAll("button")).find((b) => b.textContent === "Usuń przycisk")!.click());
    await tick();
    expect(store.get().buttons.length).toBe(0);
    expect(form()).toBeNull();
    await act(async () => ed.open({ kind: "cat", catId: "k", secId: "s", id: "b" }));
    expect(form()).not.toBeNull();
    await act(async () => Array.from(form()!.querySelectorAll("button")).find((b) => b.textContent === "Usuń przycisk")!.click());
    await tick();
    expect(store.get().categories[0].sections[0].buttons.length).toBe(0);
  });
  it("wyjście z trybu edycji i Esc zamykają formularz", async () => {
    const { store, ed, form } = setup({ buttons: [{ id: "a", label: "A", command: "x" }] });
    await act(async () => ed.open({ kind: "main", id: "a" }));
    await act(async () => store.setEditMode(false));
    await tick();
    expect(form()).toBeNull();
    store.setEditMode(true);
    await act(async () => ed.open({ kind: "main", id: "a" }));
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(form()).toBeNull();
  });
  it("otwarty z menu bez trybu edycji: zostaje otwarty przy zmianach", async () => {
    const { store, ed, form, input } = setup({ buttons: [{ id: "a", label: "A", command: "x" }] });
    await act(async () => store.setEditMode(false));
    await tick();
    await act(async () => ed.open({ kind: "main", id: "a" }));
    const name = input("Nazwa") as HTMLInputElement;
    await act(async () => {
      setVal(name, "B", "input");
      name.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await tick();
    expect(store.get().buttons[0].label).toBe("B");
    expect(form()).not.toBeNull();
  });
});
