/**
 * Chipy stopki w układzie tekstowym („Broń: schowana”) w Forge, w tej samej
 * czcionce, rozmiarach i odstępach co stan postaci (ustawienia wspólne).
 * Dotyczy tylko chipów w wyglądzie „Etykieta: wartość” (`.footer-chips--text`).
 */
import { rowHeight, type FooterLook } from "./vitals";

const T = "body.theme-forged #footer-layout .footer-chips--text";

export function footerTextCss({ nameSize, valueSize, lineHeight, rowGap, columnGap }: FooterLook): string {
  const row = rowHeight({ nameSize, valueSize, lineHeight });
  return `
body.theme-forged #footer-layout .footer-chip-grid { gap: ${rowGap}px ${columnGap}px; }
/*
 * Stała wysokość wiersza, jak u stanu postaci. Element siatki to komórka
 * (.status-slot), nie chip: gdy w komórce jest coś wyższego niż chip, cały
 * wiersz rósł i odstęp pod nim był większy niż pod kolejnymi. Komórka ma więc
 * tę samą wysokość co chip, a wyższa zawartość wystaje bez przesuwania wierszy.
 */
body.theme-forged #footer-layout .footer-chip-grid.footer-chips--text > .status-slot { height: ${row}px; align-items: center; overflow: visible; }
/* Przezroczysta ramka chipa dokładała 2 px do każdego wiersza. */
${T} .chip { border-width: 0; box-sizing: border-box; height: ${row}px; align-items: center; line-height: ${lineHeight}; }
${T} .chip__text { line-height: ${lineHeight}; }
${T} .chip__lab {
  font-family: "JetBrains Mono", monospace;
  font-size: ${nameSize}px;
  font-weight: 700;
  letter-spacing: .04em;
  line-height: ${lineHeight};
  color: var(--parchment, #cdbfa3);
  opacity: .85;
}
${T} .chip__val { font-size: ${valueSize}px; line-height: ${lineHeight}; }
`;
}
