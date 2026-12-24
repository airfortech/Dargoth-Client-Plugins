import { describe, expect, it } from "vitest";
import { BUILTIN_LAYOUTS, CLIENT_LAYOUT_ID, EMPTY_LAYOUT_ID } from "../src/builtinLayouts";
import * as ops from "../src/editorOps";
import { sanitizeConfig } from "../src/model";
import { LAYOUTS_KEY, STORAGE_KEY, createStore } from "../src/store";

/** Pamięć jak api.storage.global: brak klucza = wartość domyślna. */
function memory(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = { ...initial };
  return { data, get: (k: string, def: unknown) => (k in data ? data[k] : def), set: (k: string, v: unknown) => void (data[k] = v) };
}

describe("wbudowane układy", () => {
  it("„Aliasy klienta”: panel w prawym górnym rogu okna gry, pionowo; aliasy klienta (od /) i komendy gry bez polskich znaków", () => {
    const l = BUILTIN_LAYOUTS.find((x) => x.id === CLIENT_LAYOUT_ID)!;
    expect(l.name).toBe("Aliasy klienta");
    expect(l.config.settings).toMatchObject({ mode: "game", anchor: 9, orientation: "vertical" });
    expect(sanitizeConfig(l.config)).toEqual(l.config);
    const cmds = [...l.config.buttons.filter((b) => b.kind === "command").map((b) => b.command), ...l.config.categories.flatMap((c) => c.sections.flatMap((s) => s.buttons.map((b) => b.command)))];
    expect(cmds.length).toBeGreaterThan(10);
    for (const c of cmds) expect(c).toMatch(/^(\/\S|[a-z])/);
    for (const c of cmds) expect(c).toMatch(/^[\x20-\x7e]+$/);
    // kolejność głównych przycisków i kategorie z pliku gracza
    expect(l.config.buttons.map((b) => b.label)).toEqual(["Postać", "Walka", "Ruch", "Ekwipunek", "Zioła", "Drużyna", "Okna", "Loot", "Ustawienia"]);
    expect(l.config.categories.some((c) => c.title === "Postęp")).toBe(false);
    // każda kategoria jest otwierana przez któryś przycisk
    for (const c of l.config.categories) expect(l.config.buttons.some((b) => b.categoryId === c.id)).toBe(true);
    // każdy przycisk kategorii wskazuje na istniejącą kategorię
    for (const b of l.config.buttons.filter((x) => x.kind === "category")) expect(l.config.categories.some((c) => c.id === b.categoryId)).toBe(true);
  });
  it("„Pusty” nie ma przycisków", () => {
    const l = BUILTIN_LAYOUTS.find((x) => x.id === EMPTY_LAYOUT_ID)!;
    expect(l.config.buttons).toEqual([]);
  });
});

