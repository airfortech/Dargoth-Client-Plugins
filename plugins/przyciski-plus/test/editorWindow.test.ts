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

describe("sekcje w oknie ustawień", () => {
  it("strzałki ↑ ↓ przy sekcji zmieniają kolejność sekcji", () => {
    const { el, store } = mount({ categories: [{ id: "k", title: "K", sections: [{ id: "a", title: "A" }, { id: "b", title: "B" }] }] });
    const secLines = () => Array.from(el.querySelectorAll<HTMLElement>(".pp-line--head")).filter((l) => l.textContent?.includes("Usuń sekcję"));
    const arrow = (line: HTMLElement, t: string) => Array.from(line.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === t)!;
    act(() => arrow(secLines()[1], "↑").click());
    expect(store.get().categories[0].sections.map((s) => s.id)).toEqual(["b", "a"]);
    act(() => arrow(secLines()[0], "↓").click());
    expect(store.get().categories[0].sections.map((s) => s.id)).toEqual(["a", "b"]);
  });
});

describe("eksport i import", () => {
  const btn = (el: HTMLElement, t: string) => Array.from(el.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === t);
  const paste = (el: HTMLElement, text: string) => {
    const ta = el.querySelector<HTMLTextAreaElement>("textarea.pp-import-text")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(ta, text);
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const sample = JSON.stringify({ version: 1, buttons: [{ id: "z", label: "Zaimportowany", command: "echo z" }], categories: [] });

  it("„Kopiuj do schowka” kopiuje JSON bez pokazywania go; jest tylko pole do wklejania", async () => {
    const writeText = vi.fn(async (_t: string) => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { el } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    await act(async () => btn(el, "Kopiuj do schowka")!.click());
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(JSON.parse(writeText.mock.calls[0][0] as string).buttons[0].label).toBe("A");
    expect(el.textContent).toContain("Skopiowano do schowka.");
    expect(el.querySelectorAll("textarea").length).toBe(1);
    expect(el.querySelector("textarea[readonly]")).toBeNull();
    expect(btn(el, "Eksportuj plik")).toBeTruthy();
    expect(el.querySelector(".pp-file-btn")!.textContent).toBe("Importuj plik");
  });
  it("wklejony JSON przy pustej konfiguracji wczytuje się od razu", () => {
    const { el, store } = mount({});
    paste(el, sample);
    act(() => btn(el, "Wczytaj")!.click());
    expect(store.get().buttons[0].label).toBe("Zaimportowany");
    expect(el.textContent).toContain("Zaimportowano.");
  });
  it("przy istniejących przyciskach pyta o zastąpienie; Anuluj nic nie zmienia, Zastąp wczytuje", () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    paste(el, sample);
    act(() => btn(el, "Wczytaj")!.click());
    expect(store.get().buttons[0].label).toBe("A");
    expect(el.textContent).toContain("To zastąpi obecne przyciski");
    act(() => btn(el, "Anuluj")!.click());
    expect(store.get().buttons[0].label).toBe("A");
    act(() => btn(el, "Wczytaj")!.click());
    act(() => btn(el, "Zastąp")!.click());
    expect(store.get().buttons[0].label).toBe("Zaimportowany");
  });
  it("zły JSON: komunikat o błędzie, konfiguracja bez zmian", () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    paste(el, "{nie json");
    act(() => btn(el, "Wczytaj")!.click());
    expect(el.textContent).toContain("To nie jest poprawny plik JSON.");
    expect(store.get().buttons[0].label).toBe("A");
  });
  it("„Importuj plik” czyta wybrany plik i też pyta o zastąpienie", async () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File([sample], "przyciski.json", { type: "application/json" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(el.textContent).toContain("przyciski.json");
    act(() => btn(el, "Zastąp")!.click());
    expect(store.get().buttons[0].label).toBe("Zaimportowany");
  });
});
