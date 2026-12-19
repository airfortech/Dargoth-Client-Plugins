// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { collapsedStack, mainAnchor, startModalCollapse, type ModalToolsOptions } from "../src/modalCollapse";
import { clampFade, FADE_DEFAULT, modalCollapseCss, modalFadeCss } from "../src/modalCollapseCss";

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

const faded: Record<string, boolean> = {};
let options: ModalToolsOptions;
const reset = () => {
  for (const k of Object.keys(faded)) delete faded[k];
  options = { collapse: true, fade: false, isFaded: (id) => faded[id] === true, setFaded: (id, on) => { faded[id] = on; } };
};
const start = (onScan?: () => void) => startModalCollapse(document, () => options, onScan);
const buttons = () => document.querySelectorAll(".ui-collapse");
let stop: () => void;

beforeEach(() => {
  reset();
  document.body.innerHTML = modal("settings-modal", "app-modal__dialog--xl app-modal__dialog--fill") + modal("qr", "") + modal("rec", "app-modal__dialog--lg");
  stop = start();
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
    stop = start();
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
    stop = start(() => n++);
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
    stop = start();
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

describe("przycisk przezroczystości", () => {
  const fadeBtn = (id = "settings-modal") => document.querySelector<HTMLButtonElement>(`#${id} .ui-fade`)!;
  const restart = () => {
    stop();
    stop = start();
  };

  it("bez opcji nie ma przycisku; z opcją jest tylko w dużych oknach, przed zwijaniem i zamknij", () => {
    expect(fadeBtn()).toBeNull();
    options.fade = true;
    restart();
    expect(document.querySelectorAll(".ui-fade")).toHaveLength(1);
    const header = document.querySelector("#settings-modal .app-modal__header")!;
    const kids = Array.from(header.children).map((c) => (c as HTMLElement).className.split(" ").filter((x) => x.startsWith("ui-") || x === "app-modal__close").join(" "));
    expect(kids.filter(Boolean)).toEqual(["app-modal__close ui-fade", "app-modal__close ui-collapse", "app-modal__close"]);
  });

  it("klik przełącza i zapamiętuje stan okna", () => {
    options.fade = true;
    restart();
    fadeBtn().click();
    expect(fadeBtn().getAttribute("aria-pressed")).toBe("true");
    expect(faded["settings-modal"]).toBe(true);
    fadeBtn().click();
    expect(faded["settings-modal"]).toBe(false);
  });

  it("stan z pamięci jest przywracany przy dokładaniu przycisku, także po zamknięciu okna", () => {
    faded["settings-modal"] = true;
    options.fade = true;
    restart();
    expect(fadeBtn().getAttribute("aria-pressed")).toBe("true");
    document.getElementById("settings-modal")!.dispatchEvent(new Event("app-modal:hidden"));
    expect(fadeBtn().getAttribute("aria-pressed")).toBe("true");
  });

  it("przycisk przezroczystości nie zamyka okna", () => {
    options.fade = true;
    restart();
    expect(fadeBtn().hasAttribute("data-modal-dismiss")).toBe(false);
  });

  it("wyłączenie opcji zdejmuje tylko ten przycisk, a zwijanie zostaje", () => {
    options.fade = true;
    restart();
    options.fade = false;
    return new Promise<void>((resolve) => setTimeout(() => {
      expect(document.querySelectorAll(".ui-fade")).toHaveLength(0);
      expect(buttons()).toHaveLength(1);
      resolve();
    }, 450));
  });

  it("opcja zwijania wyłączona: tylko przezroczystość", () => {
    options.collapse = false;
    options.fade = true;
    restart();
    expect(buttons()).toHaveLength(0);
    expect(document.querySelectorAll(".ui-fade")).toHaveLength(1);
  });
});

describe("modalFadeCss", () => {
  it("nadaje oknu krycie, zdejmuje tło strony i przepuszcza kliknięcia poza oknem", () => {
    const css = modalFadeCss(60);
    expect(css).toMatch(/opacity:\s*0\.6;/);
    expect(css).toMatch(/background:\s*transparent/);
    expect(css).toMatch(/pointer-events:\s*none/);
    expect(css).toMatch(/pointer-events:\s*auto/);
    expect(css).toContain('.ui-fade[aria-pressed="true"]');
    expect(css).toContain(":not(#ui-plus)");
    expect(css).not.toContain("!important");
  });

  it("krycie mieści się w granicach", () => {
    expect(clampFade(5)).toBe(20);
    expect(clampFade(500)).toBe(95);
    expect(clampFade(47.6)).toBe(48);
    for (const bad of [undefined, null, "x", NaN]) expect(clampFade(bad)).toBe(FADE_DEFAULT);
  });
});