describe("układy w pamięci", () => {
  it("pierwsze uruchomienie: wybrany wbudowany „Aliasy klienta”", () => {
    const store = createStore(memory());
    expect(store.activeId).toBe(CLIENT_LAYOUT_ID);
    expect(store.get().buttons.length).toBeGreaterThan(0);
    expect(store.layouts().filter((l) => l.builtin).map((l) => l.name)).toEqual(["Aliasy klienta", "Pusty"]);
  });
  it("dotychczasowe przyciski przechodzą do własnego układu „Mój układ” i on jest wybrany", () => {
    const m = memory({ [STORAGE_KEY]: { buttons: [{ id: "a", label: "A", command: "x" }] } });
    const store = createStore(m);
    const mine = store.layouts().find((l) => !l.builtin)!;
    expect(mine.name).toBe("Mój układ");
    expect(store.activeId).toBe(mine.id);
    expect(store.get().buttons.map((b) => b.id)).toEqual(["a"]);
    // zapis w nowym kluczu, stary zostaje nietknięty
    store.update((c) => ops.addMainButton(c, "b"));
    expect((m.data[LAYOUTS_KEY] as { layouts: unknown[] }).layouts).toHaveLength(1);
    expect(m.data[STORAGE_KEY]).toEqual({ buttons: [{ id: "a", label: "A", command: "x" }] });
    expect(createStore(m).get().buttons.map((b) => b.id)).toEqual(["a", "b"]);
  });
  it("wbudowany jest tylko do odczytu: pierwsza zmiana tworzy kopię z tymi samymi id i ją wybiera", () => {
    const m = memory();
    const store = createStore(m);
    const before = BUILTIN_LAYOUTS[0].config;
    const firstId = store.get().buttons[0].id;
    store.update((c) => ops.patchMainButton(c, firstId, { label: "Zmieniony" }));
    expect(store.activeId).not.toBe(CLIENT_LAYOUT_ID);
    const copy = store.layouts().find((l) => l.id === store.activeId)!;
    expect(copy).toMatchObject({ name: "Aliasy klienta (kopia)", builtin: false });
    expect(store.get().buttons[0]).toMatchObject({ id: firstId, label: "Zmieniony" });
    expect(BUILTIN_LAYOUTS[0].config).toBe(before);
    expect(before.buttons[0].label).not.toBe("Zmieniony");
    store.select(CLIENT_LAYOUT_ID);
    store.update((c) => ops.addMainButton(c));
    expect(store.layouts().find((l) => l.id === store.activeId)!.name).toBe("Aliasy klienta (kopia 2)");
  });
  it("duplikowanie, nowy pusty, zmiana nazwy, usuwanie tylko własnych", () => {
    const store = createStore(memory());
    const dup = store.duplicate(CLIENT_LAYOUT_ID);
    expect(store.activeId).toBe(dup);
    expect(store.get().buttons.length).toBe(BUILTIN_LAYOUTS[0].config.buttons.length);
    const fresh = store.createEmpty();
    expect(store.layouts().find((l) => l.id === fresh)!.name).toBe("Nowy układ");
    expect(store.get().buttons).toEqual([]);
    store.rename(fresh, "  Walka  ");
    expect(store.layouts().find((l) => l.id === fresh)!.name).toBe("Walka");
    store.rename(CLIENT_LAYOUT_ID, "x");
    store.remove(CLIENT_LAYOUT_ID);
    expect(store.layouts().find((l) => l.id === CLIENT_LAYOUT_ID)!.name).toBe("Aliasy klienta");
    store.remove(fresh);
    expect(store.layouts().some((l) => l.id === fresh)).toBe(false);
    expect(store.activeId).toBe(CLIENT_LAYOUT_ID); // usunięty był wybrany
  });
  it("import jako nowy układ i zastąpienie bieżącego własnego", () => {
    const store = createStore(memory());
    const cfg = sanitizeConfig({ buttons: [{ id: "z", label: "Z", command: "/z" }] });
    const id = store.addLayout("Z pliku", cfg);
    expect(store.activeId).toBe(id);
    expect(store.get().buttons.map((b) => b.id)).toEqual(["z"]);
    store.update(() => sanitizeConfig({}));
    expect(store.activeId).toBe(id);
    expect(store.get().buttons).toEqual([]);
  });
  it("zmiana układu powiadamia subskrybentów; zepsute dane w pamięci: wbudowany", () => {
    const store = createStore(memory());
    let n = 0;
    store.subscribe(() => n++);
    store.select(EMPTY_LAYOUT_ID);
    store.select("nie-ma");
    expect(store.activeId).toBe(EMPTY_LAYOUT_ID);
    expect(n).toBe(1);
    const broken = createStore(memory({ [LAYOUTS_KEY]: { active: "x", layouts: [{ id: 5 }, null, { id: "ok", name: "", config: {} }] } }));
    expect(broken.layouts().filter((l) => !l.builtin).map((l) => [l.id, l.name])).toEqual([["ok", "Bez nazwy"]]);
    expect(broken.activeId).toBe(CLIENT_LAYOUT_ID);
  });
});

