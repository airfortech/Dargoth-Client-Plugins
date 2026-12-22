import { describe, expect, it } from "vitest";
import { availableTokens, buttonVars, colorCss, resolveHex, sanitizeColor, textFor } from "../src/colors";

const vars: Record<string, string> = { "--theme-accent": "#b8965a", "--blood": " #5c221b", "--theme-danger": "#b35d45", "--theme-text": "#cdbfa3", "--theme-ground": "#12100d" };
const read = (v: string) => vars[v] ?? "";

describe("kolory", () => {
  it("sanitizeColor przyjmuje hex i znane tokeny motywu", () => {
    expect(sanitizeColor("#A32222")).toBe("#a32222");
    expect(sanitizeColor("theme:blood")).toBe("theme:blood");
    expect(sanitizeColor("theme:nieznany")).toBe("");
    expect(sanitizeColor("red")).toBe("");
    expect(sanitizeColor("url(javascript:1)")).toBe("");
    expect(sanitizeColor(5)).toBe("");
  });
  it("colorCss: token to zmienna CSS, hex bez zmian, pusty to null", () => {
    expect(colorCss("theme:accent")).toBe("var(--theme-accent)");
    expect(colorCss("theme:blood")).toBe("var(--blood, var(--theme-accent))");
    expect(colorCss("#123456")).toBe("#123456");
    expect(colorCss("")).toBeNull();
  });
  it("resolveHex czyta wartość zmiennej motywu", () => {
    expect(resolveHex("theme:blood", read)).toBe("#5c221b");
    expect(resolveHex("theme:moss", read)).toBe("#b8965a"); // brak w motywie: akcent
  });
  it("tekst jasny na ciemnym tle i ciemny na jasnym", () => {
    expect(textFor("#1f3fbf")).toBe("#f4efe6");
    expect(textFor("#b8a520")).toBe("#141210");
    expect(textFor("#ffffff")).toBe("#141210");
    expect(textFor("#6da7da")).toBe("#141210"); // jasnoniebieski akcent domyślnego motywu
    expect(textFor("#3c4626")).toBe("#f4efe6"); // mech z Kuźni
  });
  it("availableTokens pokazuje tylko kolory, które motyw ma", () => {
    expect(availableTokens(read).map((t) => t.id)).toEqual(["accent", "danger", "blood"]);
  });
  const DARK = "color-mix(in srgb, var(--pp-bg) 28%, #000)";
  it("ciemny tekst to przyciemniony kolor przycisku (np. ciemny brąz na beżu), a nie czarny", () => {
    expect(buttonVars(["#b8a520"], read)).toEqual({ "--pp-bg": "#b8a520", "--pp-fg": DARK });
    expect(buttonVars(["#8a7350"], read)["--pp-fg"]).toBe(DARK);
  });
  it("automat woli jasny tekst na średnich kolorach (zielony, szary, morski), ciemny tylko na jasnych", () => {
    for (const c of ["#2e7d32", "#6b6b6b", "#1f7f86", "#1f3fbf", "#a32222"]) expect(buttonVars([c], read)["--pp-fg"]).toBe("var(--theme-text)");
    for (const c of ["#b8a520", "#b0b0b0", "#ffffff"]) expect(buttonVars([c], read)["--pp-fg"]).toBe(DARK);
  });
  it("kolor z motywu: jasny tekst motywu na ciemnej krwi", () => {
    expect(buttonVars(["", "theme:blood"], read)).toEqual({ "--pp-bg": "var(--blood, var(--theme-accent))", "--pp-fg": "var(--theme-text)" });
    expect(buttonVars(["", ""], read)).toEqual({});
  });
  it("ręczny wybór tekstu ma pierwszeństwo przed automatem", () => {
    expect(buttonVars(["#b8a520"], read, "light")["--pp-fg"]).toBe("var(--theme-text)");
    expect(buttonVars(["#1f3fbf"], read, "dark")["--pp-fg"]).toBe(DARK);
  });
  it("przycisk bez koloru: automat zostawia styl motywu, ręczny wybór daje tekst motywu albo jego tło", () => {
    expect(buttonVars([""], read, "")).toEqual({});
    expect(buttonVars([""], read, "light")).toEqual({ "--pp-fg": "var(--theme-text)" });
    expect(buttonVars([""], read, "dark")).toEqual({ "--pp-fg": "var(--theme-ground)" });
  });
  it("motyw jasny (ciemny tekst motywu): ciemny niebieski dostaje jasny tekst (tło motywu)", () => {
    const light: Record<string, string> = { "--theme-text": "#2a2418", "--theme-ground": "#f3ead6" };
    const r = (v: string) => light[v] ?? "";
    expect(buttonVars(["#1f3fbf"], r)["--pp-fg"]).toBe("var(--theme-ground)");
    expect(buttonVars(["#b8a520"], r)["--pp-fg"]).toBe(DARK);
  });
});
