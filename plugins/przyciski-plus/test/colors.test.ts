import { describe, expect, it } from "vitest";
import { availableTokens, buttonVars, colorCss, resolveHex, sanitizeColor, textFor } from "../src/colors";

const vars: Record<string, string> = { "--theme-accent": "#b8965a", "--blood": " #5c221b", "--theme-danger": "#b35d45" };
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
  it("buttonVars: kolor przycisku ma pierwszeństwo przed domyślnym, bez koloru nic", () => {
    expect(buttonVars(["#1f3fbf", "#ffffff"], read)).toEqual({ "--pp-bg": "#1f3fbf", "--pp-fg": "#f4efe6" });
    expect(buttonVars(["", "theme:blood"], read)).toEqual({ "--pp-bg": "var(--blood, var(--theme-accent))", "--pp-fg": "#f4efe6" });
    expect(buttonVars(["", ""], read)).toEqual({});
  });
});
