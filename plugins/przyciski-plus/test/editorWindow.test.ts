// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditorContent } from "../src/editorWindow";
import { createStore } from "../src/store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = React.createElement;
const components = {
  Field: ({ label, children }: { label?: string; children?: React.ReactNode }) => h("div", null, label ? h("label", null, label) : null, children),
  Input: (p: Record<string, unknown>) => h("input", p),
  Button: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => h("button", { type: "button", onClick }, children),
  Check: ({ label, ...p }: { label: string }) => h("label", null, h("input", { type: "checkbox", ...p }), label),
  Notice: ({ children }: { children?: React.ReactNode }) => h("div", null, children),
};
const api = { ui: { react: React, components } } as never;
const env = { measure: () => ({ view: { width: 1000, height: 600 }, game: null }), panelRect: () => null };

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(raw: unknown) {
  let saved = raw;
  const store = createStore({ get: () => saved, set: (_k, v) => (saved = v) });
  const el = document.createElement("div");
  document.body.appendChild(el);
  root = createRoot(el);
  act(() => root!.render(createEditorContent(api, store, env) as React.ReactElement));
  const click = (text: string, nth = 0) => {
    const btn = Array.from(el.querySelectorAll("button")).filter((b) => b.textContent === text)[nth];
    if (!btn) throw new Error(`brak przycisku ${text}`);
    act(() => btn.click());
  };
  return { el, store, click };
}

describe("okno edytora", () => {
  it("dodawanie sekcji, kategorii i przycisków nie wywraca Reacta (liczba hooków)", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, click } = mount({});
    click("Dodaj kategorię");
    click("Dodaj sekcję");
    click("Dodaj przycisk", 1); // w sekcji
    click("Dodaj przycisk", 0); // główny
    click("Usuń sekcję");
    expect(store.get().categories[0].sections.length).toBe(1);
    expect(store.get().buttons.length).toBe(1);
    expect(err.mock.calls.flat().join(" ")).not.toMatch(/hooks/i);
    err.mockRestore();
  });

  it("wybór koloru z palety i powrót do domyślnego zapisuje kolor przycisku", () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    const open = () => act(() => el.querySelector<HTMLButtonElement>(".pp-line--main .pp-color-btn")!.click());
    open();
    act(() => el.querySelector<HTMLButtonElement>('.pp-palette [aria-label="Zielony"]')!.click());
    expect(store.get().buttons[0].color).toBe("#2e7d32");
    expect(el.querySelector(".pp-palette")).toBeNull(); // wybór zamyka paletę
    open();
    const reset = Array.from(el.querySelectorAll<HTMLButtonElement>(".pp-palette button")).find((b) => b.textContent === "Domyślny")!;
    act(() => reset.click());
    expect(store.get().buttons[0].color).toBe("");
  });
  it("przełącznik Tekst w wyborze koloru zapisuje ręczny kolor tekstu (Auto/Jasny/Ciemny)", () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x", color: "#2e7d32" }] });
    const open = () => act(() => el.querySelector<HTMLButtonElement>(".pp-line--main .pp-color-btn")!.click());
    const tone = (t: string) => Array.from(el.querySelectorAll<HTMLButtonElement>(".pp-palette .pp-tone button")).find((b) => b.textContent === t)!;
    open();
    act(() => tone("Ciemny").click());
    expect(store.get().buttons[0].textTone).toBe("dark");
    // paleta zostaje otwarta (można od razu wybrać kolor)
    expect(el.querySelector(".pp-palette")).not.toBeNull();
    expect(tone("Ciemny").getAttribute("aria-pressed")).toBe("true");
    act(() => tone("Auto").click());
    expect(store.get().buttons[0].textTone).toBe("");
  });
});
