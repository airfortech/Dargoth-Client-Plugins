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
  it("dodawanie z podanym id (formularz otwiera się dla nowego przycisku/kategorii)", () => {
    let c = ops.addMainButton(DEFAULT_CONFIG, "nowy-1");
    expect(c.buttons[0].id).toBe("nowy-1");
    c = ops.addCategory(c, "kat-1");
    expect(c.categories[0].id).toBe("kat-1");
    const sec = c.categories[0].sections[0].id;
    c = ops.addCatButton(c, "kat-1", sec, "btn-1");
    expect(c.categories[0].sections[0].buttons[0].id).toBe("btn-1");
  });
  it("przenoszenie przycisku między sekcjami", () => {
    let c = ops.addCategory(DEFAULT_CONFIG, "k");
    c = ops.addSection(c, "k");
    const [s1, s2] = c.categories[0].sections.map((s) => s.id);
    c = ops.addCatButton(c, "k", s1, "a");
    c = ops.addCatButton(c, "k", s1, "b");
    c = ops.addCatButton(c, "k", s2, "x");
    c = ops.moveCatButtonTo(c, "k", s1, 0, s2, 0);
    expect(c.categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["b"]);
    expect(c.categories[0].sections[1].buttons.map((b) => b.id)).toEqual(["a", "x"]);
    // na koniec sekcji (indeks poza zakresem)
    c = ops.moveCatButtonTo(c, "k", s2, 0, s1, 99);
    expect(c.categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["b", "a"]);
    // w tej samej sekcji
    c = ops.moveCatButtonTo(c, "k", s1, 0, s1, 1);
    expect(c.categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["a", "b"]);
    // zły indeks: bez zmian
    expect(ops.moveCatButtonTo(c, "k", s1, 9, s2, 0)).toBe(c);
  });
  it("wstawianie przycisku obok (zaraz za wskazanym)", () => {
    let c = ops.addMainButton(ops.addMainButton(DEFAULT_CONFIG, "a"), "b");
    c = ops.insertMainButtonAfter(c, "a", "n");
    expect(c.buttons.map((b) => b.id)).toEqual(["a", "n", "b"]);
    c = ops.insertMainButtonAfter(c, "brak", "z");
    expect(c.buttons.at(-1)!.id).toBe("z");
    let k = ops.addCategory(DEFAULT_CONFIG, "k");
    const s = k.categories[0].sections[0].id;
    k = ops.addCatButton(ops.addCatButton(k, "k", s, "x"), "k", s, "y");
    k = ops.insertCatButtonAfter(k, "k", s, "x", "m");
    expect(k.categories[0].sections[0].buttons.map((b) => b.id)).toEqual(["x", "m", "y"]);
  });
  it("nowa sekcja nie ma nazwy (tylko podpowiedź w polu)", () => {
    const c = ops.addSection(ops.addCategory(DEFAULT_CONFIG, "k"), "k");
    expect(c.categories[0].sections.map((s) => s.title)).toEqual(["", ""]);
  });
  it("przenoszenie sekcji (na pozycję i o krok)", () => {
    let c = ops.addCategory(DEFAULT_CONFIG, "k");
    c = ops.addSection(ops.addSection(c, "k"), "k");
    const [a, b, d] = c.categories[0].sections.map((s) => s.id);
    c = ops.moveSectionTo(c, "k", 0, 2);
    expect(c.categories[0].sections.map((s) => s.id)).toEqual([b, d, a]);
    c = ops.moveSection(c, "k", a, -1);
    expect(c.categories[0].sections.map((s) => s.id)).toEqual([b, a, d]);
    c = ops.moveSection(c, "k", b, -1); // na brzegu: bez zmian
    expect(c.categories[0].sections.map((s) => s.id)).toEqual([b, a, d]);
    expect(ops.moveSection(c, "k", "brak", 1)).toBe(c);
  });
});
