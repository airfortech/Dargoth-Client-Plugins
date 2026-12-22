import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, sanitizeSettings, type PanelSettings } from "../src/model";
import { anchorFromRect, fitFrame, frameLimits, frameInset, panelStyle, refRect, sizeFromPx } from "../src/layout";
import type { Measure } from "../../../shared/placement";

const view = { width: 1000, height: 600 };
const game = { left: 10, top: 20, width: 600, height: 400 };
const m: Measure = { view, game };
const S = (p: Partial<PanelSettings>): PanelSettings => ({ ...DEFAULT_SETTINGS, ...p });

describe("panelStyle", () => {
  it("lewy górny róg okna gry z odsunięciem w px", () => {
    const s = panelStyle(S({ anchor: 7, offX: 8, offY: 12 }), m);
    expect(s.left).toBe("18px");
    expect(s.top).toBe("32px");
    expect(s.right).toBeUndefined();
  });
  it("prawy dolny róg liczony od okna gry, nie od przeglądarki", () => {
    const s = panelStyle(S({ anchor: 3, offX: 5, offY: 7 }), m);
    expect(s.right).toBe(`${1000 - 610 + 5}px`);
    expect(s.bottom).toBe(`${600 - 420 + 7}px`);
  });
  it("odsunięcie w % okna gry", () => {
    const s = panelStyle(S({ anchor: 7, offX: 10, offXUnit: "%", offY: 50, offYUnit: "%" }), m);
    expect(s.left).toBe("70px");
    expect(s.top).toBe("220px");
  });
  it("środek: kotwica na środku i przesunięcie transformacją", () => {
    const s = panelStyle(S({ anchor: 5, offX: 0, offY: 0 }), m);
    expect(s.left).toBe("310px");
    expect(s.top).toBe("220px");
    expect(s.transform).toBe("translate(-50%, -50%)");
  });
  it("tryb przeglądarki ignoruje okno gry", () => {
    expect(panelStyle(S({ mode: "browser", anchor: 7, offX: 8, offY: 8 }), m).left).toBe("8px");
  });
  it("bez okna gry liczy od strony", () => {
    expect(panelStyle(S({ anchor: 7, offX: 8 }), { view, game: null }).left).toBe("8px");
  });
  it("poziomo: szerokość w % okna gry; pionowo: kolumna i wysokość", () => {
    expect(panelStyle(S({ maxSize: 50, maxUnit: "%" }), m).width).toBe("300px");
    const v = panelStyle(S({ orientation: "vertical", maxSize: 50, maxUnit: "%" }), m);
    expect(v["flex-direction"]).toBe("column");
    expect(v.height).toBe("200px");
  });
  it("pionowo przyciski w kolumnie mają równą szerokość (stretch); poziomo nie", () => {
    expect(panelStyle(S({ orientation: "vertical" }), m)["align-items"]).toBe("stretch");
    expect(panelStyle(S({ orientation: "horizontal" }), m)["align-items"]).toBe("flex-start");
  });
  it("sizeFromPx przelicza przeciągnięty rozmiar na jednostkę", () => {
    expect(sizeFromPx(150, S({ maxUnit: "%" }), game)).toBe(25);
    expect(sizeFromPx(100, S({ maxUnit: "%", orientation: "vertical" }), game)).toBe(25);
    expect(sizeFromPx(333.4, S({ maxUnit: "px" }), game)).toBe(333);
  });
});

