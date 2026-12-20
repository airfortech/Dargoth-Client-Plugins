import { describe, expect, it } from "vitest";
import TRANSPORTS from "../src/data/transports.json";
import { PLACES } from "../src/data/placesData";
import { customToDef, newCustomId, sanitizeCustom } from "../src/custom";
import { connectionsFrom, type Transport } from "../src/connections";
import { labelIndex, normLabel, resolver } from "../src/places";

const transports = TRANSPORTS as Transport[];

describe("własne miejsca", () => {
  it("z pamięci przyjmuje tylko poprawne wpisy", () => {
    const raw = [
      { id: "w-przelecz", name: "  Przełęcz  ", map: "ishtar", note: "nad   Rivią" },
      { id: "w-przelecz", name: "Duplikat", map: "ishtar" },
      { id: "novigrad", name: "Podszywka", map: "ishtar" },
      { id: "w-x", name: "", map: "ishtar" },
      { id: "w-y", name: "Gdzieś", map: "ksiezyc" },
      "śmieć",
    ];
    expect(sanitizeCustom(raw)).toEqual([{ id: "w-przelecz", name: "Przełęcz", map: "ishtar", note: "nad Rivią" }]);
    expect(sanitizeCustom(null)).toEqual([]);
  });

  it("id z nazwy, bez powtórzeń", () => {
    expect(newCustomId("Przełęcz", new Set())).toBe("w-przelecz");
    expect(newCustomId("Przełęcz", new Set(["w-przelecz"]))).toBe("w-przelecz-2");
    expect(newCustomId("!!!", new Set())).toBe("w-miejsce");
  });

  it("nazwa z polskimi znakami i bez cudzysłowów pasuje do przystanku z gry", () => {
    expect(normLabel("Przełęcz")).toBe(normLabel("Przelecz"));
    expect(normLabel("Pod piegowatą elfką")).toBe(normLabel("'Pod piegowata elfka'"));
  });

  it("dopasowanie nazw nie łączy dwóch różnych miejsc wbudowanych", () => {
    const seen = new Map<string, string>();
    for (const p of PLACES)
      for (const l of p.labels) {
        const k = normLabel(l);
        expect(seen.get(k) ?? p.id).toBe(p.id);
        seen.set(k, p.id);
      }
  });

  it("własne miejsce „Przełęcz” dostaje połączenie dyliżansem z trasy Carreras – Rivia – Scala", () => {
    const own = customToDef({ id: "w-przelecz", name: "Przełęcz", map: "ishtar", note: "" });
    const resolve = resolver(labelIndex([own, ...PLACES]));
    const c = connectionsFrom("w-przelecz", transports, resolve);
    expect(c.carriage.map((d) => d.placeId)).toContain("rivia");
  });

  it("wbudowane miejsce wygrywa z własnym o tej samej nazwie", () => {
    const own = customToDef({ id: "w-novigrad", name: "Novigrad", map: "ishtar", note: "" });
    const resolve = resolver(labelIndex([own, ...PLACES]));
    expect(resolve("Novigrad")).toBe("novigrad");
  });
});
