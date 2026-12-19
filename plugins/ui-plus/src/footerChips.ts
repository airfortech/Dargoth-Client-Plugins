/**
 * Elementy stopki „zawsze widoczne”.
 *
 * Plakietki stopki (timer walki, stan broni...) same się chowają, gdy nie mają
 * danych: klient zostawia wtedy pusty slot `.status-slot[data-footer-id]`.
 * Plugin wstawia w taki slot zastępczą plakietkę (klasy klienta `chip`,
 * `chip__lab`, `chip__val`), a CSS chowa ją, gdy w slocie pojawi się prawdziwa.
 * Klient nie jest przy tym dotykany poza dołożonym dzieckiem slotu.
 */

export interface FooterChip {
  id: string;
  /** Nazwa w oknie ustawień (jak w ustawieniach stopki klienta). */
  name: string;
  /** Napis na zastępczej plakietce (jak etykieta prawdziwej). */
  label: string;
}

/** Wbudowane plakietki klienta, w kolejności domyślnej. */
export const FOOTER_CHIPS: FooterChip[] = [
  { id: "weapon-state", name: "Stan broni", label: "Broń" },
  { id: "combat-timer", name: "Timer walki (30s)", label: "Walka" },
  { id: "transport-timer", name: "Timer transportu", label: "Tr" },
  { id: "lamp-timer", name: "Timer lampy", label: "Lampa" },
  { id: "pipe-status", name: "Fajka", label: "Fajka" },
  { id: "break-item-warning", name: "Ostrzeżenie o uszkodzeniu", label: "Uwaga" },
  { id: "mail-status", name: "Status poczty", label: "Poczta" },
  { id: "package-status", name: "Status paczki", label: "Paczka" },
  { id: "attack-mode", name: "Tryb ataku", label: "Atk" },
  { id: "release-guard-timer", name: "Timer zasłonięcia", label: "Zasłona" },
  { id: "zask-timer", name: "Timer zaskoczenia", label: "Zask" },
  { id: "order-timer", name: "Timer rozkazu", label: "Rozkaz" },
  { id: "world-destruction-timer", name: "Timer apokalipsy", label: "Apokalipsa" },
  { id: "team-panel", name: "Panel drużyny", label: "Drużyna" },
  { id: "clock-display", name: "Zegar", label: "Zegar" },
  { id: "connection-status", name: "Ping i zegar proxy", label: "Ping" },
  { id: "spell-effects", name: "Czary na postaci", label: "Czary" },
];

const KNOWN = new Set(FOOTER_CHIPS.map((c) => c.id));
const LABELS = new Map(FOOTER_CHIPS.map((c) => [c.id, c.label]));

/** Które plakietki mają być zawsze widoczne: lista identyfikatorów. */
export type AlwaysChips = string[];

/** Z surowej wartości (pamięć, formularz): tylko znane identyfikatory, bez powtórzeń. */
export function sanitizeAlways(raw: unknown): AlwaysChips {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id): id is string => typeof id === "string" && KNOWN.has(id)))];
}

/**
 * Plakietki w kolejności ustawień stopki klienta (`footerComponents`);
 * te, których klient nie wymienił, na końcu w kolejności domyślnej.
 */
export function chipsInClientOrder(components: unknown): FooterChip[] {
  const order = new Map<string, number>();
  if (Array.isArray(components)) {
    for (const c of components) {
      if (c && typeof c === "object" && typeof (c as { id?: unknown }).id === "string" && typeof (c as { order?: unknown }).order === "number") {
        order.set((c as { id: string }).id, (c as { order: number }).order);
      }
    }
  }
  const rank = (id: string, i: number) => order.get(id) ?? 1000 + i;
  return FOOTER_CHIPS.map((c, i) => ({ c, r: rank(c.id, i) })).sort((a, b) => a.r - b.r).map((x) => x.c);
}

export const PLACEHOLDER_CLASS = "ui-plus-ph";
const SLOT = ".status-slot[data-footer-id]";

/**
 * Zastępcza plakietka jest przyciemniona i znika, gdy slot ma prawdziwą.
 * `:not(#ui-plus)` podbija specyficzność o selektor z id, bo klient stylizuje
 * plakietki regułą `#footer-layout .chip` (bez `!important`, zob. AGENTS).
 */
export const FOOTER_CHIPS_CSS = `
body .status-slot > .${PLACEHOLDER_CLASS}:not(#ui-plus) { opacity: 0.45; }
body .status-slot:has(.chip:not(.${PLACEHOLDER_CLASS})) > .${PLACEHOLDER_CLASS}:not(#ui-plus) { display: none; }
`;

interface SlotLike {
  getAttribute(name: string): string | null;
  querySelector(selector: string): { remove(): void } | null;
  appendChild(node: unknown): unknown;
}
interface FooterDocument {
  querySelectorAll(selector: string): ArrayLike<SlotLike>;
  createElement(tag: string): any;
}

function makePlaceholder(doc: FooterDocument, label: string) {
  const chip = doc.createElement("div");
  chip.className = `chip ${PLACEHOLDER_CLASS}`;
  const text = doc.createElement("span");
  text.className = "chip__text";
  const lab = doc.createElement("span");
  lab.className = "chip__lab";
  lab.textContent = label;
  const val = doc.createElement("span");
  val.className = "chip__val";
  val.textContent = "–";
  text.appendChild(lab);
  text.appendChild(val);
  chip.appendChild(text);
  return chip;
}

/**
 * Doprowadza sloty stopki do stanu z ustawień: wybrane dostają zastępczą
 * plakietkę (raz), pozostałe tracą ją. Bezpieczne do wielokrotnego wołania.
 */
export function syncPlaceholders(doc: FooterDocument, always: ReadonlySet<string>): void {
  for (const slot of Array.from(doc.querySelectorAll(SLOT))) {
    const id = slot.getAttribute("data-footer-id") ?? "";
    const existing = slot.querySelector(`:scope > .${PLACEHOLDER_CLASS}`);
    const label = LABELS.get(id);
    if (label !== undefined && always.has(id)) {
      if (!existing) slot.appendChild(makePlaceholder(doc, label));
    } else {
      existing?.remove();
    }
  }
}
