// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { collapsedStack, mainAnchor, startModalCollapse } from "../src/modalCollapse";
import { modalCollapseCss } from "../src/modalCollapseCss";

const MODAL_COLLAPSE_CSS = modalCollapseCss(null);

const modal = (id: string, dialogClass: string) => `
  <div id="${id}" class="app-modal">
    <div class="app-modal__dialog ${dialogClass}">
      <div class="app-modal__header">
        <h2 class="app-modal__title">Tytuł</h2>
        <button class="app-modal__close" data-modal-dismiss="">×</button>
      </div>
      <div class="app-modal__body">treść</div>
    </div>
  </div>`;

const buttons = () => document.querySelectorAll(".ui-collapse");
let stop: () => void;

beforeEach(() => {
  document.body.innerHTML = modal("settings-modal", "app-modal__dialog--xl app-modal__dialog--fill") + modal("qr", "") + modal("rec", "app-modal__dialog--lg");
  stop = startModalCollapse(document);
});
afterEach(() => stop());

describe("startModalCollapse", () => {
  it("dokłada przycisk tylko do dużych okien, raz, przed przyciskiem zamknij", () => {
    expect(buttons()).toHaveLength(1);
    const header = document.querySelector("#settings-modal .app-modal__header")!;
    const close = header.querySelector(".app-modal__close:not(.ui-collapse)")!;
    expect(header.querySelector(".ui-collapse")!.nextElementSibling).toBe(close);
    expect(document.querySelector("#qr .ui-collapse")).toBeNull();
  });

  it("przycisk nie zamyka okna (bez data-modal-dismiss)", () => {
    expect(buttons()[0].hasAttribute("data-modal-dismiss")).toBe(false);
  });

  it("klik zwija i rozwija (aria-pressed, podpowiedź)", () => {
    const b = buttons()[0] as HTMLButtonElement;
    expect(b.getAttribute("aria-pressed")).toBe("false");
    b.click();
    expect(b.getAttribute("aria-pressed")).toBe("true");
    expect(b.title).toMatch(/Rozwiń/);
    b.click();
    expect(b.getAttribute("aria-pressed")).toBe("false");
    expect(b.title).toMatch(/Zwiń/);
  });

  it("zamknięcie okna (zdarzenie klienta) przywraca je rozwinięte", () => {
    const b = buttons()[0] as HTMLButtonElement;
    b.click();
    document.getElementById("settings-modal")!.dispatchEvent(new Event("app-modal:hidden"));
    expect(b.getAttribute("aria-pressed")).toBe("false");
  });

  it("sprząta po wyłączeniu", () => {
    stop();
    expect(buttons()).toHaveLength(0);
    stop = startModalCollapse(document);
  });
});

describe("MODAL_COLLAPSE_CSS", () => {
  it("celuje tylko w okno ze zwiniętym przyciskiem, bez !important, z podbitą specyficznością", () => {
    // jedyny !important: z-index (klient ustawia go inline)
    expect(MODAL_COLLAPSE_CSS.match(/!important/g)).toHaveLength(1);
    expect(MODAL_COLLAPSE_CSS).toMatch(/z-index:\s*1054\s*!important/);
    const rules = MODAL_COLLAPSE_CSS.match(/[^{}]+\{[^}]*\}/g)!.map((r) => r.trim());
    expect(rules).toHaveLength(3);
    for (const r of rules) {
      expect(r).toContain('.ui-collapse[aria-pressed="true"]');
      expect(r).toContain(":not(#ui-plus)");
    }
  });

  it("zwinięte okno nie blokuje gry, a pokazuje tylko nagłówek", () => {
    expect(MODAL_COLLAPSE_CSS).toMatch(/background:\s*transparent/);
    expect(MODAL_COLLAPSE_CSS).toMatch(/pointer-events:\s*none/);
    expect(MODAL_COLLAPSE_CSS).toMatch(/pointer-events:\s*auto/);
    expect(MODAL_COLLAPSE_CSS).toMatch(/:not\(\.app-modal__header\)\s*\{\s*display:\s*none/);
  });
});

