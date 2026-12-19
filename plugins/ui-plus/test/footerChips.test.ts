// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { FOOTER_CHIPS, FOOTER_CHIPS_CSS, PLACEHOLDER_CLASS, chipsInClientOrder, sanitizeAlways, syncPlaceholders } from "../src/footerChips";

describe("sanitizeAlways", () => {
  it("śmieci dają pustą listę", () => {
    for (const raw of [undefined, null, 5, "x", {}]) expect(sanitizeAlways(raw)).toEqual([]);
  });
  it("zostawia znane identyfikatory, bez powtórzeń i obcych", () => {
    expect(sanitizeAlways(["combat-timer", "combat-timer", "obcy", 3, "weapon-state"])).toEqual(["combat-timer", "weapon-state"]);
  });
});

describe("chipsInClientOrder", () => {
  it("bez danych klienta: kolejność domyślna, wszystkie plakietki", () => {
    expect(chipsInClientOrder(undefined).map((c) => c.id)).toEqual(FOOTER_CHIPS.map((c) => c.id));
  });
  it("układa według `order` z ustawień klienta, nieznane na końcu", () => {
    const ids = chipsInClientOrder([
      { id: "clock-display", order: 0, visible: true },
      { id: "weapon-state", order: 1, visible: false },
      { id: "obcy", order: 2 },
    ]).map((c) => c.id);
    expect(ids.slice(0, 2)).toEqual(["clock-display", "weapon-state"]);
    expect(ids).toHaveLength(FOOTER_CHIPS.length);
    expect(ids).not.toContain("obcy");
  });
});

describe("syncPlaceholders", () => {
  const slots = (id: string) => document.querySelectorAll(`[data-footer-id="${id}"] > .${PLACEHOLDER_CLASS}:not(#ui-plus)`);
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="status-chips">
        <span class="status-slot" data-footer-id="combat-timer"></span>
        <span class="status-slot" data-footer-id="weapon-state"><div class="chip"><span class="chip__text">Broń</span></div></span>
        <span class="status-slot footer-plugin-item" data-footer-id="plugin-x"></span>
      </div>`;
  });

  it("wstawia zastępczą plakietkę z etykietą w pusty slot, raz", () => {
    syncPlaceholders(document, new Set(["combat-timer"]));
    syncPlaceholders(document, new Set(["combat-timer"]));
    expect(slots("combat-timer")).toHaveLength(1);
    const ph = slots("combat-timer")[0];
    expect(ph.classList.contains("chip")).toBe(true);
    expect(ph.querySelector(".chip__lab")?.textContent).toBe("Walka");
    expect(ph.querySelector(".chip__val")?.textContent).toBe("–");
  });

  it("nie rusza slotów spoza listy ani obcych pluginów", () => {
    syncPlaceholders(document, new Set(["combat-timer", "plugin-x"]));
    expect(document.querySelectorAll(`.${PLACEHOLDER_CLASS}`)).toHaveLength(1);
    expect(slots("plugin-x")).toHaveLength(0);
  });

  it("zdejmuje plakietkę po odznaczeniu i po wyłączeniu pluginu", () => {
    syncPlaceholders(document, new Set(["combat-timer"]));
    syncPlaceholders(document, new Set());
    expect(document.querySelectorAll(`.${PLACEHOLDER_CLASS}`)).toHaveLength(0);
  });

  it("nowy slot (klient przebudował stopkę) dostaje plakietkę przy kolejnym wywołaniu", () => {
    syncPlaceholders(document, new Set(["combat-timer"]));
    document.querySelector('[data-footer-id="combat-timer"]')!.replaceWith(Object.assign(document.createElement("span"), { className: "status-slot" }));
    document.querySelector(".status-slot:not([data-footer-id])")!.setAttribute("data-footer-id", "combat-timer");
    syncPlaceholders(document, new Set(["combat-timer"]));
    expect(slots("combat-timer")).toHaveLength(1);
  });
});

describe("FOOTER_CHIPS_CSS", () => {
  it("chowa zastępczą plakietkę, gdy slot ma prawdziwą, i nie używa !important ani własnych klas na elementach klienta", () => {
    expect(FOOTER_CHIPS_CSS).toContain(`:has(.chip:not(.${PLACEHOLDER_CLASS})) > .${PLACEHOLDER_CLASS}:not(#ui-plus)`);
    expect(FOOTER_CHIPS_CSS).toMatch(/display:\s*none/);
    expect(FOOTER_CHIPS_CSS).not.toContain("!important");
  });
});
