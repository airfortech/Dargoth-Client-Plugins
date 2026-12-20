import type { PluginApi } from "@arkadia/plugin-types";
import { BUTTON_PLACES, DEFAULTS, NUMBER_FIELDS, sanitize, type NumberField, type Settings } from "./settings";

export interface SettingsStore {
  get(): Settings;
  /** Zapisuje i stosuje ustawienia. */
  set(next: Settings): void;
  /** Otwiera okno atlasu. */
  openAtlas(): void;
}

/** Treść okna ustawień: zmiany działają od razu. */
export function createSettingsContent(api: PluginApi, store: SettingsStore) {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Field: FormField, Select, Input, Button, Notice } = api.ui.components;

  /** Pole liczbowe: wpisany tekst zatwierdza wyjście z pola albo Enter. */
  function NumberInput({ field, value, onCommit }: { field: NumberField; value: number; onCommit: (n: number) => void }) {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    const commit = () => {
      const n = Number(text.replace(",", "."));
      if (text.trim() !== "" && Number.isFinite(n)) onCommit(n);
      else setText(String(value));
    };
    return h(
      FormField,
      { label: field.label, hint: `${field.hint} Od ${field.min} do ${field.max}.` },
      h(Input, {
        type: "number",
        value: text,
        min: field.min,
        max: field.max,
        step: field.step,
        onChange: (e: { target: { value: string } }) => setText(e.target.value),
        onBlur: commit,
        onKeyDown: (e: { key: string }) => {
          if (e.key === "Enter") commit();
        },
      }),
    );
  }

  function SettingsForm() {
    const [values, setValues] = useState<Settings>(store.get());
    const change = (patch: Partial<Settings>) => {
      const next = sanitize({ ...values, ...patch });
      setValues(next);
      store.set(next);
    };
    const place = BUTTON_PLACES.find((p) => p.value === values.button)!;

    return h(
      "div",
      { className: "popup-stack", style: { padding: "10px 12px", boxSizing: "border-box" } },
      h(Notice, null, "Zmiany działają od razu i są zapisywane w tej przeglądarce."),
      h(
        "div",
        { className: "popup-section popup-stack" },
        h("div", { className: "popup-muted" }, "Przycisk Atlas"),
        h(
          FormField,
          { label: "Gdzie jest przycisk", hint: place.hint },
          h(
            Select,
            { value: values.button, onChange: (e: { target: { value: string } }) => change({ button: e.target.value as Settings["button"] }) },
            ...BUTTON_PLACES.map((p) => h("option", { key: p.value, value: p.value }, p.label)),
          ),
        ),
      ),
      h(
        "div",
        { className: "popup-section popup-stack" },
        h("div", { className: "popup-muted" }, "Kropki i nazwy miast"),
        ...NUMBER_FIELDS.map((f) =>
          h(NumberInput, { key: f.key, field: f, value: values[f.key], onCommit: (n: number) => change({ [f.key]: n }) }),
        ),
      ),
      h(
        "div",
        { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
        h(Button, { onClick: () => store.openAtlas() }, "Otwórz atlas"),
        h(Button, { variant: "ghost", onClick: () => change({ ...DEFAULTS }) }, "Przywróć domyślne"),
      ),
    );
  }

  return h(SettingsForm);
}
