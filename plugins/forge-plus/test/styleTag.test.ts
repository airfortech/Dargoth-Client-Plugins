import { describe, expect, it } from "vitest";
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
