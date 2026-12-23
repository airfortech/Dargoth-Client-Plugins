/*
 * Podgląd miejsca przy przeciąganiu (tryb edycji). W miejscu, gdzie przycisk albo sekcja
 * trafi po upuszczeniu, stoi znacznik (.pp-ph), a przeciągany element znika ze swojego
 * miejsca; pozostałe elementy rozsuwają się z animacją (FLIP). Bez znacznika (złe miejsce)
 * przeciągany element wraca na swoje miejsce. Stan to sam DOM: znacznik i klasa źródła.
 */

export const PH_CLASS = "pp-ph";
export const SRC_CLASS = "pp-drag-src";
const HIDDEN = "pp-hidden";

export type Axis = "x" | "y";
type Box = { left: number; top: number; width: number; height: number };

/** Kontener, w którym stoi znacznik: elementy `sel` w kolejności, oś układu, rodzaj znacznika. */
export interface Slot {
  container: HTMLElement;
  sel: string;
  axis: Axis;
  kind: "btn" | "sec";
  /** Na końcu znacznik staje przed tym elementem (np. przyciskiem „+ Sekcja”). */
  endBefore?: Element | null;
}

/** Czy wskaźnik jest w drugiej połowie elementu (wtedy miejsce za nim). */
export function afterHalf(r: Box, x: number, y: number, axis: Axis): boolean {
  return axis === "x" ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
}

/**
 * Miejsce dla wskaźnika nad pustym obszarem kontenera: indeks pierwszego elementu, który
 * leży dalej niż wskaźnik. Poziomo linie zawijają się w dół, pionowo kolumny w prawo.
 */
export function slotIndex(rects: Box[], x: number, y: number, axis: Axis): number {
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (axis === "x") {
      if (y < r.top) return i;
      if (y <= r.top + r.height && x < r.left + r.width / 2) return i;
    } else {
      if (x < r.left) return i;
      if (x <= r.left + r.width && y < r.top + r.height / 2) return i;
    }
  }
  return rects.length;
}

const isItem = (e: Element, sel: string) => e.matches(sel) && !e.classList.contains(SRC_CLASS) && !e.classList.contains(PH_CLASS);
const items = (c: Element, sel: string) => Array.from(c.children).filter((e) => isItem(e, sel)) as HTMLElement[];

export const placeholder = (doc: Document): HTMLElement | null => doc.querySelector<HTMLElement>(`.${PH_CLASS}`);
const source = (doc: Document): HTMLElement | null => doc.querySelector<HTMLElement>(`.${SRC_CLASS}`);

function nextItem(el: Element, sel: string): Element | null {
  let n = el.nextElementSibling;
  while (n && !isItem(n, sel)) n = n.nextElementSibling;
  return n;
}

const reducedMotion = (doc: Document) => !!doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Zmiana układu z animacją: elementy kontenerów przesuwają się płynnie z dawnego miejsca
 * do nowego. Trwająca animacja przechodzi płynnie w następną.
 */
export function flip(doc: Document, containers: Array<Element | null | undefined>, mutate: () => void): void {
  const els = [...new Set(containers.filter((c): c is Element => !!c))]
    .flatMap((c) => Array.from(c.children) as HTMLElement[])
    .filter((e) => !e.classList.contains(PH_CLASS));
  const before = new Map(els.map((e) => [e, e.getBoundingClientRect()]));
  for (const e of els) {
    e.style.transition = "none";
    e.style.transform = "";
  }
  mutate();
  const moved: HTMLElement[] = [];
  if (!reducedMotion(doc)) {
    for (const [e, r] of before) {
      if (!e.isConnected || e.classList.contains(HIDDEN)) continue;
      const n = e.getBoundingClientRect();
      const dx = r.left - n.left;
      const dy = r.top - n.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      e.style.transform = `translate(${dx}px, ${dy}px)`;
      moved.push(e);
    }
  }
  void doc.body.offsetWidth; // przeliczenie układu, żeby przejście ruszyło od dawnego miejsca
  for (const e of els) {
    e.style.transition = moved.includes(e) ? "transform 170ms cubic-bezier(.2,.7,.3,1)" : "";
    e.style.transform = "";
  }
}

/** Stawia znacznik w kontenerze przed elementem `before` (null: na końcu). */
export function place(doc: Document, slot: Slot, before: Element | null): void {
  let ph = placeholder(doc);
  if (ph && ph.parentElement === slot.container && nextItem(ph, slot.sel) === before) return;
  const src = source(doc);
  flip(doc, [ph?.parentElement, slot.container, src?.parentElement], () => {
    if (!ph) {
      ph = doc.createElement("div");
      ph.className = `${PH_CLASS} ${PH_CLASS}--${slot.kind}`;
      // Rozmiar przeciąganego elementu (jeszcze widocznego); sekcja najwyżej 120 px.
      const r = src?.getBoundingClientRect();
      if (slot.kind === "btn") {
        ph.style.width = `${Math.round(r?.width || 60)}px`;
        ph.style.height = `${Math.round(r?.height || 24)}px`;
      } else ph.style.height = `${Math.round(Math.min(120, r?.height || 40))}px`;
    }
    slot.container.insertBefore(ph, before ?? slot.endBefore ?? null);
    src?.classList.add(HIDDEN);
  });
}

/** Znacznik według wskaźnika nad elementem `target` w kontenerze. */
export function track(doc: Document, slot: Slot, target: Element, x: number, y: number): void {
  const ph = placeholder(doc);
  if (ph && ph.contains(target)) return; // nad znacznikiem: bez zmian
  const list = items(slot.container, slot.sel);
  const over = list.find((e) => e.contains(target));
  let idx: number;
  if (over) idx = list.indexOf(over) + (afterHalf(over.getBoundingClientRect(), x, y, slot.axis) ? 1 : 0);
  else if (target !== slot.container && ph?.parentElement === slot.container) return; // nad czymś innym w kontenerze: zostaje
  else idx = slotIndex(list.map((e) => e.getBoundingClientRect()), x, y, slot.axis);
  place(doc, slot, list[idx] ?? null);
}

/** Zdejmuje znacznik; przeciągany element wraca na swoje miejsce. */
export function clearPlaceholder(doc: Document, animate = true): void {
  const ph = placeholder(doc);
  if (!ph) return;
  const src = source(doc);
  const run = () => {
    ph.remove();
    src?.classList.remove(HIDDEN);
  };
  if (animate) flip(doc, [ph.parentElement, src?.parentElement], run);
  else run();
}

/** Pozycja znacznika w kontenerze (bez przeciąganego elementu); null, gdy go tam nie ma. */
export function phIndex(doc: Document, container: Element, sel: string): number | null {
  const ph = placeholder(doc);
  if (!ph || ph.parentElement !== container) return null;
  let n = 0;
  for (let e = ph.previousElementSibling; e; e = e.previousElementSibling) if (isItem(e, sel)) n++;
  return n;
}

/** Początek przeciągania: element jest źródłem (znika, gdy pojawi się znacznik). */
export function startDrag(el: HTMLElement): void {
  el.classList.add(SRC_CLASS);
}

/** Koniec przeciągania: bez znacznika i bez źródła. */
export function endDrag(doc: Document): void {
  clearPlaceholder(doc, false);
  doc.querySelectorAll(`.${SRC_CLASS}`).forEach((e) => e.classList.remove(SRC_CLASS, HIDDEN));
}
