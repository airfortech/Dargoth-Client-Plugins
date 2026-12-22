// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clampSize, MIN_HEIGHT, MIN_WIDTH, modalResizeCss, sanitizeSizes, startModalResize, type ModalSizes } from "../src/modalResize";

const modal = (id: string, dialogClass: string) => `
  <div id="${id}" class="app-modal">
    <div class="app-modal__dialog ${dialogClass}">
      <div class="app-modal__header"><h2>T</h2><button class="app-modal__close">×</button></div>
      <div class="app-modal__body">treść</div>
    </div>
  </div>`;

describe("sanitizeSizes", () => {
  it("przepuszcza poprawne rozmiary i obcina do granic", () => {
    expect(sanitizeSizes({ a: { w: 900, h: 500 }, b: { w: 10, h: 10 } })).toEqual({
      a: { w: 900, h: 500 },
      b: { w: MIN_WIDTH, h: MIN_HEIGHT },
    });
  });
  it("odrzuca śmieci i niebezpieczne id", () => {
    expect(sanitizeSizes(null)).toEqual({});
    expect(sanitizeSizes("x")).toEqual({});
    expect(sanitizeSizes({ a: { w: "900", h: 500 }, b: { w: NaN, h: 5 }, "x y{}": { w: 500, h: 500 }, c: null })).toEqual({});
  });
});

describe("modalResizeCss", () => {
  it("bez zapamiętanych rozmiarów nie zmienia rozmiaru żadnego okna", () => {
    const css = modalResizeCss({});
    expect(css).not.toMatch(/width: \d+px;\s*max-width/);
    expect(css).toMatch(/nwse-resize/);
  });
  it("reguła na id okna, tylko dla rozwiniętego i nie na telefonie", () => {
    const css = modalResizeCss({ "settings-modal": { w: 1000, h: 600 } });
    expect(css).toMatch(/#settings-modal\.app-modal:not\(:has\([^)]*ui-collapse[^)]*\)\):not\(#ui-plus\) > \.app-modal__dialog \{\s*width: 1000px;[^}]*height: 600px/);
    expect(css.indexOf("min-width: 768px")).toBeLessThan(css.indexOf("#settings-modal"));
  });
  it("granice rozmiaru z pamięci są pilnowane", () => {
    expect(modalResizeCss({ a: { w: 1, h: 1 } })).toContain(`width: ${MIN_WIDTH}px`);
    expect(clampSize({ w: 1e9, h: 1e9 })).toEqual({ w: 6000, h: 6000 });
  });
});

describe("startModalResize", () => {
  let sizes: ModalSizes;
  let finals: ModalSizes[];
  let stop: () => void;
  beforeEach(() => {
    sizes = {};
    finals = [];
    document.body.innerHTML = modal("settings-modal", "app-modal__dialog--xl") + modal("qr", "");
    stop = startModalResize(
      document,
      () => sizes,
      (next, final) => {
        sizes = next;
        if (final) finals.push(next);
      },
    );
  });
  afterEach(() => stop());

  const fire = (target: Element, type: string, x: number, y: number) =>
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }));
  const handle = () => document.querySelector("#settings-modal .ui-resize")!;
  const dialog = () => document.querySelector("#settings-modal .app-modal__dialog")!;

  it("uchwyt tylko w dużych oknach, raz", () => {
    expect(document.querySelectorAll(".ui-resize")).toHaveLength(1);
    expect(document.querySelector("#qr .ui-resize")).toBeNull();
    expect(handle().parentElement).toBe(dialog());
  });

  it("przeciąganie zmienia rozmiar: szerokość symetrycznie, zapis dopiero na końcu", () => {
    dialog().getBoundingClientRect = () => ({ width: 800, height: 500 }) as DOMRect;
    fire(handle(), "pointerdown", 100, 100);
    fire(document.body, "pointermove", 150, 140);
    expect(sizes["settings-modal"]).toEqual({ w: 900, h: 540 });
    expect(finals).toHaveLength(0);
    fire(document.body, "pointerup", 150, 140);
    expect(finals).toHaveLength(1);
    fire(document.body, "pointermove", 400, 400);
    expect(sizes["settings-modal"]).toEqual({ w: 900, h: 540 });
  });

  it("nie schodzi poniżej minimum", () => {
    dialog().getBoundingClientRect = () => ({ width: 800, height: 500 }) as DOMRect;
    fire(handle(), "pointerdown", 500, 500);
    fire(document.body, "pointermove", 0, 0);
    expect(sizes["settings-modal"]).toEqual({ w: MIN_WIDTH, h: MIN_HEIGHT });
  });

  it("dwuklik przywraca rozmiar domyślny", () => {
    sizes = { "settings-modal": { w: 900, h: 500 }, other: { w: 500, h: 500 } };
    fire(handle(), "dblclick", 0, 0);
    expect(sizes).toEqual({ other: { w: 500, h: 500 } });
    expect(finals).toHaveLength(1);
  });

  it("wyłączenie zdejmuje uchwyty", () => {
    stop();
    expect(document.querySelectorAll(".ui-resize")).toHaveLength(0);
  });
});
