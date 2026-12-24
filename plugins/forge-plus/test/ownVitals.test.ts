// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CONTAINER_CLASS, findAnchor, startOwnVitals, type OwnVitalsInput } from "../src/ownVitals";

const tick = () => new Promise((r) => setTimeout(r, 0));
let input: OwnVitalsInput;
let stop: (() => void) | undefined;
const mount = () => startOwnVitals(document, () => input);
const box = () => document.querySelector<HTMLElement>(`.${CONTAINER_CLASS}`);

beforeEach(() => {
  document.body.className = "theme-forged";
  document.body.innerHTML = `<div id="footer-layout"><div id="band"><div class="footer-vitals"><div class="gems"></div></div><div class="chips"></div></div></div>`;
  input = { state: { hp: 6, fatigue: 8, stuffed: 0 }, form: 1, order: undefined };
});
afterEach(() => {
  stop?.();
  stop = undefined;
});

describe("findAnchor", () => {
  it("bierze zewnętrzny blok, także gdy w środku jest #char-state-vitals", () => {
    document.body.innerHTML = `<div id="footer-layout"><div class="footer-vitals"><div id="char-state-vitals"></div></div></div>`;
    expect(findAnchor(document)?.className).toBe("footer-vitals");
  });
  it("tryb liczbowy bez ramki: sam #char-state-vitals", () => {
    document.body.innerHTML = `<div id="footer-layout"><div id="char-state-vitals"></div></div>`;
    expect(findAnchor(document)?.id).toBe("char-state-vitals");
  });
  it("brak bloku statystyk w układzie: brak kotwicy", () => {
    document.body.innerHTML = `<div id="footer-layout"><div class="chips"></div></div>`;
    expect(findAnchor(document)).toBeNull();
  });
});

describe("startOwnVitals", () => {
  it("wstawia element tuż przed blokiem klienta i rysuje statystyki", () => {
    stop = mount().stop;
    const el = box()!;
    expect(el.nextElementSibling?.className).toBe("footer-vitals");
    const items = Array.from(el.querySelectorAll<HTMLElement>(".fp-vital"));
    expect(items).toHaveLength(11);
    expect(items.slice(0, 3).map((i) => i.dataset.vital)).toEqual(["hp", "fatigue", "stuffed"]);
    expect(items[3].className).toContain("fp-vital--unknown");
    expect(items[0].textContent).toBe("HP7/7");
    expect(items[0].className).toContain("fp-vital--success");
    expect(items[1].className).toContain("fp-vital--danger");
    expect(items[2].className).toContain("fp-vital--alert");
  });

  it("odświeżenie zmienia wartości, nie odtwarza elementów (animacja nie startuje od nowa)", () => {
    const own = mount();
    stop = own.stop;
    const hp = box()!.querySelector(".fp-vital")!;
    input = { ...input, state: { ...input.state, hp: 2 } };
    own.refresh();
    expect(box()!.querySelector(".fp-vital")).toBe(hp);
    expect(hp.textContent).toBe("HP3/7");
    expect(hp.className).toContain("fp-vital--danger");
  });

  it("kolejność z ustawień idzie do `order`", () => {
    input = { ...input, order: ["stuffed", "hp"] };
    stop = mount().stop;
    const order = (key: string) => box()!.querySelector<HTMLElement>(`[data-vital="${key}"]`)!.style.order;
    expect([order("stuffed"), order("hp"), order("fatigue")]).toEqual(["0", "1", "2"]);
  });

  it("po przebudowie stopki przez klienta wraca na miejsce", async () => {
    stop = mount().stop;
    const band = document.getElementById("band")!;
    band.innerHTML = `<div class="footer-vitals"></div>`;
    await tick();
    expect(box()?.nextElementSibling?.className).toBe("footer-vitals");
    expect(document.querySelectorAll(`.${CONTAINER_CLASS}`)).toHaveLength(1);
  });

  it("poza Forge i bez bloku statystyk niczego nie wstawia", () => {
    document.body.className = "";
    const own = mount();
    stop = own.stop;
    expect(box()).toBeNull();
    document.body.className = "theme-forged";
    document.getElementById("band")!.innerHTML = `<div class="chips"></div>`;
    own.refresh();
    expect(box()).toBeNull();
  });

  it("bez danych z gry pokazuje „–/max” przygaszone, a po danych wartości", () => {
    input = { state: {}, form: 1, order: undefined };
    const own = mount();
    stop = own.stop;
    const mana = () => box()!.querySelector<HTMLElement>('[data-vital="mana"]')!;
    expect(mana().textContent).toBe("MANA–/8");
    expect(mana().className).toContain("fp-vital--unknown");
    expect(mana().title).toMatch(/brak danych/);
    input = { ...input, state: { mana: 3 } };
    own.refresh();
    expect(mana().textContent).toBe("MANA3/8");
    expect(mana().className).not.toContain("fp-vital--unknown");
  });

  it("stop usuwa element", () => {
    mount().stop();
    expect(box()).toBeNull();
  });
});
