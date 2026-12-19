/**
 * Styl do windowMenu.ts. Przycisk ⋯ jest widoczny tylko w Kuźni; przyciski okna
 * są zwinięte, dopóki przycisk ⋯ nie ma aria-expanded="true". Selektory z `body.` mają
 * pierwszeństwo przed regułami zwężonego nagłówka z headerCss.ts.
 */
const H = "body.theme-forged .managed-panel .managed-panel__header:has(> .kp-more)";
const OPEN = ":has(> .kp-more[aria-expanded=\"true\"])";

export const WINDOW_MENU_CSS = `
.kp-more { display: none; }
${H} { position: relative; }
${H} > .kp-more {
  display: inline-flex;
  flex: 0 0 auto;
  margin-left: 4px;
}
${H}.managed-panel__header--stacked > .kp-more {
  grid-area: buttons;
  justify-self: end;
}
${H} .managed-panel__window-buttons {
  display: none;
}
${H}${OPEN} { z-index: 50; }
${H}${OPEN} .managed-panel__window-buttons {
  display: flex;
  position: absolute;
  top: calc(100% - 2px);
  right: 8px;
  z-index: 40;
  align-items: center;
  gap: 2px;
  padding: 4px 6px;
  background: var(--iron, #1c1a17);
  border: 1px solid var(--bronze-dim, #6b5a3a);
  border-radius: 4px;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.55);
}
`;
