import type { PluginApi } from "@arkadia/plugin-types";
import { PALETTE, THEME_TOKENS, availableTokens, colorCss, resolveHex, type TextTone } from "./colors";

/** Wspólne pola formularzy (okno ustawień i formularz przycisku w trybie edycji). */
export function createFields(api: PluginApi) {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Input, Button } = api.ui.components;
  // Field wymaga `children` w propsach; dzieci podajemy argumentami h(), więc luźniejszy typ.
  const Field = api.ui.components.Field as unknown as (p: { label?: string; hint?: string; children?: unknown }) => null;

  /** Pole tekstowe/liczbowe zatwierdzane po wyjściu z pola albo Enterem. */
  function Text(p: { label?: string; value: string; onCommit: (v: string) => void; type?: string; width?: string; mono?: boolean; placeholder?: string }) {
    const [text, setText] = useState(p.value);
    useEffect(() => setText(p.value), [p.value]);
    const commit = () => { if (text !== p.value) p.onCommit(text); };
    return h(Field, { label: p.label }, h(Input, {
      type: p.type ?? "text", value: text, mono: p.mono, placeholder: p.placeholder,
      onChange: (e: { target: { value: string } }) => setText(e.target.value),
      onBlur: commit,
      onKeyDown: (e: { key: string }) => { if (e.key === "Enter") commit(); },
    }));
  }
  const readVar = (v: string) => getComputedStyle(document.body).getPropertyValue(v);
  const colorName = (c: string): string => {
    if (!c) return "Z motywu";
    const t = THEME_TOKENS.find((x) => `theme:${x.id}` === c);
    if (t) return t.label;
    return PALETTE.find((x) => x.hex === c)?.label ?? c;
  };

  /** Wybór koloru: kolory z motywu (te, które motyw ma), stała paleta, własny kolor i „z motywu”. */
  const TONES: [TextTone, string, string][] = [
    ["", "Auto", "Kolor tekstu dobierany do koloru przycisku"],
    ["light", "Jasny", "Zawsze jasny tekst"],
    ["dark", "Ciemny", "Zawsze ciemny tekst (przyciemniony kolor przycisku)"],
  ];

  /** Wybór koloru: kolory motywu, paleta, własny, „z motywu”; opcjonalnie kolor tekstu (Auto/Jasny/Ciemny). */
  function ColorField(p: { label?: string; value: string; onChange: (v: string) => void; defaultLabel?: string; tone?: TextTone; onTone?: (t: TextTone) => void }) {
    const { useRef } = api.ui.react;
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
      if (!open) return;
      const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
      document.addEventListener("mousedown", down);
      return () => document.removeEventListener("mousedown", down);
    }, [open]);
    const pick = (v: string) => { p.onChange(v); setOpen(false); };
    const swatch = (value: string, title: string) =>
      h("button", { key: value || "default", type: "button", className: `pp-sw${value === p.value ? " is-on" : ""}`, title, "aria-label": title,
        style: { background: colorCss(value) ?? undefined }, onClick: () => pick(value) });
    const tokens = availableTokens(readVar);
    const hex = resolveHex(p.value, readVar) ?? "#808080";
    return h(Field, { label: p.label },
      h("div", { className: "pp-color", ref: box },
        h("button", { type: "button", className: "popup-input popup-input--control pp-color-btn", "aria-expanded": open, onClick: () => setOpen(!open) },
          h("span", { className: `pp-sw pp-sw--sm${p.value ? "" : " pp-sw--default"}`, style: { background: colorCss(p.value) ?? undefined } }),
          h("span", { className: "pp-color-name" }, (p.value ? colorName(p.value) : (p.defaultLabel ?? "Z motywu")) + (p.tone === "light" ? " · jasny tekst" : p.tone === "dark" ? " · ciemny tekst" : ""))),
        open && h("div", { className: "pp-palette", role: "dialog", "aria-label": "Wybór koloru" },
          tokens.length > 0 && h("div", { className: "pp-palette-lbl" }, "Kolory motywu"),
          tokens.length > 0 && h("div", { className: "pp-palette-row" }, ...tokens.map((t) => swatch(`theme:${t.id}`, t.label))),
          h("div", { className: "pp-palette-lbl" }, "Paleta"),
          h("div", { className: "pp-palette-row" }, ...PALETTE.map((c) => swatch(c.hex, c.label))),
          p.onTone && h("div", { className: "pp-palette-lbl" }, "Tekst"),
          p.onTone && h("div", { className: "pp-tone", role: "group", "aria-label": "Kolor tekstu" },
            ...TONES.map(([v, l, t]) => h("button", { key: l, type: "button", title: t, "aria-pressed": (p.tone ?? "") === v, className: (p.tone ?? "") === v ? "is-on" : "",
              onClick: () => p.onTone!(v) }, l))),
          h("div", { className: "pp-palette-foot" },
            h("label", { className: "pp-palette-custom" }, "Własny:",
              h("input", { type: "color", value: hex, onChange: (e: { target: { value: string } }) => p.onChange(e.target.value.toLowerCase()) })),
            h(Button, { variant: "ghost", onClick: () => pick("") }, p.defaultLabel ?? "Z motywu")))));
  }

  return { Field, Text, ColorField };
}
