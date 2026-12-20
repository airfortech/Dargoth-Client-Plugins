// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import TRANSPORTS from "../src/data/transports.json";
import { PLACES } from "../src/data/placesData";
import { createAtlasView, type AtlasView, type Store } from "../src/view";
import type { Transport } from "../src/connections";

function memoryStore(init: Record<string, unknown> = {}): Store & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = { ...init };
  return {
    data,
    get: <T,>(k: string, d: T) => (k in data ? (data[k] as T) : d),
    set: <T,>(k: string, v: T) => {
      data[k] = v;
    },
  };
}

let view: AtlasView;
let store: ReturnType<typeof memoryStore>;
const make = (init?: Record<string, unknown>) => {
  store = memoryStore(init);
  view = createAtlasView({ places: PLACES, transports: TRANSPORTS as Transport[], images: { ishtar: "a.webp", stary: "b.webp" }, store });
  document.body.appendChild(view.root);
  return view.root;
};
const q = (s: string) => view.root.querySelector(s) as HTMLElement;
const qa = (s: string) => [...view.root.querySelectorAll<HTMLElement>(s)];
const search = (text: string) => {
  const input = q(".ad-search") as HTMLInputElement;
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

beforeEach(() => {
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => setTimeout(() => cb(0), 0)) as typeof requestAnimationFrame;
});
afterEach(() => {
  view.dispose();
  view.root.remove();
});

