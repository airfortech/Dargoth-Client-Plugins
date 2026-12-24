import { BUILTIN_LAYOUTS, CLIENT_LAYOUT_ID, type LayoutDef } from "./builtinLayouts";
import type { ButtonRef } from "./editorOps";
import { newId, sanitizeConfig, type Config } from "./model";

/** Dawny klucz: jedna konfiguracja (przed układami). Zostaje nietknięty jako kopia. */
export const STORAGE_KEY = "konfiguracja";
/** Układy własne i wybrany układ. */
export const LAYOUTS_KEY = "uklady";
/** Czy przyciski są schowane (przełącznik pokaż/ukryj). */
export const HIDDEN_KEY = "ukryte";
/** Czy przełącznik pokaż/ukryj jest w panelu (domyślnie tak). */
export const TOGGLE_KEY = "przelacznik";

export interface Storage {
  get(key: string, def: unknown): unknown;
  set(key: string, value: unknown): void;
}

/** Przeciągany element: przycisk albo sekcja okienka kategorii. */
export type DragItem = ButtonRef | { kind: "section"; catId: string; secId: string };

export interface LayoutInfo {
  id: string;
  name: string;
  /** Wbudowany: tylko do odczytu, nie da się go usunąć ani przemianować. */
  builtin: boolean;
}

export interface Store {
  /** Konfiguracja wybranego układu. */
  get(): Config;
  /** Zmiana wybranego układu; wbudowany zostaje nietknięty: zmiana trafia do jego nowej kopii. */
  update(fn: (c: Config) => Config): void;
  subscribe(cb: () => void): () => void;
  /** Przyciski schowane (widać tylko przełącznik); wspólne dla wszystkich układów. */
  readonly hidden: boolean;
  setHidden(on: boolean): void;
  /** Przełącznik pokaż/ukryj w panelu; wyłączenie pokazuje schowane przyciski. */
  readonly showToggle: boolean;
  setShowToggle(on: boolean): void;
  readonly editMode: boolean;
  /** Włączenie zapamiętuje stan (punkt powrotu dla „Anuluj”), wyłączenie zostawia zmiany. */
  setEditMode(on: boolean): void;
  /** Czy od wejścia w tryb edycji coś się zmieniło. */
  readonly editDirty: boolean;
  /** „Anuluj”: przywraca układy z chwili wejścia w tryb edycji i kończy tryb edycji. */
  cancelEdit(): void;
  /** Przeciągany przycisk (tryb edycji): wspólny dla panelu i okienek kategorii. */
  drag: DragItem | null;
  /** Id elementu właśnie upuszczonego: rysowany z krótkim rozbłyskiem (tylko w trakcie zmiany). */
  landed: string | null;

  /** Wbudowane, potem własne. */
  layouts(): LayoutInfo[];
  readonly activeId: string;
  select(id: string): void;
  /** Kopia układu (domyślnie wybranego) jako nowy własny; zostaje wybrana. Zwraca id. */
  duplicate(id?: string): string;
  /** Nowy pusty własny układ (położenie panelu z wybranego); zostaje wybrany. */
  createEmpty(name?: string): string;
  /** Nowy własny układ z gotową konfiguracją (np. z importu); zostaje wybrany. */
  addLayout(name: string, config: Config): string;
  rename(id: string, name: string): void;
  remove(id: string): void;
  /** Własne układy z konfiguracją (do eksportu wszystkich). */
  customLayouts(): LayoutDef[];
  /** Dopisuje wiele własnych układów (import wszystkich); wybrany zostaje pierwszy z nich. */
  addLayouts(items: { name: string; config: Config }[]): string[];
  /** Wszystko, co plugin trzyma w pamięci (do kopii ustawień): klucze jak w `api.storage.global`. */
  exportData(): Record<string, unknown>;
  /**
   * Import kopii ustawień (dane już sprawdzone): zastępuje własne układy, wybrany układ, schowanie
   * i przełącznik; brakujący klucz wraca do domyślnej wartości. Kończy tryb edycji.
   */
  replaceAll(data: Record<string, unknown>): void;
}

const isBuiltin = (id: string) => BUILTIN_LAYOUTS.some((l) => l.id === id);

/** Własne układy z pamięci; zepsute wpisy są pomijane. */
export function readLayouts(raw: unknown): { active: string; layouts: LayoutDef[] } | null {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { layouts?: unknown }).layouts)) return null;
  const r = raw as { active?: unknown; layouts: unknown[] };
  const seen = new Set<string>();
  const layouts: LayoutDef[] = [];
  for (const l of r.layouts) {
    if (!l || typeof l !== "object") continue;
    const o = l as Record<string, unknown>;
    if (typeof o.id !== "string" || !o.id || seen.has(o.id) || isBuiltin(o.id)) continue;
    seen.add(o.id);
    const name = typeof o.name === "string" && o.name.trim() ? o.name.trim() : "Bez nazwy";
    layouts.push({ id: o.id, name, config: sanitizeConfig(o.config) });
  }
  const active = typeof r.active === "string" ? r.active : "";
  return { active, layouts };
}

