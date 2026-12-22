import { newId, type Category, type Config, type MainButton } from "./model";
import { moveItem } from "./reorder";

export const addMainButton = (c: Config): Config => ({
  ...c,
  buttons: [...c.buttons, { id: newId(), label: "Nowy", kind: "command", command: "", categoryId: "", color: "" }],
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

export const addCategory = (c: Config): Config => ({
  ...c,
  categories: [...c.categories, { id: newId(), title: "Nowa kategoria", sections: [{ id: newId(), title: "", buttons: [] }] }],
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
  mapCat(c, catId, (x) => ({ ...x, sections: [...x.sections, { id: newId(), title: "Sekcja", buttons: [] }] }));

export const patchSection = (c: Config, catId: string, secId: string, title: string): Config =>
  mapCat(c, catId, (x) => ({ ...x, sections: x.sections.map((s) => (s.id === secId ? { ...s, title } : s)) }));

export const removeSection = (c: Config, catId: string, secId: string): Config =>
  mapCat(c, catId, (x) => ({ ...x, sections: x.sections.filter((s) => s.id !== secId) }));

export const addCatButton = (c: Config, catId: string, secId: string): Config =>
  mapCat(c, catId, (x) => ({
    ...x,
    sections: x.sections.map((s) => (s.id === secId ? { ...s, buttons: [...s.buttons, { id: newId(), label: "Nowy", command: "", color: "" }] } : s)),
  }));

export const patchCatButton = (c: Config, catId: string, secId: string, id: string, patch: { label?: string; command?: string; color?: string }): Config =>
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
