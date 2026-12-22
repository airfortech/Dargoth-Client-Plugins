import type { TextTone } from "./colors";
import { newId, type Category, type Config, type MainButton } from "./model";
import { moveItem } from "./reorder";

export const addMainButton = (c: Config, id: string = newId()): Config => ({
  ...c,
  buttons: [...c.buttons, { id, label: "Nowy", kind: "command", command: "", categoryId: "", color: "", textTone: "" }],
});

export const patchMainButton = (c: Config, id: string, patch: Partial<MainButton>): Config => ({
  ...c,
  buttons: c.buttons.map((b) => (b.id === id ? { ...b, ...patch } : b)),
});

export const removeMainButton = (c: Config, id: string): Config => ({ ...c, buttons: c.buttons.filter((b) => b.id !== id) });

export const moveMainButton = (c: Config, id: string, delta: number): Config => {
  const i = c.buttons.findIndex((b) => b.id === id);
  return i < 0 ? c : { ...c, buttons: moveItem(c.buttons, i, i + delta) };
};

export const addCategory = (c: Config, id: string = newId()): Config => ({
  ...c,
  categories: [...c.categories, { id, title: "Nowa kategoria", sections: [{ id: newId(), title: "", buttons: [] }] }],
});

/** Usuwa kategorię; przyciski główne, które na nią wskazywały, zostają z pustym `categoryId`. */
export const removeCategory = (c: Config, id: string): Config => ({
  ...c,
  categories: c.categories.filter((x) => x.id !== id),
  buttons: c.buttons.map((b) => (b.categoryId === id ? { ...b, categoryId: "" } : b)),
});

const mapCat = (c: Config, id: string, fn: (cat: Category) => Category): Config => ({
  ...c,
  categories: c.categories.map((x) => (x.id === id ? fn(x) : x)),
});

export const patchCategory = (c: Config, id: string, patch: Partial<Pick<Category, "title">>): Config => mapCat(c, id, (x) => ({ ...x, ...patch }));

export const addSection = (c: Config, catId: string): Config =>
  mapCat(c, catId, (x) => ({ ...x, sections: [...x.sections, { id: newId(), title: "", buttons: [] }] }));

export const patchSection = (c: Config, catId: string, secId: string, title: string): Config =>
  mapCat(c, catId, (x) => ({ ...x, sections: x.sections.map((s) => (s.id === secId ? { ...s, title } : s)) }));

export const removeSection = (c: Config, catId: string, secId: string): Config =>
  mapCat(c, catId, (x) => ({ ...x, sections: x.sections.filter((s) => s.id !== secId) }));

export const addCatButton = (c: Config, catId: string, secId: string, id: string = newId()): Config =>
  mapCat(c, catId, (x) => ({
    ...x,
    sections: x.sections.map((s) => (s.id === secId ? { ...s, buttons: [...s.buttons, { id, label: "Nowy", command: "", color: "", textTone: "" }] } : s)),
  }));

export const patchCatButton = (c: Config, catId: string, secId: string, id: string, patch: { label?: string; command?: string; color?: string; textTone?: TextTone }): Config =>
  mapCat(c, catId, (x) => ({
    ...x,
    sections: x.sections.map((s) => (s.id === secId ? { ...s, buttons: s.buttons.map((b) => (b.id === id ? { ...b, ...patch } : b)) } : s)),
  }));

export const removeCatButton = (c: Config, catId: string, secId: string, id: string): Config =>
  mapCat(c, catId, (x) => ({
    ...x,
    sections: x.sections.map((s) => (s.id === secId ? { ...s, buttons: s.buttons.filter((b) => b.id !== id) } : s)),
  }));

export const moveCatButton = (c: Config, catId: string, secId: string, id: string, delta: number): Config =>
  mapCat(c, catId, (x) => ({
    ...x,
    sections: x.sections.map((s) => {
      if (s.id !== secId) return s;
      const i = s.buttons.findIndex((b) => b.id === id);
      return i < 0 ? s : { ...s, buttons: moveItem(s.buttons, i, i + delta) };
    }),
  }));

/** Przenosi przycisk kategorii na pozycję `toIdx` w sekcji `toSec` (także innej). Indeks poza zakresem: na koniec. */
export const moveCatButtonTo = (c: Config, catId: string, fromSec: string, fromIdx: number, toSec: string, toIdx: number): Config => {
  const cat = c.categories.find((x) => x.id === catId);
  const from = cat?.sections.find((s) => s.id === fromSec);
  const to = cat?.sections.find((s) => s.id === toSec);
  if (!cat || !from || !to || fromIdx < 0 || fromIdx >= from.buttons.length) return c;
  if (fromSec === toSec) return mapCat(c, catId, (x) => ({ ...x, sections: x.sections.map((s) => (s.id === fromSec ? { ...s, buttons: moveItem(s.buttons, fromIdx, toIdx) } : s)) }));
  const btn = from.buttons[fromIdx];
  return mapCat(c, catId, (x) => ({
    ...x,
    sections: x.sections.map((s) => {
      if (s.id === fromSec) return { ...s, buttons: s.buttons.filter((_, i) => i !== fromIdx) };
      if (s.id === toSec) {
        const list = s.buttons.slice();
        list.splice(Math.max(0, Math.min(toIdx, list.length)), 0, btn);
        return { ...s, buttons: list };
      }
      return s;
    }),
  }));
};

const blankMain = (id: string): MainButton => ({ id, label: "Nowy", kind: "command", command: "", categoryId: "", color: "", textTone: "" });

/** Nowy przycisk główny zaraz za `afterId` (gdy go nie ma: na końcu). */
export const insertMainButtonAfter = (c: Config, afterId: string, id: string = newId()): Config => {
  const i = c.buttons.findIndex((b) => b.id === afterId);
  const buttons = c.buttons.slice();
  buttons.splice(i < 0 ? buttons.length : i + 1, 0, blankMain(id));
  return { ...c, buttons };
};

/** Nowy przycisk w sekcji kategorii zaraz za `afterId` (gdy go nie ma: na końcu sekcji). */
export const insertCatButtonAfter = (c: Config, catId: string, secId: string, afterId: string, id: string = newId()): Config =>
  mapCat(c, catId, (x) => ({
    ...x,
    sections: x.sections.map((s) => {
      if (s.id !== secId) return s;
      const i = s.buttons.findIndex((b) => b.id === afterId);
      const buttons = s.buttons.slice();
      buttons.splice(i < 0 ? buttons.length : i + 1, 0, { id, label: "Nowy", command: "", color: "", textTone: "" });
      return { ...s, buttons };
    }),
  }));

/** Przenosi sekcję kategorii na pozycję `to` (indeks poza zakresem przycinany). */
export const moveSectionTo = (c: Config, catId: string, from: number, to: number): Config =>
  mapCat(c, catId, (x) => ({ ...x, sections: moveItem(x.sections, from, to) }));

/** Przesuwa sekcję o `delta` (−1 w górę, +1 w dół). */
export const moveSection = (c: Config, catId: string, secId: string, delta: number): Config => {
  const i = c.categories.find((x) => x.id === catId)?.sections.findIndex((s) => s.id === secId) ?? -1;
  return i < 0 ? c : moveSectionTo(c, catId, i, i + delta);
};
