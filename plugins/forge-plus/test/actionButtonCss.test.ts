import { describe, expect, it } from "vitest";
import { ACTION_BUTTON_CSS } from "../src/actionButtonCss";

describe("ACTION_BUTTON_CSS", () => {
  const css = ACTION_BUTTON_CSS.replace(/\/\*[\s\S]*?\*\//g, "");

  it("działa tylko w Kuźni, w oknach, także po najechaniu, i ustawia kolor tekstu", () => {
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
    expect(selectors).toHaveLength(2);
    for (const sel of selectors) expect(sel).toMatch(/^body\.theme-forged \.managed-panel \.popup-btn\.popup-btn--solid(:hover)?$/);
    expect(css).toMatch(/color:\s*#[0-9a-f]{6}/);
    expect(css).not.toContain("!important");
  });
});
