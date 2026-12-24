import { describe, expect, it } from "vitest";
import { KEYS, buildExport, parseImport, sanitizeStored } from "../src/backup";
import { CLIENT_LAYOUT_ID } from "../src/builtinLayouts";
import { createStore } from "../src/store";
import { exportFileName } from "../../../shared/settingsBackup";

function memory(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = { ...initial };
  return { data, get: (k: string, def: unknown) => (k in data ? data[k] : def), set: (k: string, v: unknown) => void (data[k] = v) };
}

const NOW = new Date(2026, 11, 24, 14, 35, 7);
const layout = (id: string, name: string, label = "A") => ({ id, name, config: { buttons: [{ id: `b-${id}`, label, command: "/x" }], categories: [] } });

describe("kopia ustawień: wspólny format pluginów", () => {
  it("nazwa pliku: przyciski-plus-ustawienia-RRRR-MM-DD_GG-MM-SS.json", () => {
    expect(exportFileName("przyciski-plus", NOW)).toBe("przyciski-plus-ustawienia-2026-12-24_14-35-07.json");
  });
  it("plik ma nagłówek i klucze pamięci pluginu: układy, schowanie, przełącznik", () => {
    const store = createStore(memory({ [KEYS.layouts]: { version: 1, active: "u1", layouts: [layout("u1", "Mój")] }, [KEYS.hidden]: true }));
    const file = JSON.parse(buildExport("przyciski-plus", "1.2.3", store.exportData(), NOW));
    expect(file).toMatchObject({ format: "arkadia-plugin-settings", formatVersion: 1, plugin: "przyciski-plus", pluginVersion: "1.2.3" });
    expect(file.exportedAt).toMatch(/^2026-12-24T14:35:07[+-]\d\d:\d\d$/);
    expect(Object.keys(file.data).sort()).toEqual([KEYS.hidden, KEYS.layouts, KEYS.toggle].sort());
    expect(file.data[KEYS.layouts].active).toBe("u1");
    expect(file.data[KEYS.layouts].layouts[0].name).toBe("Mój");
    expect(file.data[KEYS.hidden]).toBe(true);
    expect(file.data[KEYS.toggle]).toBe(true);
  });
  it("sanitizeStored: zepsute wpisy odpadają, znane klucze zostają sprawdzone", () => {
    const out = sanitizeStored({ [KEYS.layouts]: { active: 5, layouts: [layout("u1", "  "), "zły", { id: CLIENT_LAYOUT_ID, name: "x" }] }, [KEYS.hidden]: "tak", obcy: 1 });
    expect(out).not.toHaveProperty("obcy");
    expect(out[KEYS.hidden]).toBe(false);
    const l = out[KEYS.layouts] as { active: string; layouts: { name: string }[] };
    expect(l.layouts.map((x) => x.name)).toEqual(["Bez nazwy"]);
    expect(l.active).toBe("");
  });
  it("import odrzuca obcy format, inny plugin i nowszą wersję formatu", () => {
    expect(parseImport("{", "przyciski-plus").ok).toBe(false);
    expect(parseImport(JSON.stringify({ version: 1, buttons: [], categories: [] }), "przyciski-plus")).toEqual({ ok: false, error: "To nie jest plik z ustawieniami pluginu." });
    const other = buildExport("forge-plus", "1.0.0", {}, NOW);
    const r = parseImport(other, "przyciski-plus");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("forge-plus");
    const newer = JSON.stringify({ ...JSON.parse(buildExport("przyciski-plus", "1.0.0", {}, NOW)), formatVersion: 2 });
    expect(parseImport(newer, "przyciski-plus").ok).toBe(false);
  });
  it("import zastępuje wszystko: układy, wybrany układ, schowanie i przełącznik; brakujące klucze wracają do domyślnych", () => {
    const store = createStore(memory({ [KEYS.layouts]: { version: 1, active: "stary", layouts: [layout("stary", "Stary")] }, [KEYS.toggle]: false }));
    const file = buildExport("przyciski-plus", "1.0.0", { [KEYS.layouts]: { version: 1, active: "n2", layouts: [layout("n1", "Nowy 1"), layout("n2", "Nowy 2", "B")] } }, NOW);
    const r = parseImport(file, "przyciski-plus");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    let events = 0;
    store.subscribe(() => events++);
    store.replaceAll(r.data);
    expect(store.customLayouts().map((l) => l.name)).toEqual(["Nowy 1", "Nowy 2"]);
    expect(store.activeId).toBe("n2");
    expect(store.get().buttons[0].label).toBe("B");
    expect(store.showToggle).toBe(true);
    expect(store.hidden).toBe(false);
    expect(events).toBeGreaterThan(0);
  });
  it("import bez układów w pliku: zostają tylko wbudowane, wybrany „Aliasy klienta”", () => {
    const mem = memory({ [KEYS.layouts]: { version: 1, active: "stary", layouts: [layout("stary", "Stary")] } });
    const store = createStore(mem);
    store.replaceAll({});
    expect(store.customLayouts()).toEqual([]);
    expect(store.activeId).toBe(CLIENT_LAYOUT_ID);
    // zapisane w pamięci, więc po przeładowaniu tak samo
    expect(createStore(mem).customLayouts()).toEqual([]);
  });
  it("import w trybie edycji kończy tryb edycji (bez cofania do stanu sprzed importu)", () => {
    const store = createStore(memory());
    store.setEditMode(true);
    store.replaceAll({ [KEYS.layouts]: { version: 1, active: "n1", layouts: [layout("n1", "Nowy")] } });
    expect(store.editMode).toBe(false);
    store.cancelEdit();
    expect(store.activeId).toBe("n1");
  });
});
