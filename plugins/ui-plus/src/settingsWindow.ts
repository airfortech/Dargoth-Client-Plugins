import type { PluginApi } from "@arkadia/plugin-types";
import { DEFAULTS, SCHEMA, sanitize, type Settings, type WindowKey } from "./settings";

export interface SettingsStore {
  get(): Settings;
  /** Zapisuje i stosuje ustawienia. */
  set(next: Settings): void;
}

/** Treść okna ustawień: formularz rysowany ze SCHEMA, zmiany od razu na stronie. */
export function createSettingsContent(api: PluginApi, store: SettingsStore) {
  const { createElement: h, useState } = api.ui.react;
  const { Field: FormField, Select, Button, Notice } = api.ui.components;

  function SettingsForm() {
    const [values, setValues] = useState<Settings>(store.get());
    const change = (key: WindowKey, value: string) => {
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
      h(Notice, null, "Zmiany działają od razu i są zapisywane w tej przeglądarce. Domyślnie plugin niczego nie zmienia."),
      ...SCHEMA.map((section) =>
        h(
          "div",
          { key: section.title, className: "popup-section popup-stack" },
          h("div", { className: "popup-muted" }, section.title),
          h("div", { className: "popup-muted" }, section.description),
          ...section.fields.map((field) =>
            h(
              FormField,
              { key: field.key, label: field.label, hint: field.hint },
              h(
                Select,
                { value: values[field.key], onChange: (e: { target: { value: string } }) => change(field.key, e.target.value) },
                ...field.options.map((o) => h("option", { key: o.value, value: o.value }, o.label)),
              ),
            ),
          ),
        ),
      ),
      h("div", null, h(Button, { variant: "ghost", onClick: reset }, "Przywróć domyślne")),
    );
  }

  return h(SettingsForm);
}
