import { describe, expect, it } from "vitest";
import { DEFAULTS, MODES, NOT_COLLAPSED, SCHEMA, WINDOW_KEYS, sanitize, sanitizeCollapsed, sanitizeFold } from "../src/settings";

const fields = SCHEMA.flatMap((s) => s.fields);

describe("SCHEMA", () => {
  it("opisuje każde okno dokładnie raz", () => {
    expect(fields.map((f) => f.key).sort()).toEqual([...WINDOW_KEYS].sort());
  });

  it("każde pole oferuje wszystkie tryby", () => {
    for (const f of fields) expect(f.options.map((o) => o.value)).toEqual(MODES);
  });

  it("domyślnie linię można przesunąć na sam dół we wszystkich oknach", () => {
    expect(Object.values(DEFAULTS).every((m) => m === "toBottom")).toBe(true);
  });
});

describe("sanitize", () => {
  it("brak albo śmieci: ustawienia domyślne", () => {
    for (const raw of [undefined, null, 5, "x", [], {}]) expect(sanitize(raw)).toEqual(DEFAULTS);
  });

  it("zachowuje poprawne tryby, ignoruje złe", () => {
    expect(sanitize({ main: "off", combat: "toBottom", chat: "nie wiem", other: 3 })).toEqual({
      main: "off",
      combat: "toBottom",
      chat: DEFAULTS.chat,
      other: DEFAULTS.other,
    });
  });

  it("nieznane klucze odpadają", () => {
    expect("obcy" in sanitize({ obcy: 1 })).toBe(false);
  });

  it("rozumie format z 0.1.0 (opcje tylko głównego okna)", () => {
    expect(sanitize({ hideSplitLine: true, splitLineToBottom: true }).main).toBe("off");
    expect(sanitize({ splitLineToBottom: true }).main).toBe("toBottom");
    expect(sanitize({ main: "default", hideSplitLine: true }).main).toBe("default");
  });
});

describe("sanitizeCollapsed", () => {
  const settings = { main: "toBottom" as const, combat: "off" as const, chat: "default" as const, other: "default" as const };

  it("schowany bywa tylko panel okna w trybie „na sam dół”", () => {
    const all = { main: true, combat: true, chat: true, other: true };
    expect(sanitizeCollapsed(all, settings)).toEqual({ main: true, combat: false, chat: false, other: false });
  });

  it("śmieci dają brak schowanych", () => {
    for (const raw of [undefined, null, 1, "x", {}, { main: "tak" }]) expect(sanitizeCollapsed(raw, settings)).toEqual(NOT_COLLAPSED);
  });
});

describe("sanitizeFold", () => {
  it("zna trzy tryby, resztę traktuje jak domyślne „zawsze”, a `false` jak „bez zawijania”", () => {
    expect(sanitizeFold("off")).toBe("off");
    expect(sanitizeFold("narrow")).toBe("narrow");
    expect(sanitizeFold("always")).toBe("always");
    for (const raw of [undefined, null, 3, "x", {}]) expect(sanitizeFold(raw)).toBe("always");
    expect(sanitizeFold(false)).toBe("off");
  });
  it("wartość `true` z wersji 0.4.0 znaczy „zawsze”", () => {
    expect(sanitizeFold(true)).toBe("always");
  });
});
