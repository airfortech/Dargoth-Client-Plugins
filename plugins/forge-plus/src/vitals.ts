/**
 * Stan postaci w stopce Kuźni jako zwarty tekst, jak w pozostałych motywach:
 * "HP 7/7", kolorowa wartość, po N w wierszu.
 *
 * Kuźnia rysuje stan postaci kamieniami (wysokimi kafelkami), ignoruje
 * „statystyki w wierszu” i kolejność pasków z ustawień. Plugin zostawia ten sam
 * komponent i jego klasy poziomu (`lvl-warn`, `lvl-danger`, `highlight`), więc
 * tło miga w tych samych momentach co dotąd, a zmienia tylko wygląd i układ.
 */
export interface FooterSettings {
  footerLayout?: string;
  footerLayoutTweaks?: { arkadia?: { vitalsPerRow?: number } };
  footerCustomLayout?: unknown;
  barOrder?: unknown;
}

/** Układ „Arkadia” ma statystyki po 4 w wierszu, o ile gracz nie zmienił tego suwakiem. */
const ARKADIA_DEFAULT = 4;

const clamp = (n: unknown): number | undefined =>
  typeof n === "number" && Number.isFinite(n) && n >= 1 ? Math.min(11, Math.round(n)) : undefined;

/** Pierwszy blok statystyk w układzie własnym (band -> węzły -> grupy). */
function findVitals(node: unknown): { perRow?: unknown } | undefined {
  if (!node || typeof node !== "object") return undefined;
  const n = node as { type?: string; block?: string; perRow?: unknown; bands?: unknown[]; children?: unknown[] };
  if (n.type === "block") return n.block === "vitals" ? n : undefined;
  for (const child of [...(n.bands ?? []), ...(n.children ?? [])]) {
    const found = findVitals(child);
    if (found) return found;
  }
  return undefined;
}

/** Ile statystyk w wierszu chce gracz; `undefined`, gdy układ ich nie dzieli na wiersze. */
export function vitalsPerRow(ui: FooterSettings | null | undefined): number | undefined {
  if (!ui) return undefined;
  if (ui.footerLayout === "custom") return clamp(findVitals(ui.footerCustomLayout)?.perRow);
  if (ui.footerLayout === "arkadia") return clamp(ui.footerLayoutTweaks?.arkadia?.vitalsPerRow) ?? ARKADIA_DEFAULT;
  return undefined;
}

/**
 * Kamienie nie mają w znacznikach nazwy statystyki, tylko kolor w stylu
 * (`--hue: var(--blood)`), unikalny dla każdej. Po nim je rozpoznajemy.
 * `short` to skrót jak w pozostałych motywach.
 */
const VITALS: Record<string, { hue: string; short: string }> = {
  hp: { hue: "--blood", short: "HP" },
  fatigue: { hue: "--slate", short: "ZM" },
  stuffed: { hue: "--amber", short: "GLO" },
  encumbrance: { hue: "--rust", short: "OBC" },
  soaked: { hue: "--steel", short: "PRA" },
  mana: { hue: "--mana", short: "MANA" },
  improve: { hue: "--gold", short: "POS" },
  form: { hue: "--moss", short: "FOR" },
  intox: { hue: "--wine", short: "UPI" },
  headache: { hue: "--ash", short: "KAC" },
  panic: { hue: "--panic", short: "PAN" },
};

const gem = (id: string) => `${GEMS} .gems > .gem[style*="var(${VITALS[id].hue})"]`;

/** Kolejność pasków z ustawień klienta (`barOrder`), tylko znane identyfikatory. */
export function vitalsOrder(ui: FooterSettings | null | undefined): string[] | undefined {
  const order = ui?.barOrder;
  if (!Array.isArray(order)) return undefined;
  const known = order.filter((id): id is string => typeof id === "string" && id in VITALS);
  return known.length > 0 ? known : undefined;
}

const GEMS = "body.theme-forged #footer-layout";

export interface VitalsLook {
  perRow?: number;
  order?: string[];
  valueSize?: number;
  nameSize?: number;
  lineHeight?: number;
  rowGap?: number;
  columnGap?: number;
}

export function vitalsCss({ perRow, order, valueSize = 14, nameSize = 12.5, lineHeight = 1.1, rowGap = 3, columnGap = 14 }: VitalsLook): string {
  const grid =
    perRow === undefined
      ? ""
      : `
${GEMS} .footer-vitals:has(> .gems) {
  flex: 1 1 auto;
  width: 100%;
  max-width: 100%;
}
${GEMS} .gems {
  display: grid;
  grid-template-columns: repeat(${perRow}, minmax(0, 1fr));
  gap: ${rowGap}px ${columnGap}px;
  width: 100%;
}`;

  const names = Object.keys(VITALS)
    .map((id) => `${gem(id)} .name { font-size: 0; }\n${gem(id)} .name::after { content: "${VITALS[id].short}"; font-size: ${nameSize}px; }`)
    .join("\n");

  const sequence = (order ?? [])
    .map((id, i) => `${gem(id)} { order: ${i}; }`)
    .join("\n");

  return `${grid}
/* Zwarty tekst zamiast kamieni; ta sama logika poziomów, więc to samo miganie tła. */
${GEMS} .gems > .gem {
  width: auto;
  min-width: 0;
  justify-self: start;
  height: auto;
  padding: 0 5px;
  line-height: ${lineHeight};
  gap: 0;
  justify-content: flex-start;
  border-radius: 3px;
  box-shadow: none;
}
${GEMS} .gems > .gem .stone {
  inset: 0;
  border-radius: 3px;
  background: none;
  box-shadow: none;
  filter: none;
}
${GEMS} .gems > .gem .stone::after { display: none; }
${GEMS} .gems > .gem .label {
  flex-direction: row;
  align-items: baseline;
  justify-content: flex-start;
  gap: 6px;
}
${GEMS} .gems > .gem .label .line { order: -1; }
${GEMS} .gems > .gem .niche { display: none; }
${GEMS} .gems > .gem .label .name {
  font-family: "JetBrains Mono", monospace;
  font-weight: 700;
  letter-spacing: .04em;
  color: var(--parchment, #cdbfa3);
  opacity: .85;
}
${GEMS} .gems > .gem .label .v {
  font-size: ${valueSize}px;
  line-height: ${lineHeight};
  color: #a6c46f;
}
${GEMS} .gems > .gem.lvl-warn .label .v { color: #e6ad4e; }
${GEMS} .gems > .gem.lvl-danger .label .v,
${GEMS} .gems > .gem.highlight .label .v { color: #e07a4f; }
/* Tło migające w tych samych momentach co kamienie: ten sam pseudoelement i animacja, spokojniejszy kolor. */
${GEMS} .gems > .gem.lvl-warn .stone::before { background: rgba(196, 152, 72, 0.16); }
${GEMS} .gems > .gem.lvl-danger .stone::before { background: rgba(208, 76, 52, 0.30); }
${GEMS} .gems > .gem.highlight .stone::before { background: rgba(226, 84, 54, 0.42); }
${names}
${sequence}
`;
}
