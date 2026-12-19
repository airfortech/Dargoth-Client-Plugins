/**
 * Chipy stopki w układzie tekstowym („Broń: schowana”) w Kuźni: czcionka
 * i odstępy z ustawień pluginu. Dotyczy tylko chipów w wyglądzie
 * „Etykieta: wartość” (`.footer-chips--text`).
 */
const T = "body.theme-forged #footer-layout .footer-chips--text";

export interface ChipsLook {
  labelSize?: number;
  valueSize?: number;
  lineHeight?: number;
  rowGap?: number;
}

export function footerTextCss({ labelSize = 14.5, valueSize = 13, lineHeight = 1.05, rowGap = 4 }: ChipsLook = {}): string {
  return `
body.theme-forged #footer-layout .footer-chip-grid { gap: ${rowGap}px 12px; }
${T} .chip,
${T} .chip__text { line-height: ${lineHeight}; }
${T} .chip__lab { font-size: ${labelSize}px; line-height: ${lineHeight}; }
${T} .chip__val { font-size: ${valueSize}px; line-height: ${lineHeight}; }
`;
}

/** Zgodność wsteczna z wersją bez ustawień (domyślne wartości). */
export const FOOTER_TEXT_CSS = footerTextCss();
