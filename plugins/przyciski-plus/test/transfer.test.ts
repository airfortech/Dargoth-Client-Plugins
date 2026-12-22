import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, sanitizeConfig, type Config } from "../src/model";
import { exportConfig, importConfig } from "../src/transfer";

const sample: Config = sanitizeConfig({
  settings: { mode: "browser", anchor: 3, offX: 20, offY: 30, orientation: "vertical", maxSize: 300, maxUnit: "px", gap: 6 },
  buttons: [
    { id: "b1", label: "Ziola", kind: "category", categoryId: "c1" },
    { id: "b2", label: "Look", kind: "command", command: "ob" },
  ],
  categories: [{ id: "c1", title: "Ziola", sections: [{ id: "s1", title: "HP", buttons: [{ id: "x1", label: "Chivasso", command: "hp chivasso" }] }] }],
});

describe("transfer", () => {
  it("round-trip z ustawieniami", () => {
    const r = importConfig(exportConfig(sample, true), DEFAULT_CONFIG);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error(r.error);
    // id kategorii są odtwarzane przy imporcie, reszta ma być identyczna
    const strip = (c: Config) => JSON.parse(JSON.stringify(c, (k, v) => (k === "categoryId" ? undefined : v)));
    const norm = (c: Config) => ({ ...strip(c), categories: c.categories.map((x) => ({ ...strip({ settings: c.settings, buttons: [], categories: [x] }).categories[0], id: "" })) });
    expect(norm(r.config)).toEqual(norm(sample));
  });
  it("bez ustawień zachowuje obecne", () => {
    const r = importConfig(exportConfig(sample, false), DEFAULT_CONFIG);
    expect(r.ok && r.config.settings).toEqual(DEFAULT_CONFIG.settings);
    expect(r.ok && r.config.buttons.length).toBe(2);
  });
  it.each([
    ["zły json", "{nie json"],
    ["tablica", "[]"],
    ["inna wersja", JSON.stringify({ version: 99, buttons: [], categories: [] })],
    ["brak wersji", JSON.stringify({ buttons: [], categories: [] })],
    ["buttons jako string", JSON.stringify({ version: 1, buttons: "x", categories: [] })],
  ])("odrzuca: %s", (_n, text) => {
    const r = importConfig(text, sample);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.length).toBeGreaterThan(0);
  });
  it("powiązanie kategorii przetrwa import", () => {
    const r = importConfig(exportConfig(sample, true), DEFAULT_CONFIG);
    if (!r.ok) throw new Error(r.error);
    expect(r.config.categories.some((c) => c.id === r.config.buttons[0].categoryId)).toBe(true);
  });
});
