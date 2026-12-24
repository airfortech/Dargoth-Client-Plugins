import { describe, expect, it } from "vitest";
import { DEFAULTS, SCHEMA, sanitize } from "../src/settings";

const fields = SCHEMA.flatMap((s) => s.fields);

describe("SCHEMA", () => {
  it("opisuje każde ustawienie dokładnie raz", () => {
    const keys = fields.map((f) => f.key).sort();
    expect(keys).toEqual(Object.keys(DEFAULTS).sort());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("wartości domyślne mieszczą się w granicach i mają właściwy typ", () => {
    for (const field of fields) {
      const value = DEFAULTS[field.key];
      if (field.type === "toggle") expect(typeof value).toBe("boolean");
      else {
        expect(typeof value).toBe("number");
        expect(value as number).toBeGreaterThanOrEqual(field.min);
        expect(value as number).toBeLessThanOrEqual(field.max);
      }
    }
  });
});

describe("sanitize", () => {
  it("brak albo śmieci: ustawienia domyślne", () => {
    for (const raw of [undefined, null, 5, "x", [], {}]) expect(sanitize(raw)).toEqual(DEFAULTS);
  });

  it("zachowuje poprawne wartości", () => {
    const s = sanitize({ footer: false, valueSize: 16, vitalsPerRow: 3 });
    expect(s.footer).toBe(false);
    expect(s.valueSize).toBe(16);
    expect(s.vitalsPerRow).toBe(3);
  });

  it("liczby wpadają w granice, nieliczby i zły typ są ignorowane", () => {
    const s = sanitize({ valueSize: 999, rowGap: -4, nameSize: "duże", lineHeight: NaN });
    expect(s.valueSize).toBe(24);
    expect(s.rowGap).toBe(0);
    expect(s.nameSize).toBe(DEFAULTS.nameSize);
    expect(s.lineHeight).toBe(DEFAULTS.lineHeight);
  });

  it("nieznane klucze odpadają", () => {
    expect("obcy" in sanitize({ obcy: 1 })).toBe(false);
  });
});
