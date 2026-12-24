/**
 * Stan postaci w stopce Forge jako zwarty tekst: "HP 7/7", kolorowa wartość,
 * po N w wierszu, tło miga przy złym stanie. Rysuje to własny element pluginu
 * (ownVitals.ts), niezależnie od trybu stopki w kliencie; tu ustawienia
 * (liczba w wierszu, kolejność) i CSS.
 */
import { CONTAINER_CLASS } from "./ownVitals";
import { isVitalKey } from "./vitalsModel";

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

/** Kolejność pasków z ustawień klienta (`barOrder`), tylko znane identyfikatory. */
export function vitalsOrder(ui: FooterSettings | null | undefined): string[] | undefined {
  const order = ui?.barOrder;
  if (!Array.isArray(order)) return undefined;
  const known = order.filter(isVitalKey);
  return known.length > 0 ? known : undefined;
}

const FOOTER = "body.theme-forged #footer-layout";
const BOX = `${FOOTER} .${CONTAINER_CLASS}`;

/** Rozmiary i odstępy wspólne dla stanu postaci i chipów w stopce. */
export interface FooterLook {
  nameSize: number;
  valueSize: number;
  lineHeight: number;
  rowGap: number;
  columnGap: number;
}

/**
 * Wysokość jednego wiersza stopki w pełnych pikseli (stan i chipy ją dzielą).
 * Bez stałej wysokości wiersz chipów jest tak wysoki jak jego najwyższy chip,
 * a wiersz samych pustych wartości („–”) niższy, więc odstępy się rozjeżdżały.
 */
export function rowHeight({ nameSize, valueSize, lineHeight }: Pick<FooterLook, "nameSize" | "valueSize" | "lineHeight">): number {
  return Math.ceil(Math.max(nameSize, valueSize) * lineHeight);
}

export function vitalsCss({ perRow, nameSize, valueSize, lineHeight, rowGap, columnGap }: FooterLook & { perRow?: number }): string {
  const layout =
    perRow === undefined
      ? `display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${rowGap}px ${columnGap}px;`
      : `display: grid;
  grid-template-columns: repeat(${perRow}, minmax(0, 1fr));
  gap: ${rowGap}px ${columnGap}px;
  width: 100%;`;

  return `/* Blok statystyk klienta (każdy tryb stopki) ustępuje miejsca własnemu; bez niego zostaje. */
${BOX} + :is(.footer-vitals, #char-state-vitals) { display: none; }
/* Stan i chipy wyśrodkowane w pionie w pasmie stopki. Przy tej samej liczbie wierszy mają tę samą wysokość, więc i te same pozycje wierszy. */
${FOOTER} .footer-cell:has(> .${CONTAINER_CLASS}), ${FOOTER} .footer-cell:has(> .footer-chip-grid) { align-self: center; }
${BOX} {
  ${layout}
  flex: 1 1 auto;
  min-width: 0;
}
${BOX} .fp-vital {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  justify-self: start;
  min-width: 0;
  box-sizing: border-box;
  height: ${rowHeight({ nameSize, valueSize, lineHeight })}px;
  padding: 0 5px;
  line-height: ${lineHeight};
  border-radius: 3px;
  white-space: nowrap;
  font-family: "JetBrains Mono", monospace;
  --fp-value: #a6c46f;
  --fp-tint: transparent;
}
${BOX} .fp-vital > * { position: relative; }
${BOX} .fp-vital__name {
  font-size: ${nameSize}px;
  font-weight: 700;
  letter-spacing: .04em;
  color: var(--parchment, #cdbfa3);
  opacity: .85;
}
${BOX} .fp-vital__value {
  font-size: ${valueSize}px;
  line-height: ${lineHeight};
  color: var(--fp-value);
}
/* Tło: poziom ostrzeżenia świeci stale, niebezpieczny i skrajny oddychają (jak kamienie Forge). */
${BOX} .fp-vital::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 3px;
  background: var(--fp-tint);
  pointer-events: none;
}
${BOX} .fp-vital--warning { --fp-value: #e6ad4e; --fp-tint: rgba(196, 152, 72, 0.16); }
${BOX} .fp-vital--danger { --fp-value: #e07a4f; --fp-tint: rgba(208, 76, 52, 0.30); }
${BOX} .fp-vital--alert { --fp-value: #e07a4f; --fp-tint: rgba(226, 84, 54, 0.42); }
${BOX} .fp-vital--unknown { --fp-value: var(--parchment-dim, #8f836c); --fp-tint: transparent; opacity: .7; }
${BOX} .fp-vital--danger::before { animation: fpBreath 1.8s ease-in-out infinite; }
${BOX} .fp-vital--alert::before { animation: fpBreath 1.15s ease-in-out infinite; }
@keyframes fpBreath { 50% { opacity: .45; } }
@media (prefers-reduced-motion: reduce) { ${BOX} .fp-vital--danger::before, ${BOX} .fp-vital--alert::before { animation: none; } }
`;
}
