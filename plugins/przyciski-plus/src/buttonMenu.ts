import type { EditTarget } from "./buttonEditor";
import type { MenuItem } from "./contextMenu";
import * as ops from "./editorOps";
import { newId } from "./model";
import type { Store } from "./store";

export interface ButtonMenuDeps {
  store: Store;
  /** Otwiera formularz przycisku. */
  edit(t: EditTarget): void;
  /** Otwiera okno ustawień Przyciski+. */
  openSettings(): void;
}

const windowLabel = (title: string) => `Okienko „${title || "Kategoria"}”`;

/** Pozycje menu pod prawym kliknięciem na przycisku (panelu albo okienka kategorii). */
export function buttonMenuItems(t: EditTarget, d: ButtonMenuDeps): MenuItem[] {
  const { store } = d;
  const add = () => {
    const id = newId();
    if (t.kind === "main") {
      store.update((c) => ops.insertMainButtonAfter(c, t.id, id));
      d.edit({ kind: "main", id });
    } else {
      store.update((c) => ops.insertCatButtonAfter(c, t.catId, t.secId, t.id, id));
      d.edit({ kind: "cat", catId: t.catId, secId: t.secId, id });
    }
  };
  const remove = () =>
    store.update((c) => (t.kind === "main" ? ops.removeMainButton(c, t.id) : ops.removeCatButton(c, t.catId, t.secId, t.id)));
  // „Przenieś” rozwija listę miejsc: panel i inne okienka (między sekcjami przeciąga się w trybie edycji).
  // Przycisk otwierający kategorię zostaje w panelu (bez tej pozycji).
  const config = store.get();
  const movable = t.kind === "cat" || config.buttons.find((b) => b.id === t.id)?.kind === "command";
  const targets: MenuItem[] = [];
  if (movable && t.kind === "cat") {
    targets.push({ label: "Panel", onClick: () => store.update((c) => ops.moveButtonTo(c, t, { kind: "main", index: c.buttons.length })) });
  }
  if (movable)
    for (const cat of config.categories) {
      if (t.kind === "cat" && cat.id === t.catId) continue;
      targets.push({ label: windowLabel(cat.title), onClick: () => store.update((c) => ops.moveToCategoryEnd(c, t, cat.id)) });
    }
  return [
    { label: "Edytuj przycisk", onClick: () => d.edit(t) },
    { label: "Dodaj przycisk obok", onClick: add },
    ...(targets.length ? [{ label: "Przenieś", submenu: targets }] : []),
    { label: "Usuń przycisk", onClick: remove, danger: true },
    { label: store.editMode ? "Wyłącz tryb edycji" : "Włącz tryb edycji", onClick: () => store.setEditMode(!store.editMode) },
    ...(store.editDirty ? [{ label: "Anuluj zmiany", onClick: () => store.cancelEdit() }] : []),
    { label: "Ustawienia Przyciski+", onClick: () => d.openSettings() },
  ];
}

/** Pozycje menu pod prawym kliknięciem na sekcji okienka kategorii. */
export function sectionMenuItems(catId: string, secId: string, d: ButtonMenuDeps): MenuItem[] {
  const { store } = d;
  const targets: MenuItem[] = store
    .get()
    .categories.filter((c) => c.id !== catId)
    .map((cat) => ({ label: windowLabel(cat.title), onClick: () => store.update((c) => ops.moveSectionToCategory(c, catId, secId, cat.id)) }));
  return [
    {
      label: "Dodaj przycisk w sekcji",
      onClick: () => {
        const id = newId();
        store.update((c) => ops.addCatButton(c, catId, secId, id));
        d.edit({ kind: "cat", catId, secId, id });
      },
    },
    ...(targets.length ? [{ label: "Przenieś", submenu: targets }] : []),
    { label: "Usuń sekcję", onClick: () => store.update((c) => ops.removeSection(c, catId, secId)), danger: true },
    { label: store.editMode ? "Wyłącz tryb edycji" : "Włącz tryb edycji", onClick: () => store.setEditMode(!store.editMode) },
    ...(store.editDirty ? [{ label: "Anuluj zmiany", onClick: () => store.cancelEdit() }] : []),
    { label: "Ustawienia Przyciski+", onClick: () => d.openSettings() },
  ];
}