describe("przyciski w ramce dociągnięte do strony wyrównania", () => {
  it("poziomo: lewo → od lewej, środek → na środku, prawo → do prawej", () => {
    expect(panelStyle(S({ anchor: 7 }), m)["justify-content"]).toBe("flex-start");
    expect(panelStyle(S({ anchor: 8 }), m)["justify-content"]).toBe("center");
    expect(panelStyle(S({ anchor: 9 }), m)["justify-content"]).toBe("flex-end");
    expect(panelStyle(S({ anchor: 3 }), m)["justify-content"]).toBe("flex-end");
  });
  it("pionowo: góra → od góry, środek → na środku, dół → do dołu", () => {
    expect(panelStyle(S({ orientation: "vertical", anchor: 7 }), m)["justify-content"]).toBe("flex-start");
    expect(panelStyle(S({ orientation: "vertical", anchor: 4 }), m)["justify-content"]).toBe("center");
    expect(panelStyle(S({ orientation: "vertical", anchor: 1 }), m)["justify-content"]).toBe("flex-end");
  });
  it("kolumny i rzędy też od strony wyrównania (align-content)", () => {
    expect(panelStyle(S({ orientation: "vertical", anchor: 9 }), m)["align-content"]).toBe("flex-end");
    expect(panelStyle(S({ orientation: "vertical", anchor: 8 }), m)["align-content"]).toBe("center");
    expect(panelStyle(S({ anchor: 1 }), m)["align-content"]).toBe("flex-end");
    expect(panelStyle(S({ anchor: 7 }), m)["align-content"]).toBe("flex-start");
  });
});

describe("panel mieści się w oknie odniesienia", () => {
  // okno gry: left 10, top 20, 600×400
  it("szerokość nie większa niż miejsce od lewej krawędzi z odsunięciem do prawej krawędzi okna gry", () => {
    expect(panelStyle(S({ anchor: 7, offX: 100, maxSize: 900, maxUnit: "px" }), m).width).toBe("500px");
  });
  it("wyrównanie do prawej: to samo od prawej krawędzi", () => {
    expect(panelStyle(S({ anchor: 9, offX: 50, maxSize: 100, maxUnit: "%" }), m).width).toBe("550px");
  });
  it("pionowo: wysokość nie większa niż okno gry minus odsunięcie", () => {
    expect(panelStyle(S({ orientation: "vertical", anchor: 7, offY: 40, maxSize: 2000, maxUnit: "px" }), m).height).toBe("360px");
  });
  it("ujemne odsunięcie od krawędzi nie wypycha panelu poza okno gry", () => {
    expect(panelStyle(S({ anchor: 7, offX: -50, offY: -30 }), m)).toMatchObject({ left: "10px", top: "20px" });
  });
  it("odsunięcie większe niż okno: panel zostaje w oknie (co najmniej 40 px ramki)", () => {
    const s = panelStyle(S({ anchor: 7, offX: 3000, maxSize: 300, maxUnit: "px" }), m);
    expect(s.left).toBe(`${10 + 600 - 40}px`);
    expect(s.width).toBe("40px");
  });
  it("środek: przesunięcie ograniczone tak, żeby ramka nie wyszła za okno", () => {
    const s = panelStyle(S({ anchor: 8, offX: 400, offY: 0, maxSize: 300, maxUnit: "px" }), m);
    // środek okna gry 310, połowa wolnego miejsca (600-300)/2 = 150
    expect(s.left).toBe("460px");
  });
  it("pionowo: szerokość kolumn nie większa niż okno gry", () => {
    expect(panelStyle(S({ orientation: "vertical", anchor: 7, offX: 100 }), m)["max-width"]).toBe("500px");
  });
});

describe("fitFrame / frameLimits", () => {
  it("frameLimits: miejsce od krawędzi wyrównania do drugiej krawędzi okna gry", () => {
    expect(frameLimits(S({ anchor: 7, offX: 100, offY: 40 }), m)).toEqual({ availW: 500, availH: 360 });
    expect(frameLimits(S({ anchor: 5 }), m)).toEqual({ availW: 600, availH: 400 });
  });
  it("pionowo: ramka rośnie, aż kolumny przestaną wystawać, najwyżej do limitu", () => {
    // kolumny mieszczą się od wysokości 130
    expect(fitFrame(60, 400, 20, (h) => h < 130)).toBe(140);
    expect(fitFrame(60, 100, 20, () => true)).toBe(100);
    expect(fitFrame(60, 400, 20, () => false)).toBe(60);
  });
});

