/**
 * Stan postaci (Char.State) tak, jak liczy go stopka klienta: te same zakresy,
 * wartości spoczynkowe i progi kolorów. Plugin nie ma dostępu do kodu klienta,
 * więc to jest kopia reguł; po zmianie ich w kliencie trzeba ją poprawić.
 */
export type VitalKey = "hp" | "fatigue" | "stuffed" | "encumbrance" | "soaked" | "mana" | "improve" | "form" | "intox" | "headache" | "panic";
export type Level = "success" | "warning" | "danger";
export type CharState = Partial<Record<VitalKey, number>>;

interface Config {
  short: string;
  name: string;
  max: number;
  /** Wartość spoczynkowa (gracz nie ma problemu); poza nią statystyka jest „na drugim końcu”. */
  rest?: number;
  /** Wyższa wartość jest gorsza (zmęczenie). */
  flip?: boolean;
  /** Gra podaje HP od 0, gracz liczy od 1. */
  plusOne?: boolean;
}

const CONFIG: Record<VitalKey, Config> = {
  hp: { short: "HP", name: "Kondycja", max: 6, plusOne: true },
  fatigue: { short: "ZM", name: "Zmęczenie", max: 9, flip: true },
  stuffed: { short: "GLO", name: "Głód", max: 3, rest: 3 },
  encumbrance: { short: "OBC", name: "Obciążenie", max: 6, rest: 0 },
  soaked: { short: "PRA", name: "Pragnienie", max: 3, rest: 3 },
  mana: { short: "MANA", name: "Mana", max: 8, rest: 8 },
  improve: { short: "POS", name: "Postępy", max: 15, rest: 0 },
  form: { short: "FOR", name: "Forma", max: 3, rest: 3 },
  intox: { short: "UPI", name: "Upicie", max: 9, rest: 0 },
  headache: { short: "KAC", name: "Kac", max: 6, rest: 0 },
  panic: { short: "PAN", name: "Panika", max: 4, rest: 0 },
};

export const VITAL_KEYS = Object.keys(CONFIG) as VitalKey[];
export const isVitalKey = (key: unknown): key is VitalKey => typeof key === "string" && key in CONFIG;

export interface Reading {
  key: VitalKey;
  short: string;
  name: string;
  value: number;
  max: number;
  level: Level;
  /** Na przeciwnym końcu niż stan spoczynkowy (głód, pełne obciążenie...): to miga najmocniej. */
  alert: boolean;
  /** Gra jeszcze nic nie podała (np. offline): wartość jest pusta („–”). */
  unknown?: boolean;
}

/** Poziom: im gorzej, tym czerwieniej (progi 1/3 i 2/3, a dla HP 3 i 5). */
export function levelOf(value: number, max: number, reverse: boolean, isHp: boolean): Level {
  if (isHp) return value <= 3 ? "danger" : value <= 5 ? "warning" : "success";
  const ratio = max === 0 ? 0 : value / max;
  if (reverse) return ratio >= 2 / 3 ? "danger" : ratio >= 1 / 3 ? "warning" : "success";
  return ratio <= 1 / 3 ? "danger" : ratio <= 2 / 3 ? "warning" : "success";
}

export function readVital(key: VitalKey, raw: number): Reading {
  const c = CONFIG[key];
  let value = raw;
  let max = c.max;
  if (c.plusOne) {
    value += 1;
    max += 1;
  }
  value = Math.max(0, Math.min(max, value));
  const reverse = c.rest === 0 || c.flip === true;
  const opposite = c.rest !== undefined ? (c.rest > 0 ? 0 : max) : null;
  return { key, short: c.short, name: c.name, value, max, level: levelOf(value, max, reverse, key === "hp"), alert: opposite !== null && value === opposite };
}

/** Kolejność gracza, a potem reszta: żadna statystyka nie wypada. */
export function orderKeys(order: readonly string[] | undefined): VitalKey[] {
  const picked = (order ?? []).filter(isVitalKey);
  return [...new Set([...picked, ...VITAL_KEYS])];
}

/** Pusta statystyka: gra nic nie podała, ale zna jej zakres. */
function unknownVital(key: VitalKey): Reading {
  const r = readVital(key, 0);
  return { ...r, value: 0, level: "success", alert: false, unknown: true };
}

/**
 * Statystyki do pokazania: każda, o której gra już powiedziała (także w stanie
 * spoczynku), w kolejności gracza. Forma znika u postaci, która jej nie ma
 * (Char.Options form 0). Brakujące statystyki są puste („–/7”), więc stopka ma
 * ten sam kształt także bez połączenia.
 */
export function visibleVitals(state: CharState, order: readonly string[] | undefined, form: number | undefined): Reading[] {
  const noForm = typeof state.form === "number" ? state.form === 0 && (form ?? 0) === 0 : form === 0;
  return orderKeys(order)
    .filter((key) => !(key === "form" && noForm))
    .map((key) => (typeof state[key] === "number" ? readVital(key, state[key] as number) : unknownVital(key)));
}
