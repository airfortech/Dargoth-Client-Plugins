// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { afterHalf, clearPlaceholder, endDrag, phIndex, placeholder, slotIndex, track } from "../src/dnd";

afterEach(() => (document.body.innerHTML = ""));

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
/** Element z ustalonym położeniem (jsdom nie liczy układu). */
function at(el: HTMLElement, r: { left: number; top: number; width: number; height: number }) {
  el.getBoundingClientRect = () => ({ ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top, toJSON() {} }) as DOMRect;
  return el;
}

describe("afterHalf", () => {
  it("poziomo liczy się x, pionowo y", () => {
    expect(afterHalf(rect(100, 0, 50, 20), 124, 0, "x")).toBe(false);
    expect(afterHalf(rect(100, 0, 50, 20), 126, 0, "x")).toBe(true);
    expect(afterHalf(rect(0, 100, 50, 20), 999, 109, "y")).toBe(false);
    expect(afterHalf(rect(0, 100, 50, 20), 0, 111, "y")).toBe(true);
  });
});

describe("slotIndex (puste miejsce kontenera)", () => {
  // dwie linie: [0][1] / [2]
  const rows = [rect(0, 0, 50, 20), rect(60, 0, 50, 20), rect(0, 30, 50, 20)];
  it("poziomo z zawijaniem: przed pierwszym elementem dalej niż wskaźnik", () => {
    expect(slotIndex(rows, 5, 10, "x")).toBe(0);
    expect(slotIndex(rows, 40, 10, "x")).toBe(1);
    expect(slotIndex(rows, 200, 10, "x")).toBe(2); // za końcem pierwszej linii
    expect(slotIndex(rows, 200, 40, "x")).toBe(3);
  });
  it("pionowo: kolumny", () => {
    const cols = [rect(0, 0, 50, 20), rect(0, 30, 50, 20), rect(60, 0, 50, 20)];
    expect(slotIndex(cols, 10, 35, "y")).toBe(1);
    expect(slotIndex(cols, 10, 200, "y")).toBe(2);
    expect(slotIndex(cols, 70, 200, "y")).toBe(3);
  });
});

describe("znacznik miejsca", () => {
  function row(n: number) {
    const c = document.createElement("div");
    document.body.appendChild(c);
    const items = Array.from({ length: n }, (_, i) => {
      const b = at(document.createElement("button"), rect(i * 60, 0, 50, 20));
      b.className = "pp-btn";
      b.dataset.i = String(i);
      c.appendChild(b);
      return b;
    });
    return { c, items };
  }
  const slot = (c: HTMLElement) => ({ container: c, sel: ".pp-btn", axis: "x" as const, kind: "btn" as const });

  it("nad drugą połową elementu staje za nim; źródło znika, indeks liczy się bez źródła", () => {
    const { c, items } = row(3);
    items[0].classList.add("pp-drag-src");
    track(document, slot(c), items[2], 175, 5);
    const ph = placeholder(document)!;
    expect(ph.parentElement).toBe(c);
    expect(ph.previousElementSibling).toBe(items[2]);
    expect(ph.style.width).toBe("50px");
    expect(items[0].classList.contains("pp-hidden")).toBe(true);
    expect(phIndex(document, c, ".pp-btn")).toBe(2);
    // nad samym znacznikiem: bez zmian
    track(document, slot(c), ph, 0, 0);
    expect(ph.previousElementSibling).toBe(items[2]);
    // nad pierwszą połową elementu 1: przed nim
    track(document, slot(c), items[1], 61, 5);
    expect(phIndex(document, c, ".pp-btn")).toBe(0);
  });
  it("zdjęcie znacznika pokazuje źródło z powrotem; koniec przeciągania sprząta", () => {
    const { c, items } = row(2);
    items[1].classList.add("pp-drag-src");
    track(document, slot(c), items[0], 5, 5);
    clearPlaceholder(document);
    expect(placeholder(document)).toBeNull();
    expect(items[1].classList.contains("pp-hidden")).toBe(false);
    track(document, slot(c), items[0], 5, 5);
    endDrag(document);
    expect(placeholder(document)).toBeNull();
    expect(c.querySelector(".pp-drag-src")).toBeNull();
  });
  it("w innym kontenerze indeks null", () => {
    const a = row(1);
    const b = row(1);
    a.items[0].classList.add("pp-drag-src");
    track(document, slot(b.c), b.items[0], 45, 5);
    expect(phIndex(document, a.c, ".pp-btn")).toBeNull();
    expect(phIndex(document, b.c, ".pp-btn")).toBe(1);
  });
});