describe("okno atlasu", () => {
  it("rysuje miasta Ishtar z punktem, bez miejsc bez położenia", () => {
    make();
    const ids = qa(".ad-city").map((n) => n.dataset.id);
    expect(ids).toContain("wyzima");
    expect(ids).toContain("bialy-most");
    expect(ids).not.toContain("nuln");
    expect(ids).not.toContain("mekan");
    expect(q('.ad-city[data-id="bialy-most"]').getAttribute("class")).toContain("approx");
  });

  it("wybór z wyszukiwarki pokazuje połączenia i rysuje łuki", () => {
    make();
    search("wyz");
    const hit = qa(".ad-item[data-go]").find((n) => n.dataset.go === "wyzima")!;
    hit.click();
    expect(q(".ad-name").textContent).toBe("Wyzima");
    const dests = qa(".ad-sec.carriage .ad-item").map((n) => n.dataset.go);
    expect(dests).toEqual(["anchor", "bialy-most", "piana", "oxenfurt"]);
    expect(qa(".ad-route.carriage:not(.halo)").length).toBe(4);
    expect(q('.ad-city[data-id="oxenfurt"]').getAttribute("class")).toContain("dest");
  });

  it("cel na drugiej mapie przełącza mapę", () => {
    make();
    search("novigrad");
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "novigrad")!.click();
    const urbimo = qa(".ad-sec.ship .ad-item").find((n) => n.dataset.go === "urbimo")!;
    expect(urbimo.textContent).toContain("Stary Świat");
    urbimo.click();
    expect(store.data.mapa).toBe("stary");
    expect(q(".ad-name").textContent).toBe("Urbimo");
    expect(qa(".ad-city").map((n) => n.dataset.id)).toContain("nuln");
  });

  it("filtr Statki ukrywa łuki i sekcję statków", () => {
    make();
    search("novigrad");
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "novigrad")!.click();
    expect(qa(".ad-route.ship").length).toBeGreaterThan(0);
    q('.ad-toggle[data-f="ship"]').click();
    expect(qa(".ad-route.ship").length).toBe(0);
    expect(q(".ad-sec.ship")).toBeNull();
    expect(store.data.filtry).toMatchObject({ ship: false });
  });

  it("najechanie na cel podświetla drogę po przystankach kursu", () => {
    make();
    search("novigrad");
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "novigrad")!.click();
    const daevon = qa(".ad-sec.ship .ad-item").find((n) => n.dataset.go === "daevon")!;
    daevon.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    // Novigrad - Blaviken i Blaviken - Daevon, bez łuku Novigrad - Daevon.
    expect(qa(".ad-route.ship.hl:not(.halo)").length).toBe(2);
    expect(qa(".ad-route.ship.fade:not(.halo)").length).toBeGreaterThan(0);
  });

  it("tryb edycji: położenie napisu z siatki i z klawiatury, 5 wraca do automatu", () => {
    make();
    search("bodrog");
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "bodrog")!.click();
    q(".ad-edit").click();
    const text = () => q('.ad-city[data-id="bodrog"] text');
    q('[data-label="8"]').click();
    expect(store.data.napisy).toEqual({ bodrog: 8 });
    expect(text().getAttribute("text-anchor")).toBe("middle");
    expect(q('[data-label="8"]').getAttribute("aria-pressed")).toBe("true");
    view.root.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
    expect(store.data.napisy).toEqual({ bodrog: 1 });
    expect(text().getAttribute("text-anchor")).toBe("end");
    view.root.dispatchEvent(new KeyboardEvent("keydown", { key: "5", bubbles: true }));
    expect(store.data.napisy).toEqual({});
  });

  it("ustawienie wielkości kropek działa od razu", () => {
    make();
    const pin = () => q('.ad-city[data-id="novigrad"] .ad-pin').getAttribute("transform");
    expect(pin()).toBe("scale(1)");
    view.setDisplay({ size: 150, growth: 40 });
    expect(pin()).toBe("scale(1.5)");
  });

  it("tryb edycji: przerywana ramka w siatce idzie za automatem po przeliczeniu napisów", () => {
    make();
    search("bodrog");
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "bodrog")!.click();
    q(".ad-edit").click();
    const city = q('.ad-city[data-id="bodrog"]');
    const auto = () => q(".ad-lp.is-auto")?.dataset.label;
    expect(auto()).toBe(city.dataset.lpos);
    // Stary stan siatki (jak po przybliżeniu): przeliczenie napisów go poprawia.
    q(".ad-lp.is-auto").classList.remove("is-auto");
    q('.ad-lp[data-label="2"]').classList.add("is-auto");
    view.setDisplay({ size: 100, growth: 40 });
    expect(auto()).toBe(city.dataset.lpos);
  });

  it("tryb edycji: miejsce bez punktu z drugiej mapy stawia się na swojej mapie", () => {
    make({ mapa: "ishtar" });
    q(".ad-edit").click();
    q('[data-pick="bretonia"]').click();
    expect(store.data.mapa).toBe("stary");
    const stage = q(".ad-stage");
    const ev = (type: string) => new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "mouse", button: 0, clientX: 300, clientY: 400 });
    stage.dispatchEvent(ev("pointerdown"));
    stage.dispatchEvent(ev("pointerup"));
    expect(store.data.polozenia).toMatchObject({ bretonia: { map: "stary" } });
    expect(q('.ad-city[data-id="bretonia"]')).not.toBeNull();
  });

  it("własne miejsce: dodanie, punkt na mapie, połączenia po nazwie, zmiana i usunięcie", () => {
    make({ mapa: "ishtar" });
    q(".ad-edit").click();
    q('[data-act="add"]').click();
    const form = q('.ad-form[data-form="add"]') as HTMLFormElement;
    (form.querySelector('[name="name"]') as HTMLInputElement).value = "Przełęcz";
    (form.querySelector('[name="note"]') as HTMLTextAreaElement).value = "Strome podejście";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(store.data.wlasne).toEqual([{ id: "w-przelecz", name: "Przełęcz", map: "ishtar", note: "Strome podejście" }]);
    expect(q(".ad-name").textContent).toBe("Przełęcz");
    expect(q('.ad-city[data-id="w-przelecz"]')).toBeNull(); // jeszcze bez punktu
    // Punkt: kliknięcie mapy.
    const stage = q(".ad-stage");
    const ev = (type: string) => new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "mouse", button: 0, clientX: 950, clientY: 760 });
    stage.dispatchEvent(ev("pointerdown"));
    stage.dispatchEvent(ev("pointerup"));
    expect(q('.ad-city[data-id="w-przelecz"]').getAttribute("class")).toContain("own");
    // Poza edycją: połączenia z trasy dyliżansu i notatka.
    q(".ad-edit").click();
    search("przel");
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "w-przelecz")!.click();
    expect(qa(".ad-sec.carriage .ad-item").map((n) => n.dataset.go)).toContain("rivia");
    expect(q(".ad-own-note").textContent).toBe("Strome podejście");
    // Zmiana nazwy i usunięcie.
    q(".ad-edit").click();
    const edit = q('.ad-form[data-form="edit"]') as HTMLFormElement;
    (edit.querySelector('[name="name"]') as HTMLInputElement).value = "Przełęcz pod Rivią";
    edit.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect((store.data.wlasne as { name: string }[])[0].name).toBe("Przełęcz pod Rivią");
    q('[data-act="delete"]').click();
    q('[data-act="delete"]').click();
    expect(store.data.wlasne).toEqual([]);
    expect(store.data.polozenia).toEqual({});
    expect(q('.ad-city[data-id="w-przelecz"]')).toBeNull();
  });

  it("tryb edycji: przywraca poprawione położenie", () => {
    make({ polozenia: { anchor: { map: "ishtar", x: 700, y: 600 } } });
    expect(q('.ad-city[data-id="anchor"]').getAttribute("transform")).toBe("translate(700,600)");
    q(".ad-edit").click();
    expect(q(".ad-name").textContent).toBe("Wybierz miasto");
    expect(view.root.textContent).toContain("Poprawione przez Ciebie1");
    // miasto bez punktu z listy
    expect(qa("[data-pick]").map((n) => n.dataset.pick)).toContain("mekan");
    search("anchor");
    q(".ad-edit").click(); // wyjście z edycji, wybór z wyszukiwarki
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "anchor")!.click();
    q(".ad-edit").click();
    (q('[data-act="reset"]') as HTMLButtonElement).click();
    expect(store.data.polozenia).toEqual({});
    expect(q('.ad-city[data-id="anchor"]').getAttribute("transform")).toBe("translate(667,640)");
  });
});
