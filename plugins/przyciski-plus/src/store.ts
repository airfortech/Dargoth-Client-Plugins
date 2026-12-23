import type { ButtonRef } from "./editorOps";
import { sanitizeConfig, type Config } from "./model";

export const STORAGE_KEY = "konfiguracja";

export interface Storage {
  get(key: string, def: unknown): unknown;
  set(key: string, value: unknown): void;
}

/** Przeciągany element: przycisk albo sekcja okienka kategorii. */
export type DragItem = ButtonRef | { kind: "section"; catId: string; secId: string };

export interface Store {
  get(): Config;
  update(fn: (c: Config) => Config): void;
  subscribe(cb: () => void): () => void;
  readonly editMode: boolean;
  setEditMode(on: boolean): void;
  /** Przeciągany przycisk (tryb edycji): wspólny dla panelu i okienek kategorii. */
  drag: DragItem | null;
  /** Id elementu właśnie upuszczonego: rysowany z krótkim rozbłyskiem (tylko w trakcie zmiany). */
  landed: string | null;
}

export function createStore(storage: Storage): Store {
  let config = sanitizeConfig(storage.get(STORAGE_KEY, {}));
  let editMode = false;
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((cb) => cb());
  return {
    get: () => config,
    update(fn) {
      config = sanitizeConfig(fn(config));
      storage.set(STORAGE_KEY, config);
      emit();
    },
    subscribe(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    get editMode() {
      return editMode;
    },
    setEditMode(on) {
      editMode = on;
      emit();
    },
    drag: null,
    landed: null,
  };
}