describe("zwinięty pasek w rogu okna głównego", () => {
  it("bez okna głównego: róg strony (bez pozycji fixed)", () => {
    expect(modalCollapseCss(null)).not.toContain("position: fixed");
    expect(mainAnchor(document)).toBeNull();
  });

  it("z oknem głównym: przypięty do jego prawego górnego rogu", () => {
    const css = modalCollapseCss({ top: 38.4, right: 250.6, width: 700 });
    expect(css).toMatch(/position:\s*fixed;\s*top:\s*38px;\s*right:\s*251px/);
    expect(css).toContain("width: min(360px, 700px)");
  });

  it("wąskie okno główne zawęża pasek", () => {
    expect(modalCollapseCss({ top: 0, right: 0, width: 200 })).toContain("width: min(360px, 200px)");
  });

  it("mainAnchor liczy odległość od prawej krawędzi okna przeglądarki", () => {
    document.body.insertAdjacentHTML("beforeend", '<div id="main_text_output_msg_wrapper"></div>');
    const el = document.getElementById("main_text_output_msg_wrapper")!;
    el.getBoundingClientRect = () => ({ top: 40, right: 700, width: 650, height: 500 }) as DOMRect;
    const innerWidth = document.defaultView!.innerWidth;
    expect(mainAnchor(document)).toEqual({ top: 40, right: innerWidth - 700, width: 650 });
    el.getBoundingClientRect = () => ({ top: 0, right: 0, width: 0, height: 0 }) as DOMRect;
    expect(mainAnchor(document)).toBeNull();
  });

  it("onScan woła się przy przeglądzie", async () => {
    stop();
    let n = 0;
    stop = startModalCollapse(document, () => n++);
    expect(n).toBeGreaterThanOrEqual(1);
  });
});

describe("stos zwiniętych okien", () => {
  const two = () => {
    stop();
    document.body.innerHTML =
      modal("settings-modal", "app-modal__dialog--xl") + modal("scripts-modal", "app-modal__dialog--xl");
    for (const d of Array.from(document.querySelectorAll<HTMLElement>(".app-modal__dialog"))) {
      d.getBoundingClientRect = () => ({ height: 42 }) as DOMRect;
    }
    stop = startModalCollapse(document);
  };
  const btn = (id: string) => document.querySelector<HTMLButtonElement>(`#${id} .ui-collapse`)!;

  it("kolejne zwinięte okno ląduje pod poprzednim, w kolejności zwijania", () => {
    two();
    btn("scripts-modal").click();
    btn("settings-modal").click();
    expect(collapsedStack(document)).toEqual([
      { id: "scripts-modal", offset: 0 },
      { id: "settings-modal", offset: 48 },
    ]);
  });

  it("rozwinięcie okna zwalnia jego miejsce w stosie", () => {
    two();
    btn("settings-modal").click();
    btn("scripts-modal").click();
    btn("settings-modal").click();
    expect(collapsedStack(document)).toEqual([{ id: "scripts-modal", offset: 0 }]);
  });

  it("zamknięte okno wypada ze stosu", () => {
    two();
    btn("settings-modal").click();
    btn("scripts-modal").click();
    const settings = document.getElementById("settings-modal")!;
    settings.setAttribute("hidden", "");
    settings.dispatchEvent(new Event("app-modal:hidden"));
    expect(collapsedStack(document)).toEqual([{ id: "scripts-modal", offset: 0 }]);
  });

  it("CSS daje oknom ze stosu osobne położenie od góry", () => {
    const css = modalCollapseCss({ top: 2, right: 10, width: 700 }, [
      { id: "scripts-modal", offset: 0 },
      { id: "settings-modal", offset: 48 },
    ]);
    expect(css).toMatch(/#settings-modal\.app-modal[^{]*\{\s*top:\s*50px/);
    expect(css).not.toMatch(/#scripts-modal/);
  });
});
