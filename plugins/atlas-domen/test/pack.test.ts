import { describe, expect, it } from "vitest";
import { applyPack, changeTitle, describeValue, hasData, packChanges, packId, readPack, stable, type PackData } from "../src/pack";

const camp = { kind: "places", places: ["campogrotta"] };
const campAli = { kind: "places", places: ["campogrotta", "alimento"] };
const pt = (room: number, x: number, extra = {}) => ({ area: "Polnocna Tilea", iid: `i${room}`, room, gx: 0, gy: 0, map: "stary", x, y: 1000, ...extra });
const kinds = (c: ReturnType<typeof packChanges>) => Object.fromEntries(c.map((x) => [x.id, `${x.kind}:${x.take}`]));

describe("zestaw z pluginu", () => {
  it("stable nie zależy od kolejności pól", () => {
    expect(stable({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe(stable({ a: [1, { c: 3, d: 2 }], b: 1 }));
    expect(packId({ obszary: { A: camp } })).toBe(packId({ obszary: { A: camp } }));
    expect(packId({ obszary: { A: camp } })).not.toBe(packId({ obszary: { A: campAli } }));
  });

  it("pierwszy raz: nowe wpisy do wzięcia, inne wersje gracza do wyboru", () => {
    const mine: PackData = { obszary: { Campogrotta: campAli, Moje: { kind: "none" } } };
    const pack: PackData = { obszary: { Campogrotta: camp, Kislev: camp }, polozenia: { faroe: { map: "ishtar", x: 1, y: 2 } } };
    expect(kinds(packChanges(null, mine, pack))).toEqual({
      "obszary|Campogrotta": "choice:false",
      "obszary|Kislev": "add:true",
      "polozenia|faroe": "add:true",
    });
  });

  it("trzy wersje: nieruszane idzie za zestawem, zmiany gracza zostają", () => {
    const base: PackData = { obszary: { A: camp, B: camp, C: camp, D: camp, E: camp, F: camp } };
    const mine: PackData = { obszary: { A: camp, B: campAli, C: campAli, E: camp, F: campAli, G: camp } };
    const pack: PackData = { obszary: { A: campAli, B: camp, C: { kind: "none" }, D: campAli, H: camp } };
    // A: gracz nie ruszał, zestaw zmienił → update; B: gracz zmienił, zestaw nie → nic;
    // C: obaj zmienili → wybór; D: gracz usunął, zestaw zmienił → wybór;
    // E: zestaw usunął, gracz nie ruszał → remove; F: zestaw usunął, gracz zmienił → wybór;
    // G: tylko gracza → nic; H: nowy → add.
    expect(kinds(packChanges(base, mine, pack))).toEqual({
      "obszary|A": "update:true",
      "obszary|C": "choice:false",
      "obszary|D": "choice:false",
      "obszary|E": "remove:true",
      "obszary|F": "choice:false",
      "obszary|H": "add:true",
    });
  });

  it("gracz usunął wpis, którego zestaw nie zmienił: nie wraca", () => {
    const base: PackData = { kalibracja: [pt(1, 10)] };
    expect(packChanges(base, { kalibracja: [] }, base)).toEqual([]);
  });

  it("ten sam wpis u gracza i w zestawie nie jest zmianą", () => {
    const pack: PackData = { kalibracja: [pt(1, 10)], wlasne: [{ id: "w-a", name: "A", map: "stary", note: "" }] };
    expect(packChanges(null, JSON.parse(JSON.stringify(pack)), pack)).toEqual([]);
  });

  it("punkty kontrolne po lokacji: kolejność zostaje, nowe na końcu", () => {
    const base: PackData = { kalibracja: [pt(1, 10), pt(2, 20), pt(3, 30)] };
    const mine: PackData = { kalibracja: [pt(9, 90), pt(1, 10), pt(2, 20), pt(3, 30)] };
    const pack: PackData = { kalibracja: [pt(1, 11), pt(3, 30), pt(4, 40)] };
    const ch = packChanges(base, mine, pack);
    expect(kinds(ch)).toEqual({ "kalibracja|iid:i1": "update:true", "kalibracja|iid:i2": "remove:true", "kalibracja|iid:i4": "add:true" });
    const out = applyPack(mine, ch, (c) => c.take);
    expect((out.kalibracja as { room: number; x: number }[]).map((a) => `${a.room}:${a.x}`)).toEqual(["9:90", "1:11", "3:30", "4:40"]);
    expect(out.obszary).toBeUndefined();
  });

  it("applyPack bierze tylko wybrane, obiekty zostają z resztą wpisów gracza", () => {
    const mine: PackData = { obszary: { A: camp, Moje: { kind: "none" } } };
    const pack: PackData = { obszary: { A: campAli, B: camp } };
    const ch = packChanges(null, mine, pack);
    const out = applyPack(mine, ch, (c) => c.key === "B" || c.key === "A");
    expect(out.obszary).toEqual({ A: campAli, B: camp, Moje: { kind: "none" } });
    expect(applyPack(mine, ch, () => false)).toEqual({});
  });

  it("punkt kontrolny po internal_id, nie po numerze lokacji", () => {
    const pack: PackData = { kalibracja: [pt(1, 10)] };
    expect(packChanges(null, { kalibracja: [{ ...pt(1, 10), room: 777 }] }, pack).map((c) => c.kind)).toEqual(["choice"]);
    expect(packChanges(null, { kalibracja: [{ ...pt(1, 10), iid: "inny" }] }, pack).map((c) => c.kind)).toEqual(["add"]);
  });

  it("readPack i hasData", () => {
    const p = readPack({ plugin: "0.12.4", data: { obszary: { A: camp }, ustawienia: { gps: false } } });
    expect(Object.keys(p.data)).toEqual(["obszary"]);
    expect(hasData({ obszary: {}, kalibracja: [] })).toBe(false);
    expect(hasData({ wlasne: [{ id: "w-a" }] })).toBe(true);
  });

  it("opisy wpisów", () => {
    const name = (id: string) => ({ campogrotta: "Campogrotta", alimento: "Alimento" })[id] ?? id;
    expect(describeValue("obszary", campAli, name)).toBe("Campogrotta, Alimento");
    expect(describeValue("obszary", undefined, name)).toBe("usunięte");
    expect(describeValue("kalibracja", pt(5, 10, { place: "alimento" }), name)).toBe("Alimento: Stary Świat (10, 1000)");
    expect(describeValue("napisy", 9, name)).toBe("napis ↗");
    const c = packChanges(null, {}, { kalibracja: [pt(5, 10, { label: "Zamek" })] })[0];
    expect(changeTitle(c, name)).toBe("Polnocna Tilea · lokacja 5 (Zamek)");
  });
});
