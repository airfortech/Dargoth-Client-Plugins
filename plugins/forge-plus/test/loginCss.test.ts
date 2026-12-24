import { describe, expect, it } from "vitest";
import { LOGIN_CSS } from "../src/loginCss";

describe("LOGIN_CSS", () => {
  it("działa tylko w Forge i tylko przy otwartym logowaniu, bez !important", () => {
    const css = LOGIN_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/^body\.theme-forged\.auth-open :is\(\.floating-window-root, \.widget-layer\)\s*\{\s*visibility:\s*hidden;\s*\}/);
    expect(css).not.toContain("!important");
  });
});
