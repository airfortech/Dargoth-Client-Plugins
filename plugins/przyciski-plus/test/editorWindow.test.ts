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
const env = { measure: () => ({ view: { width: 1000, height: 600 }, game: null }), panelRect: () => null, version: "9.9.9" };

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
    expect(el.textContent).toContain("zastąpi jego przyciski");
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
  it("import przy wbudowanym układzie: tylko jako nowy układ (nazwa z pliku albo z JSON)", async () => {
    const { el, store } = mount({});
    act(() => store.select("wbudowany:aliasy-klienta"));
    const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File([sample], "walka.json", { type: "application/json" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(btn(el, "Zastąp")).toBeUndefined();
    act(() => btn(el, "Jako nowy układ")!.click());
    const cur = store.layouts().find((l) => l.id === store.activeId)!;
    expect(cur).toMatchObject({ name: "walka", builtin: false });
    expect(store.get().buttons[0].label).toBe("Zaimportowany");
    paste(el, JSON.stringify({ ...JSON.parse(sample), name: "Z nazwą" }));
    act(() => btn(el, "Wczytaj")!.click());
    act(() => btn(el, "Jako nowy układ")!.click());
    expect(store.layouts().find((l) => l.id === store.activeId)!.name).toBe("Z nazwą");
  });
});

describe("wybór układu", () => {
  const btn = (el: HTMLElement, t: string) => Array.from(el.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === t);
  it("lista na górze: wbudowane i własne; wybór przełącza układ", () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    const sel = el.querySelector<HTMLSelectElement>("select.pp-layout-select")!;
    expect(el.querySelector(".pp-layout")).toBe(el.querySelector(".popup-section"));
    expect(Array.from(sel.querySelectorAll("optgroup")).map((g) => g.label)).toEqual(["Wbudowane", "Własne"]);
    expect(Array.from(sel.options).map((o) => o.textContent)).toEqual(["Aliasy klienta", "Pusty", "Mój układ"]);
    act(() => {
      sel.value = "wbudowany:aliasy-klienta";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(store.activeId).toBe("wbudowany:aliasy-klienta");
    expect(el.textContent).toContain("tylko do odczytu");
    expect(btn(el, "Usuń układ")).toBeUndefined();
  });
  it("Duplikuj, Nowy pusty, zmiana nazwy i usuwanie z potwierdzeniem", () => {
    const { el, store, click } = mount({});
    click("Duplikuj");
    expect(store.layouts().find((l) => l.id === store.activeId)!.name).toBe("Mój układ (kopia)");
    click("Nowy pusty");
    expect(store.get().buttons).toEqual([]);
    const name = el.querySelector<HTMLInputElement>("input.pp-layout-name")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Zioła");
      name.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => name.dispatchEvent(new Event("blur", { bubbles: true })));
    act(() => name.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
    expect(store.layouts().find((l) => l.id === store.activeId)!.name).toBe("Zioła");
    const id = store.activeId;
    click("Usuń układ");
    expect(el.textContent).toContain("Usunąć układ „Zioła”?");
    click("Anuluj");
    expect(store.layouts().some((l) => l.id === id)).toBe(true);
    click("Usuń układ");
    click("Usuń");
    expect(store.layouts().some((l) => l.id === id)).toBe(false);
  });
  it("eksport zapisuje nazwę układu", async () => {
    const writeText = vi.fn(async (_t: string) => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { el } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    await act(async () => btn(el, "Kopiuj do schowka")!.click());
    expect(JSON.parse(writeText.mock.calls[0][0] as string).name).toBe("Mój układ");
  });
});

describe("kopia ustawień i pliki układów", () => {
  const btn = (el: HTMLElement, t: string) => Array.from(el.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === t);
  const pick = async (input: HTMLInputElement, text: string, name: string) => {
    Object.defineProperty(input, "files", { value: [new File([text], name, { type: "application/json" })], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
  };
  it("„Eksportuj do pliku” zapisuje kopię ustawień we wspólnym formacie, z nazwą i czasem", async () => {
    const blobs: Blob[] = [];
    Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), "blob:x"), revokeObjectURL: () => {} });
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    act(() => void store.duplicate());
    act(() => btn(el, "Eksportuj do pliku")!.click());
    const data = JSON.parse(await blobs[0].text());
    expect(data).toMatchObject({ format: "arkadia-plugin-settings", formatVersion: 1, plugin: "przyciski-plus", pluginVersion: "9.9.9" });
    expect(data.data.uklady.layouts.map((l: { name: string }) => l.name)).toEqual(["Mój układ", "Mój układ (kopia)"]);
    expect(el.textContent).toMatch(/Zapisano plik przyciski-plus-ustawienia-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d\.json/);
  });
  it("„Importuj z pliku” z kopią ustawień: pyta i zastępuje wszystkie układy", async () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    const file = JSON.stringify({ format: "arkadia-plugin-settings", formatVersion: 1, plugin: "przyciski-plus", pluginVersion: "1.0.0", exportedAt: "x",
      data: { uklady: { version: 1, active: "n1", layouts: [{ id: "n1", name: "Z kopii", config: { buttons: [{ id: "z", label: "Z", command: "/z" }], categories: [] } }] } } });
    await pick(el.querySelector<HTMLInputElement>(".pp-file-btn--backup input")!, file, "kopia.json");
    expect(el.textContent).toContain("Zastąpić wszystkie Twoje układy i ustawienia zawartością pliku kopia.json (1 układ)");
    act(() => btn(el, "Zastąp")!.click());
    expect(store.customLayouts().map((l) => l.name)).toEqual(["Z kopii"]);
    expect(store.get().buttons[0].label).toBe("Z");
    expect(el.textContent).toContain("Wczytano ustawienia z pliku kopia.json.");
  });
  it("„Importuj z pliku” z dawnym plikiem wszystkich układów: dopisuje je jako nowe", async () => {
    const { el, store } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    const file = JSON.stringify({ version: 1, kind: "przyciski-plus-uklady", layouts: [
      { name: "Walka", buttons: [{ id: "z", label: "Z", command: "/z" }], categories: [] },
      { name: "Zioła", buttons: [], categories: [] },
    ] });
    await pick(el.querySelector<HTMLInputElement>(".pp-file-btn--backup input")!, file, "kopia.json");
    expect(el.textContent).toContain("Dodać 2 układy z pliku kopia.json");
    act(() => btn(el, "Dodaj")!.click());
    expect(store.customLayouts().map((l) => l.name)).toEqual(["Mój układ", "Walka", "Zioła"]);
    expect(el.textContent).toContain("Dodano 2 układy.");
  });
  it("plik jednego układu w „Importuj z pliku” i kopia ustawień w „Importuj plik”: podpowiedź, gdzie wczytać", async () => {
    const { el, store } = mount({});
    await pick(el.querySelector<HTMLInputElement>(".pp-file-btn--backup input")!, JSON.stringify({ version: 1, buttons: [], categories: [] }), "a.json");
    expect(el.textContent).toContain("To plik z przyciskami jednego układu");
    const backup = JSON.stringify({ format: "arkadia-plugin-settings", formatVersion: 1, plugin: "przyciski-plus", data: {} });
    await pick(el.querySelector<HTMLInputElement>(".pp-file-btn:not(.pp-file-btn--backup) input")!, backup, "b.json");
    expect(el.textContent).toContain("To kopia ustawień");
    expect(store.customLayouts().map((l) => l.name)).toEqual(["Mój układ"]);
  });
  it("eksport jednego układu: nazwa pliku z nazwą układu i czasem", () => {
    const names: string[] = [];
    Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { names.push(this.download); };
    const { el } = mount({ buttons: [{ id: "a", label: "A", command: "x" }] });
    act(() => btn(el, "Eksportuj plik")!.click());
    HTMLAnchorElement.prototype.click = orig;
    expect(names[0]).toMatch(/^przyciski-plus-uklad-moj-uklad-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d\.json$/);
  });
  it("plik ze wszystkimi układami wczytany zwykłym importem też jest rozpoznany", async () => {
    const { el, store } = mount({});
    const file = JSON.stringify({ version: 1, kind: "przyciski-plus-uklady", layouts: [{ name: "Jeden", buttons: [], categories: [] }] });
    await pick(el.querySelector<HTMLInputElement>(".pp-file-btn:not(.pp-file-btn--backup) input")!, file, "a.json");
    act(() => btn(el, "Dodaj")!.click());
    expect(store.customLayouts().map((l) => l.name)).toEqual(["Mój układ", "Jeden"]);
  });
});

