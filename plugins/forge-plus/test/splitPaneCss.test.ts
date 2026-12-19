import { describe, expect, it } from "vitest";
import { SPLIT_PANE_CSS } from "../src/splitPaneCss";

describe("SPLIT_PANE_CSS", () => {
  it("działa tylko w Kuźni i daje panelowi pełny kolor, bez !important", () => {
    const css = SPLIT_PANE_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/^body\.theme-forged \.popup-split-bottom\s*\{\s*--popup-bg:\s*#[0-9a-f]{6}\s*;\s*\}/);
    expect(css).not.toContain("!important");
  });
});
