// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import TRANSPORTS from "../src/data/transports.json";
import { PLACES } from "../src/data/placesData";
import { createAtlasView, type AnchorInfo, type AtlasView, type Store } from "../src/view";
import type { Transport } from "../src/connections";
import { ATLAS_CSS } from "../src/css";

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
const root = () => view.root;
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
  it("kolejność połączeń: wybór zmienia listę i zapisuje się", () => {
    make({ mapa: "stary" });
    search("nuln");
    qa(".ad-item[data-go]").find((n) => n.dataset.go === "nuln")!.click();
    const ships = () => qa(".ad-sec.ship .ad-item").map((n) => n.dataset.go);
    expect(ships()[0]).toBe("kraina-zgromadzenia");
    (q('[data-sort="name"]') as HTMLButtonElement).click();
    expect(ships()).toEqual(["blekitna-wstega", "bogenhafen", "kraina-zgromadzenia", "kreutzhofen"]);
    expect(store.data.sortowanie).toBe("name");
    expect(q('[data-sort="name"]').getAttribute("aria-pressed")).toBe("true");
  });

  it("GPS: kropka na mapie, „Pokaż”, „Jestem tutaj” zapisuje punkt kliknięcia", () => {
    let fix: { map: "ishtar" | "stary"; x: number; y: number; quality: "near"; hops: number; area: string; room: number } | null = {
      map: "ishtar",
      x: 700,
      y: 690,
      quality: "near",
      hops: 1,
      area: "Wyzima",
      room: 5,
    };
    const calls: unknown[] = [];
    let anchors: AnchorInfo[] = [];
    store = memoryStore({ mapa: "ishtar" });
    view = createAtlasView({
      places: PLACES,
      transports: TRANSPORTS as Transport[],
      images: { ishtar: "a.webp", stary: "b.webp" },
      store,
      gps: {
        state: () => ({ fix, area: "Wyzima" }),
        here: (...a) => {
          calls.push(a);
          const [map, x, y] = a;
          anchors = [...anchors, { area: "Wyzima", iid: "i5", room: 5, roomId: 5, gx: 0, gy: 0, map, x, y, index: anchors.length, found: true, name: "", steps: 0 }];
          return true;
        },
        nudge: (...a) => (calls.push(["nudge", ...a]), true),
        moveAnchor: (...a) => {
          calls.push(["move", ...a]);
          anchors = anchors.map((o) => (o.index === a[0] ? { ...o, map: a[1], x: a[2], y: a[3] } : o));
        },
        goTo: (i) => (calls.push(["goTo", i]), true),
        lead: () => {},
        canGoHome: () => false,
        goHome: () => {},
        highlight: () => {},
        locateRoom: () => null,
        anchors: () => anchors,
        removeAnchor: (i) => {
          calls.push(["del", i]);
          anchors = anchors.filter((o) => o.index !== i).map((o, k) => ({ ...o, index: k }));
        },
        recalc: () => {},
        lost: () => ({ user: 0, stops: 0 }),
        setPlaces: () => {},
      },
    });
    document.body.appendChild(view.root);
    const me = q(".ad-me");
    expect(me.hasAttribute("hidden")).toBe(false);
    expect(me.getAttribute("transform")).toBe("translate(700,690)");
    expect(me.getAttribute("class")).toContain("q-near");
    expect(q(".ad-gps-txt").textContent).toBe("Jesteś: obszar Wyzima · położenie zgrubne");
    expect(q(".ad-gps-txt").getAttribute("title")).toContain("sąsiedniego obszaru");
    expect((q(".ad-locate") as HTMLButtonElement).disabled).toBe(false);
    // „Pokaż” przełącza mapę razem z zakładką.
    fix = { ...fix!, map: "stary" };
    view.updateGps();
    q('[data-act="show-me"]').click();
    expect(q(".ad-tab[aria-selected=true]").dataset.map).toBe("stary");
    expect(q(".ad-me").hasAttribute("hidden")).toBe(false);
    fix = { ...fix, map: "ishtar" };
    q(".ad-tab[data-map=ishtar]").click();
    // Jestem tutaj: tryb edycji, zakładka GPS, przycisk, kliknięcie mapy.
    q(".ad-edit").click();
    expect(root().querySelector('[data-act="calib"]')).toBeNull(); // zakładka Miejsca
    q('[data-etab="gps"]').click();
    q('[data-act="calib"]').click();
    const stage = q(".ad-stage");
    const ev = (type: string) => new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "mouse", button: 0, clientX: 0, clientY: 0 });
    stage.dispatchEvent(ev("pointerdown"));
    stage.dispatchEvent(ev("pointerup"));
    expect(calls).toHaveLength(1);
    expect((calls[0] as unknown[])[0]).toBe("ishtar");
    // Nowa kalibracja jest zaznaczona: romb na mapie i na liście.
    expect(q(".ad-anchor.is-sel")).not.toBeNull();
    expect(q('[data-anchor="0"]').className).toContain("is-sel");
    const { x: ax, y: ay } = anchors[0];
    // Strzałki przesuwają zaznaczoną kalibrację: zwykły klik o 2 px, z Shiftem o 10 px.
    q('[data-nudge="8"]').click();
    q('[data-nudge="6"]').dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    expect(calls.slice(1)).toEqual([
      ["move", 0, "ishtar", ax, ay - 2],
      ["move", 0, "ishtar", ax + 10, ay - 2],
    ]);
    // Gotowe, potem klik na liście: zaznacza i przenosi mapę klienta.
    q('[data-act="a-done"]').click();
    expect(root().querySelector(".ad-anchor.is-sel")).toBeNull();
    q('[data-anchor="0"]').click();
    expect(calls.at(-1)).toEqual(["goTo", 0]);
    // Usuwanie z potwierdzeniem.
    q('[data-act="a-del"]').click();
    expect(anchors).toHaveLength(1);
    q('[data-act="a-del"]').click();
    expect(anchors).toHaveLength(0);
    expect(root().querySelector(".ad-anchor")).toBeNull();
    // Zakładka Miejsca: bez rombów.
    q('[data-etab="places"]').click();
    expect(root().classList.contains("is-gps")).toBe(false);
    // Brak pozycji: kropka znika.
    fix = null;
    view.updateGps();
    expect(q(".ad-me").hasAttribute("hidden")).toBe(true);
  });

  it("reload (po wczytaniu kopii) czyta punkty, własne miejsca i mapę z pamięci od nowa", () => {
    make({ mapa: "ishtar" });
    store.set("polozenia", { wyzima: { map: "ishtar", x: 10, y: 20 } });
    store.set("wlasne", [{ id: "w-przelecz", name: "Przełęcz", map: "ishtar", note: "" }]);
    view.reload();
    expect(q('.ad-city[data-id="wyzima"]').getAttribute("transform")).toBe("translate(10,20)");
    q(".ad-edit").click();
    expect(view.root.textContent).toContain("Przełęcz");
    store.set("mapa", "stary");
    view.reload();
    expect(q(".ad-tab[aria-selected=true]").dataset.map).toBe("stary");
  });

  it("rysuje miasta Ishtar z punktem, bez miejsc bez położenia", () => {
    make();
    const ids = qa(".ad-city").map((n) => n.dataset.id);
    expect(ids).toContain("wyzima");
    expect(ids).toContain("bialy-most");
    expect(ids).not.toContain("nuln");
    expect(ids).not.toContain("mekan");
    expect(q('.ad-city[data-id="murivel"]').getAttribute("class")).toContain("approx");
    // położenia ustawione przez gracza są wpisane do danych na stałe
    expect(q('.ad-city[data-id="bialy-most"]').getAttribute("class")).not.toContain("approx");
    expect(q('.ad-city[data-id="bialy-most"]').getAttribute("transform")).toBe("translate(650,551)");
    expect(q('.ad-city[data-id="eysenlaan"]').getAttribute("transform")).toBe("translate(1265,691)");
    expect(q('.ad-city[data-id="guleta"]').getAttribute("transform")).toBe("translate(1267,624)");
  });

  it("wybór z wyszukiwarki pokazuje połączenia i rysuje łuki", () => {
    make();
    search("wyz");
    const hit = qa(".ad-item[data-go]").find((n) => n.dataset.go === "wyzima")!;
    hit.click();
    expect(q(".ad-name").textContent).toBe("Wyzima");
    const dests = qa(".ad-sec.carriage .ad-item").map((n) => n.dataset.go);
    expect(dests).toEqual(["anchor", "bialy-most", "piana", "oxenfurt"]);
    expect(qa(".ad-route.carriage").length).toBe(4);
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
    expect(qa(".ad-route.ship.hl").length).toBe(2);
    expect(qa(".ad-route.ship.fade").length).toBeGreaterThan(0);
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

  it("mapa jest układana w rozdzielczości obrazu (2×) i skalowana o połowę", () => {
    make();
    const world = q(".ad-world");
    q(".ad-zoom button").click(); // +
    const cssScale = Number(/scale\(([^)]+)\)/.exec(world.style.transform)![1]);
    // kropka ma skalę 1 / skala widoku (przy wielkości 100%); świat jest 2× większy,
    // więc skala CSS świata to połowa skali widoku
    const k = Number(/scale\(([^)]+)\)/.exec(q('.ad-city[data-id="novigrad"] .ad-pin').getAttribute("transform")!)![1]);
    expect(cssScale).toBeCloseTo(1 / k / 2);
    const css = ATLAS_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/\.ad-world \{[^}]*width: 3840px; height: 2330px;/);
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
    expect(q('.ad-city[data-id="anchor"]').getAttribute("transform")).toBe("translate(721,623)");
  });
});