export function createStore(storage: Storage): Store {
  let custom: LayoutDef[];
  let active: string;
  const saved = readLayouts(storage.get(LAYOUTS_KEY, null));
  if (saved) {
    custom = saved.layouts;
    active = saved.active;
  } else {
    // Przed układami: dotychczasowe przyciski stają się własnym układem „Mój układ”.
    const legacy = storage.get(STORAGE_KEY, null);
    if (legacy && typeof legacy === "object") {
      const id = newId();
      custom = [{ id, name: "Mój układ", config: sanitizeConfig(legacy) }];
      active = id;
    } else {
      custom = [];
      active = CLIENT_LAYOUT_ID;
    }
  }
  const find = (id: string) => BUILTIN_LAYOUTS.find((l) => l.id === id) ?? custom.find((l) => l.id === id);
  if (!find(active)) active = CLIENT_LAYOUT_ID;

  let editMode = false;
  let showToggle = storage.get(TOGGLE_KEY, true) !== false;
  // Bez przełącznika nie da się pokazać przycisków, więc schowane być nie mogą.
  let hidden = showToggle && storage.get(HIDDEN_KEY, false) === true;
  const setHiddenRaw = (on: boolean) => {
    if (hidden === on) return false;
    hidden = on;
    storage.set(HIDDEN_KEY, on);
    return true;
  };
  // Stan z chwili wejścia w tryb edycji. Zmiany tworzą nowe tablice, więc wystarczą referencje.
  let snapshot: { custom: LayoutDef[]; active: string } | null = null;
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((cb) => cb());
  const save = () => storage.set(LAYOUTS_KEY, { version: 1, active, layouts: custom });

  /** Nazwa wolna wśród układów: „X”, „X 2”… (dla kopii „X (kopia)”, „X (kopia 2)”). */
  const freeName = (base: string, copy: boolean) => {
    const names = new Set([...BUILTIN_LAYOUTS, ...custom].map((l) => l.name));
    const make = (n: number) => (copy ? `${base} (kopia${n > 1 ? ` ${n}` : ""})` : n > 1 ? `${base} ${n}` : base);
    let n = 1;
    while (names.has(make(n))) n++;
    return make(n);
  };
  const push = (name: string, config: Config): string => {
    const id = newId();
    custom = [...custom, { id, name, config: sanitizeConfig(config) }];
    return id;
  };
  const add = (name: string, config: Config): string => {
    const id = push(name, config);
    active = id;
    save();
    emit();
    return id;
  };

  return {
    get: () => find(active)!.config,
    update(fn) {
      const cur = find(active)!;
      const next = sanitizeConfig(fn(cur.config));
      if (isBuiltin(cur.id)) {
        add(freeName(cur.name, true), next);
        return;
      }
      custom = custom.map((l) => (l.id === cur.id ? { ...l, config: next } : l));
      save();
      emit();
    },
    subscribe(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    get editMode() {
      return editMode;
    },
    get hidden() {
      return hidden;
    },
    setHidden(on) {
      if (setHiddenRaw(on && showToggle)) emit();
    },
    get showToggle() {
      return showToggle;
    },
    setShowToggle(on) {
      if (showToggle === on) return;
      showToggle = on;
      storage.set(TOGGLE_KEY, on);
      if (!on) setHiddenRaw(false);
      emit();
    },
    setEditMode(on) {
      // Tryb edycji pokazuje schowane przyciski.
      if (on) setHiddenRaw(false);
      if (on && !editMode) snapshot = { custom, active };
      if (!on) snapshot = null;
      editMode = on;
      emit();
    },
    get editDirty() {
      return !!snapshot && (snapshot.custom !== custom || snapshot.active !== active);
    },
    cancelEdit() {
      if (!editMode || !snapshot) return;
      const dirty = snapshot.custom !== custom || snapshot.active !== active;
      custom = snapshot.custom;
      active = snapshot.active;
      snapshot = null;
      editMode = false;
      if (dirty) save();
      emit();
    },
    drag: null,
    landed: null,

    layouts: () => [...BUILTIN_LAYOUTS.map((l) => ({ id: l.id, name: l.name, builtin: true })), ...custom.map((l) => ({ id: l.id, name: l.name, builtin: false }))],
    get activeId() {
      return active;
    },
    select(id) {
      if (id === active || !find(id)) return;
      active = id;
      save();
      emit();
    },
    duplicate(id = active) {
      const src = find(id);
      if (!src) return active;
      return add(freeName(src.name, true), src.config);
    },
    createEmpty(name = "Nowy układ") {
      return add(freeName(name, false), sanitizeConfig({ settings: find(active)!.config.settings }));
    },
    addLayout(name, config) {
      return add(freeName(name.trim() || "Zaimportowany", false), config);
    },
    rename(id, name) {
      const n = name.trim();
      if (!n || isBuiltin(id) || !custom.some((l) => l.id === id)) return;
      custom = custom.map((l) => (l.id === id ? { ...l, name: n } : l));
      save();
      emit();
    },
    customLayouts: () => custom,
    addLayouts(items) {
      const ids = items.map((it) => push(freeName(it.name.trim() || "Zaimportowany", false), it.config));
      if (ids.length) {
        active = ids[0];
        save();
        emit();
      }
      return ids;
    },
    exportData: () => ({ [LAYOUTS_KEY]: { version: 1, active, layouts: custom }, [HIDDEN_KEY]: hidden, [TOGGLE_KEY]: showToggle }),
    replaceAll(data) {
      const l = readLayouts(data[LAYOUTS_KEY]);
      custom = l?.layouts ?? [];
      active = l && find(l.active) ? l.active : CLIENT_LAYOUT_ID;
      showToggle = data[TOGGLE_KEY] !== false;
      hidden = showToggle && data[HIDDEN_KEY] === true;
      editMode = false;
      snapshot = null;
      save();
      storage.set(TOGGLE_KEY, showToggle);
      storage.set(HIDDEN_KEY, hidden);
      emit();
    },
    remove(id) {
      if (isBuiltin(id) || !custom.some((l) => l.id === id)) return;
      custom = custom.filter((l) => l.id !== id);
      if (active === id) active = CLIENT_LAYOUT_ID;
      save();
      emit();
    },
  };
}