describe("opcja przełącznika pokaż/ukryj", () => {
  it("pole w ustawieniach włącza i wyłącza przełącznik; nie tworzy kopii wbudowanego układu", () => {
    const { el, store } = mount({});
    act(() => store.select("wbudowany:aliasy-klienta"));
    const sections = Array.from(el.querySelectorAll(".popup-section"));
    const own = el.querySelector(".pp-showhide")!;
    // osobna sekcja zaraz pod „Położenie panelu”
    expect(sections[sections.indexOf(own) - 1].querySelector(".popup-muted")!.textContent).toBe("Położenie panelu");
    const box = Array.from(own.querySelectorAll("label")).find((l) => l.textContent?.includes("Przełącznik pokaż/ukryj"))!.querySelector("input")!;
    expect(box.checked).toBe(true);
    act(() => box.click());
    expect(store.showToggle).toBe(false);
    expect(store.activeId).toBe("wbudowany:aliasy-klienta");
  });
});

describe("strona okienka kategorii w ustawieniach", () => {
  it("pionowo wybór strony; poziomo informacja: pod panelem albo nad nim", () => {
    const { el, store } = mount({ settings: { orientation: "vertical", anchor: 9 } });
    const label = () => Array.from(el.querySelectorAll("label")).some((l) => l.textContent?.startsWith("Okienko kategorii otwiera się"));
    expect(label()).toBe(true);
    act(() => store.update((c) => ({ ...c, settings: { ...c.settings, orientation: "horizontal" } })));
    expect(label()).toBe(false);
    expect(el.querySelector(".pp-popside-note")!.textContent).toContain("pod panelem");
    act(() => store.update((c) => ({ ...c, settings: { ...c.settings, anchor: 3 } })));
    expect(el.querySelector(".pp-popside-note")!.textContent).toContain("nad panelem");
  });
});

describe("przycisk trybu edycji", () => {
  it("przycisk wł./wył. zamiast pola: przełącza tryb edycji i pokazuje stan", () => {
    const { el, store } = mount({});
    const b = () => el.querySelector<HTMLButtonElement>(".pp-edit-toggle")!;
    expect(b().textContent).toBe("Tryb edycji: wyłączony");
    expect(b().getAttribute("aria-pressed")).toBe("false");
    act(() => b().click());
    expect(store.editMode).toBe(true);
    expect(b().textContent).toBe("Tryb edycji: włączony");
    expect(b().getAttribute("aria-pressed")).toBe("true");
    act(() => b().click());
    expect(store.editMode).toBe(false);
    expect(Array.from(el.querySelectorAll("label")).some((l) => l.textContent?.startsWith("Tryb edycji"))).toBe(false);
  });
});

