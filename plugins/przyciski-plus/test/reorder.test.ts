import { expect, it } from "vitest";
import { moveItem } from "../src/reorder";

it("przesuwa element", () => expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]));
it("przycina indeksy", () => expect(moveItem(["a", "b"], 5, 0)).toEqual(["b", "a"]));
it("from===to to kopia", () => {
  const l = ["a", "b"];
  const r = moveItem(l, 1, 1);
  expect(r).toEqual(l);
  expect(r).not.toBe(l);
});