describe("wszystkie własne układy", () => {
  it("customLayouts zwraca własne z konfiguracją; addLayouts dopisuje wiele, wybiera pierwszy, nazwy się nie dublują", () => {
    const store = createStore(memory({ [STORAGE_KEY]: { buttons: [{ id: "a", label: "A", command: "x" }] } }));
    expect(store.customLayouts().map((l) => [l.name, l.config.buttons.length])).toEqual([["Mój układ", 1]]);
    const ids = store.addLayouts([
      { name: "Mój układ", config: sanitizeConfig({}) },
      { name: "Walka", config: sanitizeConfig({ buttons: [{ id: "z", label: "Z", command: "/z" }] }) },
    ]);
    expect(ids).toHaveLength(2);
    expect(store.activeId).toBe(ids[0]);
    expect(store.customLayouts().map((l) => l.name)).toEqual(["Mój układ", "Mój układ 2", "Walka"]);
  });
});

describe("anulowanie trybu edycji", () => {
  it("cofa wszystkie zmiany od wejścia w tryb edycji (także kopię wbudowanego) i kończy tryb edycji", () => {
    const m = memory({ [STORAGE_KEY]: { buttons: [{ id: "a", label: "A", command: "x" }] } });
    const store = createStore(m);
    const mine = store.activeId;
    store.setEditMode(true);
    expect(store.editDirty).toBe(false);
    store.update((c) => ops.addMainButton(c, "b"));
    store.select(CLIENT_LAYOUT_ID);
    store.update((c) => ops.addMainButton(c, "c")); // kopia wbudowanego
    expect(store.editDirty).toBe(true);
    let n = 0;
    store.subscribe(() => n++);
    store.cancelEdit();
    expect(store.editMode).toBe(false);
    expect(store.activeId).toBe(mine);
    expect(store.get().buttons.map((b) => b.id)).toEqual(["a"]);
    expect(store.customLayouts().map((l) => l.name)).toEqual(["Mój układ"]);
    expect(n).toBe(1);
    // zapisane w pamięci
    expect(createStore(m).get().buttons.map((b) => b.id)).toEqual(["a"]);
  });
  it("„Gotowe” zostawia zmiany; anulowanie poza trybem edycji nic nie robi", () => {
    const store = createStore(memory());
    store.setEditMode(true);
    store.update((c) => ops.addMainButton(c, "x"));
    store.setEditMode(false);
    store.cancelEdit();
    expect(store.get().buttons.some((b) => b.id === "x")).toBe(true);
    store.setEditMode(true);
    store.setEditMode(true); // ponowne włączenie nie przesuwa punktu powrotu
    store.update((c) => ops.removeMainButton(c, "x"));
    store.cancelEdit();
    expect(store.get().buttons.some((b) => b.id === "x")).toBe(true);
  });
});

describe("ukrywanie przycisków", () => {
  it("stan zapisany w pamięci przeglądarki, wspólny dla układów; tryb edycji pokazuje przyciski", () => {
    const m = memory();
    const store = createStore(m);
    expect(store.hidden).toBe(false);
    let n = 0;
    store.subscribe(() => n++);
    store.setHidden(true);
    expect(n).toBe(1);
    expect(createStore(m).hidden).toBe(true);
    store.select(EMPTY_LAYOUT_ID);
    expect(store.hidden).toBe(true);
    store.setEditMode(true);
    expect(store.hidden).toBe(false);
    expect(createStore(m).hidden).toBe(false);
  });
});

describe("opcja przełącznika", () => {
  it("domyślnie włączona, zapisana w pamięci przeglądarki", () => {
    const m = memory();
    const store = createStore(m);
    expect(store.showToggle).toBe(true);
    store.setShowToggle(false);
    expect(createStore(m).showToggle).toBe(false);
  });
});
