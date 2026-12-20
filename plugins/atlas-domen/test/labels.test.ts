import { describe, expect, it } from "vitest";
import { autoPlace, labelBox, sanitizeLabels } from "../src/labels";

describe("napisy miast", () => {
  it("prostokąt napisu z prawej i z lewej kropki", () => {
    expect(labelBox(6, 50).x0).toBe(11);
    expect(labelBox(4, 50).x1).toBe(-11);
    const top = labelBox(8, 40);
    expect(top.x0).toBe(-20);
    expect(top.y1).toBeLessThan(0);
  });

  it("samotne miasto ma napis z prawej", () => {
    expect(autoPlace([{ id: "a", x: 100, y: 100, w: 60 }]).get("a")).toBe(6);
  });

  it("dwa miasta obok siebie (jak Bodrog i Rozrog) dostają napisy, które się nie nakładają", () => {
    const items = [
      { id: "bodrog", x: 200, y: 200, w: 60 },
      { id: "rozrog", x: 190, y: 206, w: 60 },
    ];
    const pos = autoPlace(items);
    const box = (id: string) => {
      const it = items.find((i) => i.id === id)!;
      const b = labelBox(pos.get(id)!, it.w);
      return { x0: b.x0 + it.x, x1: b.x1 + it.x, y0: b.y0 + it.y, y1: b.y1 + it.y };
    };
    const a = box("bodrog");
    const b = box("rozrog");
    const overlapX = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const overlapY = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    expect(overlapX <= 0 || overlapY <= 0).toBe(true);
  });

  it("przy prawej krawędzi mapy napis idzie w lewo", () => {
    expect(autoPlace([{ id: "a", x: 990, y: 100, w: 80 }], { w: 1000, h: 600 }).get("a")).toBe(4);
  });

  it("położenie ustawione przez gracza zostaje, nawet gdy nachodzi", () => {
    const pos = autoPlace([
      { id: "a", x: 100, y: 100, w: 60, fixed: 6 },
      { id: "b", x: 100, y: 100, w: 60, fixed: 6, priority: 9 },
    ]);
    expect(pos.get("a")).toBe(6);
    expect(pos.get("b")).toBe(6);
  });

  it("z pamięci przyjmuje tylko znane miasta i pozycje 1–9 bez 5", () => {
    const ids = new Set(["a", "b", "c", "d"]);
    expect(sanitizeLabels({ a: 3, b: 5, c: "7", d: 2.5, x: 1 }, ids)).toEqual({ a: 3 });
    expect(sanitizeLabels(null, ids)).toEqual({});
  });
});
