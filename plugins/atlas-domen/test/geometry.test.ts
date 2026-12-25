import { describe, expect, it } from "vitest";
import { arcPath, centerOn, clampView, coverScale, fitScale, MAX_ZOOM, toMap, zoomAt } from "../src/geometry";
import { applyOverrides, fold, sanitizeOverrides } from "../src/places";

const MAP = { w: 1920, h: 1165 };
const STAGE = { w: 960, h: 800 };

describe("arcPath", () => {
  it("ten sam łuk w obie strony, statek wygięty mocniej", () => {
    const a = { x: 0, y: 0 };
    const b = { x: 100, y: 0 };
    const ab = arcPath(a, b, "ship", "a", "b");
    const ba = arcPath(b, a, "ship", "b", "a");
    const ctrl = (p: string) => p.split("Q")[1].split(" ")[0];
    expect(ctrl(ab)).toBe(ctrl(ba));
    expect(ctrl(ab)).toBe("50,22");
    expect(ctrl(arcPath(a, b, "carriage", "a", "b"))).toBe("50,9");
  });
});

describe("widok mapy", () => {
  it("dopasowanie: mapa mieści się i jest wyśrodkowana", () => {
    const fit = fitScale(STAGE, MAP);
    expect(fit).toBe(0.5);
    const v = clampView({ scale: 0.1, tx: 0, ty: 0 }, STAGE, MAP);
    expect(v.scale).toBe(0.5);
    expect(v.tx).toBe(0);
    expect(v.ty).toBeCloseTo((800 - 1165 * 0.5) / 2);
  });

  it("wypełnienie: mapa zajmuje całe okno, bez pasów", () => {
    // okno wyższe niż mapa: przy dopasowaniu są pasy u góry i u dołu
    const s = coverScale(STAGE, MAP);
    expect(s).toBeCloseTo(800 / 1165);
    const v = centerOn({ x: 960, y: 582.5 }, s, STAGE, MAP);
    expect(v.ty).toBeCloseTo(0);
    expect(MAP.w * v.scale).toBeGreaterThan(STAGE.w);
    expect(v.tx).toBeLessThan(0);
    expect(v.tx + MAP.w * v.scale).toBeCloseTo(STAGE.w - v.tx);
    // okno szersze niż mapa: pasy byłyby po bokach
    const wide = { w: 1600, h: 400 };
    const vw = centerOn({ x: 960, y: 582.5 }, coverScale(wide, MAP), wide, MAP);
    expect(vw.tx).toBeCloseTo(0);
    expect(MAP.w * vw.scale).toBeCloseTo(1600);
    expect(MAP.h * vw.scale).toBeGreaterThan(400);
    // okno o kształcie mapy: to samo co dopasowanie
    expect(coverScale({ w: 960, h: 582.5 }, MAP)).toBeCloseTo(fitScale({ w: 960, h: 582.5 }, MAP));
  });

  it("przybliżenie trzyma punkt pod kursorem", () => {
    const v0 = clampView({ scale: 0.5, tx: 0, ty: 0 }, STAGE, MAP);
    const before = toMap(v0, 400, 300);
    const v1 = zoomAt(v0, 400, 300, 2, STAGE, MAP);
    expect(v1.scale).toBe(1);
    const after = toMap(v1, 400, 300);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("nie przybliża ponad MAX_ZOOM i nie odsłania tła", () => {
    const v = zoomAt({ scale: 0.5, tx: 0, ty: 0 }, 0, 0, 1000, STAGE, MAP);
    expect(v.scale).toBe(0.5 * MAX_ZOOM);
    const panned = clampView({ ...v, tx: 500, ty: 500 }, STAGE, MAP);
    expect(panned.tx).toBe(0);
    expect(panned.ty).toBe(0);
    const far = clampView({ ...v, tx: -1e6, ty: -1e6 }, STAGE, MAP);
    expect(far.tx).toBe(STAGE.w - MAP.w * v.scale);
    expect(far.ty).toBe(STAGE.h - MAP.h * v.scale);
  });
});

describe("poprawki położeń", () => {
  const known = new Set(["wyzima", "mekan"]);
  it("odrzuca złe wpisy i przycina do grafiki", () => {
    const o = sanitizeOverrides(
      {
        wyzima: { map: "ishtar", x: 2500.4, y: -3 },
        mekan: { map: "ksiezyc", x: 1, y: 1 },
        nieznane: { map: "ishtar", x: 1, y: 1 },
        zle: "x",
      },
      known,
    );
    expect(o).toEqual({ wyzima: { map: "ishtar", x: 1920, y: 0 } });
    expect(sanitizeOverrides(null, known)).toEqual({});
  });

  it("nakłada poprawkę i oznacza miejsce", () => {
    const [p] = applyOverrides([{ id: "mekan", name: "Mekan", map: "ishtar", kind: "unplaced", labels: [] }], {
      mekan: { map: "stary", x: 10, y: 20 },
    });
    expect(p).toMatchObject({ map: "stary", x: 10, y: 20, edited: true });
  });
});

describe("fold", () => {
  it("ignoruje ogonki i wielkość liter", () => {
    expect(fold("Biały Most")).toBe("bialy most");
    expect(fold("Sucha Kępa")).toBe("sucha kepa");
  });
});
