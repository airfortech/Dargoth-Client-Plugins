import { describe, expect, it } from "vitest";
import { anchorCol, anchorOf, anchorRow, offsetLabels, type Anchor } from "../../../shared/placement";

describe("shared/placement", () => {
  it("anchorOf jest odwrotnością anchorCol/anchorRow dla wszystkich 9 pól", () => {
    for (const a of [1, 2, 3, 4, 5, 6, 7, 8, 9] as Anchor[]) expect(anchorOf(anchorCol(a) as 0 | 1 | 2, anchorRow(a) as 0 | 1 | 2)).toBe(a);
  });
  it("opisy odsunięć zależą od krawędzi", () => {
    expect(offsetLabels(7)).toEqual({ x: "Odsunięcie od lewej", y: "Odsunięcie od góry" });
    expect(offsetLabels(3)).toEqual({ x: "Odsunięcie od prawej", y: "Odsunięcie od dołu" });
    expect(offsetLabels(5).x).toContain("ujemne");
  });
});
