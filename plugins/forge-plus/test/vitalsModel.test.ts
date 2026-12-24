import { describe, expect, it } from "vitest";
import { levelOf, orderKeys, readVital, visibleVitals, VITAL_KEYS } from "../src/vitalsModel";

describe("readVital", () => {
  it("HP: gra liczy od 0, gracz od 1, progi 3 i 5", () => {
    expect(readVital("hp", 6)).toMatchObject({ value: 7, max: 7, level: "success" });
    expect(readVital("hp", 4)).toMatchObject({ value: 5, level: "warning" });
    expect(readVital("hp", 2)).toMatchObject({ value: 3, level: "danger" });
  });

  it("zmęczenie: im wyżej, tym gorzej", () => {
    expect(readVital("fatigue", 2).level).toBe("success");
    expect(readVital("fatigue", 5).level).toBe("warning");
    expect(readVital("fatigue", 8).level).toBe("danger");
  });

  it("stan spoczynkowy jest „zielony”, a skrajny na drugim końcu to alert", () => {
    expect(readVital("stuffed", 3)).toMatchObject({ level: "success", alert: false });
    expect(readVital("stuffed", 0)).toMatchObject({ level: "danger", alert: true });
    expect(readVital("encumbrance", 0)).toMatchObject({ level: "success", alert: false });
    expect(readVital("encumbrance", 6)).toMatchObject({ level: "danger", alert: true });
    expect(readVital("mana", 8).alert).toBe(false);
    expect(readVital("mana", 0)).toMatchObject({ level: "danger", alert: true });
  });

  it("wartość mieści się w granicach", () => {
    expect(readVital("mana", 99).value).toBe(8);
    expect(readVital("mana", -3).value).toBe(0);
  });

  it("progi 1/3 i 2/3", () => {
    expect(levelOf(3, 9, false, false)).toBe("danger");
    expect(levelOf(4, 9, false, false)).toBe("warning");
    expect(levelOf(7, 9, false, false)).toBe("success");
  });
});

describe("orderKeys", () => {
  it("kolejność gracza, potem reszta, bez powtórzeń i nieznanych", () => {
    const keys = orderKeys(["mana", "xxx", "hp", "mana"]);
    expect(keys.slice(0, 2)).toEqual(["mana", "hp"]);
    expect([...keys].sort()).toEqual([...VITAL_KEYS].sort());
  });
});

describe("visibleVitals", () => {
  it("zawsze wszystkie statystyki w kolejności, znane z wartością, reszta pusta", () => {
    const list = visibleVitals({ hp: 6, mana: 8, stuffed: 3 }, undefined, 1);
    expect(list.map((r) => r.key)).toEqual(VITAL_KEYS);
    expect(list[0]).toMatchObject({ key: "hp", value: 7, max: 7 });
    expect(list[0].unknown).toBeUndefined();
    expect(list.find((r) => r.key === "stuffed")?.unknown).toBeUndefined();
    expect(list.find((r) => r.key === "fatigue")).toMatchObject({ unknown: true, level: "success", alert: false, max: 9 });
  });

  it("bez żadnych danych (offline) wszystkie są puste, bez pulsowania", () => {
    const list = visibleVitals({}, undefined, undefined);
    expect(list).toHaveLength(VITAL_KEYS.length);
    expect(list.every((r) => r.unknown === true && r.level === "success" && !r.alert)).toBe(true);
  });

  it("forma znika u postaci bez formy, ale zostaje, gdy ma wartość albo nie wiadomo", () => {
    const has = (list: ReturnType<typeof visibleVitals>) => list.some((r) => r.key === "form");
    expect(has(visibleVitals({ form: 0 }, undefined, 0))).toBe(false);
    expect(has(visibleVitals({ form: 0 }, undefined, undefined))).toBe(false);
    expect(has(visibleVitals({ form: 0 }, undefined, 1))).toBe(true);
    expect(has(visibleVitals({ form: 2 }, undefined, 0))).toBe(true);
    expect(has(visibleVitals({}, undefined, undefined))).toBe(true);
    expect(has(visibleVitals({}, undefined, 0))).toBe(false);
  });

  it("zachowuje kolejność z ustawień", () => {
    expect(visibleVitals({ hp: 6, mana: 8 }, ["mana", "hp"], 1).map((r) => r.key).slice(0, 2)).toEqual(["mana", "hp"]);
  });
});
