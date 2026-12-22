import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, sanitizeConfig } from "../src/model";
import * as ops from "../src/editorOps";

describe("editorOps", () => {
  it("dodaje przycisk główny", () => {
    expect(ops.addMainButton(DEFAULT_CONFIG).buttons.length).toBe(1);
  });
  it("usunięcie kategorii czyści categoryId, przycisk zostaje", () => {
    let c = ops.addCategory(DEFAULT_CONFIG);
    const id = c.categories[0].id;
    c = ops.addMainButton(c);
    c = ops.patchMainButton(c, c.buttons[0].id, { kind: "category", categoryId: id });
    c = ops.removeCategory(c, id);
    expect(c.categories.length).toBe(0);
    expect(c.buttons[0]).toMatchObject({ kind: "category", categoryId: "" });
  });
  it("sekcje i przyciski w kategorii", () => {
    let c = ops.addCategory(DEFAULT_CONFIG);
    const cat = c.categories[0].id;
    c = ops.addSection(c, cat);
    const [s1, s2] = c.categories[0].sections.map((s) => s.id);
    c = ops.addCatButton(c, cat, s1);
    c = ops.addCatButton(c, cat, s1);
    const b = c.categories[0].sections[0].buttons;
    c = ops.moveCatButton(c, cat, s1, b[0].id, 1);
    expect(c.categories[0].sections[0].buttons[1].id).toBe(b[0].id);
    c = ops.patchCatButton(c, cat, s1, b[0].id, { label: "X", command: "y" });
    expect(c.categories[0].sections[0].buttons[1]).toMatchObject({ label: "X", command: "y" });
    c = ops.removeSection(c, cat, s2);
    expect(c.categories[0].sections.length).toBe(1);
    expect(sanitizeConfig(c)).toEqual(c);
  });
  it("moveMainButton na brzegu nic nie psuje", () => {
    let c = ops.addMainButton(ops.addMainButton(DEFAULT_CONFIG));
    const first = c.buttons[0].id;
    c = ops.moveMainButton(c, first, -1);
    expect(c.buttons[0].id).toBe(first);
    expect(ops.moveMainButton(c, "brak", 1)).toBe(c);
  });
});
