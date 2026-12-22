import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, sanitizeConfig } from "../src/model";

describe("sanitizeConfig", () => {
  it("undefined daje domyślną konfigurację", () => {
    expect(sanitizeConfig(undefined)).toEqual(DEFAULT_CONFIG);
  });
  it("zły anchor i orientation wracają do domyślnych", () => {
    const s = sanitizeConfig({ settings: { anchor: 42, orientation: 5 } }).settings;
    expect(s.anchor).toBe(7);
    expect(s.orientation).toBe("horizontal");
  });
  it("przycisk bez id dostaje unikalne id", () => {
    const c = sanitizeConfig({ buttons: [{ label: "a", kind: "command", command: "x" }, { label: "b", kind: "command", command: "y" }] });
    expect(c.buttons[0].id).toBeTruthy();
    expect(c.buttons[0].id).not.toBe(c.buttons[1].id);
  });
  it("kategoria bez categoryId zostaje, teksty są przycinane", () => {
    const c = sanitizeConfig({ buttons: [{ id: "1", label: "x".repeat(200), kind: "category", command: "y".repeat(900) }] });
    expect(c.buttons[0].kind).toBe("category");
    expect(c.buttons[0].categoryId).toBe("");
    expect(c.buttons[0].label.length).toBe(80);
    expect(c.buttons[0].command.length).toBe(500);
  });
  it("kolory przycisków i domyślny kolor przechodzą przez sanitize", () => {
    const c = sanitizeConfig({
      settings: { buttonColor: "theme:accent" },
      buttons: [{ id: "a", color: "#ABCDEF" }, { id: "b", color: "zielony" }],
      categories: [{ sections: [{ buttons: [{ color: "theme:blood" }] }] }],
    });
    expect(c.settings.buttonColor).toBe("theme:accent");
    expect(c.buttons.map((b) => b.color)).toEqual(["#abcdef", ""]);
    expect(c.categories[0].sections[0].buttons[0].color).toBe("theme:blood");
  });
  it("strona okienka kategorii: domyślnie pod panelem, zła wartość wraca do domyślnej", () => {
    expect(sanitizeConfig({}).settings.popupSide).toBe("below");
    expect(sanitizeConfig({ settings: { popupSide: "left" } }).settings.popupSide).toBe("left");
    expect(sanitizeConfig({ settings: { popupSide: "x" } }).settings.popupSide).toBe("below");
  });
  it("ręczny kolor tekstu (Auto/Jasny/Ciemny) przechodzi przez sanitize", () => {
    const c = sanitizeConfig({
      buttons: [{ id: "a", textTone: "dark" }, { id: "b", textTone: "x" }],
      categories: [{ sections: [{ buttons: [{ textTone: "light" }] }] }],
    });
    expect(c.buttons.map((b) => b.textTone)).toEqual(["dark", ""]);
    expect(c.categories[0].sections[0].buttons[0].textTone).toBe("light");
  });
  it("duplikaty id są rozdzielane", () => {
    const c = sanitizeConfig({ buttons: [{ id: "a", label: "1" }, { id: "a", label: "2" }] });
    expect(c.buttons[0].id).not.toBe(c.buttons[1].id);
  });
  it("śmieci nie rzucają", () => {
    expect(() => sanitizeConfig({ settings: null, buttons: "x", categories: [null, 5, { sections: "q" }] })).not.toThrow();
    expect(() => sanitizeConfig(42)).not.toThrow();
    expect(() => sanitizeConfig([])).not.toThrow();
  });
});
