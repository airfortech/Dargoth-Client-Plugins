// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { computeRect, offsetLabels, POS_DEFAULTS, sanitizePos, type WindowPos } from "../src/windowPos";
import { createWindowPlacer, placerCss, PLACER_STYLE_ID, targetRect } from "../src/windowPlacer";

const view = { width: 1600, height: 900 };
const game = { left: 10, top: 5, width: 1000, height: 800 };
const pos = (p: Partial<WindowPos>): WindowPos => ({ ...POS_DEFAULTS, mode: "game", ...p });

describe("położenie okna atlasu", () => {
  it("całe okno gry: ten sam prostokąt co okno gry", () => {
    expect(computeRect(pos({ w: 100, h: 100 }), game, view)).toEqual(game);
  });

  it("wyrównanie 9 (prawy górny róg) z odsunięciem od prawej i od góry", () => {
    expect(computeRect(pos({ anchor: 9, w: 50, h: 50, offX: 20, offY: 30 }), game, view)).toEqual({ left: 490, top: 35, width: 500, height: 400 });
  });

  it("odsunięcie w %: od szerokości i wysokości okna gry", () => {
    expect(computeRect(pos({ anchor: 7, w: 50, h: 50, offX: 10, offXUnit: "%", offY: 25, offYUnit: "%" }), game, view)).toEqual({
      left: 110,
      top: 205,
      width: 500,
      height: 400,
    });
  });

  it("wyrównanie 1 (lewy dolny róg), wielkość w px", () => {
    expect(computeRect(pos({ anchor: 1, w: 600, wUnit: "px", h: 300, hUnit: "px", offX: 10, offY: 10 }), game, view)).toEqual({
      left: 20,
      top: 495,
      width: 600,
      height: 300,
    });
  });

  it("środek: odsunięcie przesuwa; okno zawsze mieści się w stronie i nie jest mniejsze niż minimum", () => {
    const r = computeRect(pos({ anchor: 5, w: 10, h: 10, offX: 5000 }), game, view);
    expect(r.width).toBe(320);
    expect(r.height).toBe(240);
    expect(r.left).toBe(view.width - 320);
    expect(computeRect(pos({ w: 3000, wUnit: "px" }), game, view).width).toBe(view.width);
  });

  it("sanitize pilnuje granic i jednostek; śmieci dają wartości domyślne", () => {
    expect(sanitizePos({ offX: 300, offXUnit: "%" })).toMatchObject({ offX: 100, offXUnit: "%" });
    expect(sanitizePos({ mode: "zly", anchor: 12, w: 500, wUnit: "%", h: 50, hUnit: "px", offX: "x" })).toEqual({
      ...POS_DEFAULTS,
      anchor: 9,
      w: 100,
      h: 240,
      hUnit: "px",
    });
    expect(sanitizePos(null)).toEqual(POS_DEFAULTS);
  });

  it("opisy odsunięcia zależą od wyrównania", () => {
    expect(offsetLabels(7)).toEqual({ x: "Odsunięcie od lewej", y: "Odsunięcie od góry" });
    expect(offsetLabels(3).x).toBe("Odsunięcie od prawej");
    expect(offsetLabels(5).y).toContain("Przesunięcie w dół");
  });

  it("domyślnie: względem okna gry, u góry, 100% × 80%", () => {
    expect(POS_DEFAULTS).toMatchObject({ mode: "game", anchor: 8, w: 100, wUnit: "%", h: 80, hUnit: "%", offX: 0, offY: 0 });
  });

  it("tryb swobodny nie dokłada stylu; bez okna gry liczy od strony", () => {
    expect(placerCss(targetRect({ ...POS_DEFAULTS, mode: "free" }, { view, game }))).toBe("");
    expect(targetRect(pos({ w: 100, h: 100 }), { view, game: null })).toEqual({ left: 0, top: 0, ...view });
    const css = placerCss({ left: 1, top: 2, width: 300, height: 400 });
    expect(css).toContain(".floating-panel.floating-panel:has(.ad-root) { left: 1px !important; top: 2px !important; width: 300px !important; height: 400px !important;");
    expect(css).toContain("> .floating-panel__edge { display: none; }");
  });

  it("placer: styl w <head>, zmiana ustawień od razu, dispose sprząta", () => {
    let p: WindowPos = { ...POS_DEFAULTS, mode: "free" };
    const placer = createWindowPlacer(document, () => p);
    const style = () => document.getElementById(PLACER_STYLE_ID);
    expect(style()?.textContent).toBe("");
    p = pos({ mode: "browser", w: 100, h: 100 });
    placer.update();
    expect(style()?.textContent).toContain("left: 0px !important");
    placer.dispose();
    expect(style()).toBeNull();
  });
});
