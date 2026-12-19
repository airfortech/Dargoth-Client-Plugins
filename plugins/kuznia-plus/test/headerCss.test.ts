import { describe, expect, it } from "vitest";
import { HEADER_CSS } from "../src/headerCss";
import { installStyle, removeStyle, type StyleHost } from "../src/styleTag";

function fakeHost() {
  const nodes: { id: string; textContent: string | null; remove(): void }[] = [];
  const host: StyleHost = {
    getElementById: (id) => nodes.find((n) => n.id === id) ?? null,
    createElement: () => {
      const node = { id: "", textContent: null as string | null, remove() { nodes.splice(nodes.indexOf(node), 1); } };
      return node;
    },
    head: { appendChild: (n) => nodes.push(n as (typeof nodes)[number]) },
  };
  return { host, nodes };
}

describe("HEADER_CSS", () => {
  it("dotyczy tylko Kuźni i zwężonego nagłówka", () => {
    const selectors = HEADER_CSS.split("{").slice(0, -1).map((s) => s.split("}").pop()!.trim());
    for (const selector of selectors) {
      expect(selector.startsWith(".theme-forged ")).toBe(true);
      expect(selector).toContain("managed-panel__header--stacked");
    }
  });

  it("przebija regułę Kuźni (jedna klasa więcej, bez !important)", () => {
    expect(HEADER_CSS).not.toContain("!important");
    const forged = ".theme-forged .managed-panel .managed-panel__header".split(".").length - 1;
    const ours = HEADER_CSS.trim().split("{")[0].trim().split(".").length - 1;
    expect(ours).toBeGreaterThan(forged);
  });

  it("zwalnia sztywną wysokość 38px", () => {
    expect(HEADER_CSS).toContain("height: auto");
  });
});

describe("installStyle", () => {
  it("wstawia jeden styl, nawet po ponownej instalacji, i go zdejmuje", () => {
    const { host, nodes } = fakeHost();
    installStyle(host, "x", "a{}");
    installStyle(host, "x", "b{}");
    expect(nodes).toHaveLength(1);
    expect(nodes[0].textContent).toBe("b{}");
    removeStyle(host, "x");
    expect(nodes).toHaveLength(0);
  });
});