describe("ramka okien motywu (Kuźnia: widoczna ramka 4 px od krawędzi okna)", () => {
  const mf = { ...m, frame: 4 };
  it("względem okna gry odsunięcie liczy się od widocznej ramki okien: przy 0 px panel o 4 px niżej i w prawo", () => {
    expect(panelStyle(S({ anchor: 7, offX: 0, offY: 0 }), mf)).toMatchObject({ left: "14px", top: "24px" });
    expect(panelStyle(S({ anchor: 3, offX: 0, offY: 0 }), mf)).toMatchObject({ right: `${1000 - 610 + 4}px`, bottom: `${600 - 420 + 4}px` });
  });
  it("względem przeglądarki ramka okien się nie liczy", () => {
    expect(panelStyle(S({ mode: "browser", anchor: 7, offX: 0, offY: 0 }), mf)).toMatchObject({ left: "0px", top: "0px" });
  });
  it("refRect z ramką to okno gry pomniejszone o ramkę z każdej strony", () => {
    expect(refRect(S({}), mf)).toEqual({ left: 14, top: 24, width: 592, height: 392 });
  });
  it("frameInset: grubość widocznej ramki z ::after okna klienta; bez ramki 0", () => {
    expect(frameInset({ content: '""', top: "4px" })).toBe(4);
    expect(frameInset({ content: "none", top: "4px" })).toBe(0);
    expect(frameInset({ content: "", top: "auto" })).toBe(0);
    expect(frameInset(null)).toBe(0);
    expect(frameInset({ content: '""', top: "99px" })).toBe(0);
  });
});

describe("anchorFromRect", () => {
  it("prawy dolny róg okna gry", () => {
    expect(anchorFromRect({ left: 500, top: 380, width: 100, height: 30 }, game)).toEqual({ anchor: 3, offX: 10, offY: 10 });
  });
  it("lewy górny róg", () => {
    expect(anchorFromRect({ left: 30, top: 25, width: 100, height: 30 }, game)).toEqual({ anchor: 7, offX: 20, offY: 5 });
  });
  it("środek daje 5 i przesunięcie od środka", () => {
    expect(anchorFromRect({ left: 260, top: 205, width: 100, height: 30 }, game)).toEqual({ anchor: 5, offX: 0, offY: 0 });
  });
  it("wynik odtwarza to samo miejsce w panelStyle", () => {
    const r = { left: 500, top: 380, width: 100, height: 30 };
    const a = anchorFromRect(r, game);
    const css = panelStyle(S({ ...a, offXUnit: "px", offYUnit: "px" }), m);
    expect(css.right).toBe(`${1000 - 610 + a.offX}px`);
  });
});

describe("sanitizeSettings", () => {
  it("stary zapis (róg + marginesy) przechodzi na wyrównanie względem przeglądarki", () => {
    const s = sanitizeSettings({ corner: "br", marginX: 20, marginY: 30 });
    expect(s).toMatchObject({ mode: "browser", anchor: 3, offX: 20, offY: 30 });
  });
  it("przycina odsunięcia i limit zależnie od jednostki", () => {
    expect(sanitizeSettings({ offX: 99999 }).offX).toBe(4000);
    expect(sanitizeSettings({ offX: 500, offXUnit: "%" }).offX).toBe(100);
    expect(sanitizeSettings({ maxSize: 1, maxUnit: "%" }).maxSize).toBe(5);
    expect(sanitizeSettings({ maxSize: 99999, maxUnit: "px" }).maxSize).toBe(6000);
  });
  it("procenty mają jedno miejsce po przecinku, piksele są całkowite", () => {
    expect(sanitizeSettings({ offX: 8.46, offXUnit: "%" }).offX).toBe(8.5);
    expect(sanitizeSettings({ offX: 8.46, offXUnit: "px" }).offX).toBe(8);
  });
  it("zła kotwica i tryb wracają do domyślnych", () => {
    expect(sanitizeSettings({ anchor: 12, mode: "x" })).toMatchObject({ anchor: 7, mode: "game" });
  });
});
