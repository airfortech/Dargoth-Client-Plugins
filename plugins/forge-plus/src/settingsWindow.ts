import type { PluginApi } from "@arkadia/plugin-types";
import { DEFAULTS, SCHEMA, sanitize, type Field, type Settings } from "./settings";

export interface SettingsStore {
  get(): Settings;
  /** Zapisuje i stosuje ustawienia. */
  set(next: Settings): void;
}

/** Treść okna ustawień: formularz rysowany ze SCHEMA, zmiany od razu na stronie. */
export function createSettingsContent(api: PluginApi, store: SettingsStore) {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Check, Field: FormField, Input, Button, Notice } = api.ui.components;

  /** Pole liczbowe: wpisywany tekst jest zatwierdzany po wyjściu z pola albo Enterem. */
  function NumberField({ field, value, onCommit }: { field: Extract<Field, { type: "number" }>; value: number; onCommit: (n: number) => void }) {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    const commit = () => {
      const n = Number(text.replace(",", "."));
      if (text.trim() !== "" && Number.isFinite(n)) onCommit(n);
      else setText(String(value));
    };
    return h(
      FormField,
      { label: field.unit ? `${field.label} (${field.unit})` : field.label, hint: field.hint },
      h(Input, {
        type: "number",
        value: text,
        min: field.min,
        max: field.max,
        step: field.step,
        onChange: (e: { target: { value: string } }) => setText(e.target.value),
        onBlur: commit,
        onKeyDown: (e: { key: string }) => { if (e.key === "Enter") commit(); },
      }),
    );
  }

  function SettingsForm() {
    const [values, setValues] = useState<Settings>(store.get());
    const change = (key: keyof Settings, value: boolean | number) => {
      const next = sanitize({ ...values, [key]: value });
      setValues(next);
      store.set(next);
    };
    const reset = () => {
      setValues({ ...DEFAULTS });
      store.set({ ...DEFAULTS });
    };

    return h(
      "div",
      { className: "popup-stack", style: { padding: "10px 12px", boxSizing: "border-box" } },
      h(Notice, null, "Zmiany działają od razu i są zapisywane w tej przeglądarce. Dotyczą motywu Kuźnia."),
      ...SCHEMA.map((section) =>
        h(
          "div",
          { key: section.title, className: "popup-section popup-stack" },
          h("div", { className: "popup-muted" }, section.title),
          ...section.fields.map((field) =>
            field.type === "toggle"
              ? h(
                  FormField,
                  { key: field.key, hint: field.hint },
                  h(Check, { label: field.label, checked: values[field.key] as boolean, onChange: (e: { target: { checked: boolean } }) => change(field.key, e.target.checked) }),
                )
              : h(NumberField, { key: field.key, field, value: values[field.key] as number, onCommit: (n: number) => change(field.key, n) }),
          ),
        ),
      ),
      h("div", null, h(Button, { variant: "ghost", onClick: reset }, "Przywróć domyślne")),
    );
  }

  return h(SettingsForm);
}
