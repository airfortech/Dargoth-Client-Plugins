import type { PluginApi } from "@arkadia/plugin-types";
import { SCHEMA, sanitize, type Field, type Settings } from "./settings";

export interface SettingsStore {
  get(): Settings;
  /** Zapisuje i stosuje ustawienia. */
  set(next: Settings): void;
  /** Przywraca ustawienia domyślne (zapis i zastosowanie). */
  reset(): void;
  /** Kopia ustawień do pliku: zapis i odczyt (komunikat pusty, gdy nie wybrano pliku). */
  exportSettings(): void;
  importSettings(): Promise<{ ok: boolean; message: string }>;
}

/**
 * Liczba wpisana w polu, gdy nadaje się do zastosowania od razu: skończona i w
 * granicach pola. Niedokończony wpis (np. „1” przy minimum 8) czeka na wyjście z pola.
 */
export function liveNumber(text: string, min: number, max: number): number | undefined {
  if (text.trim() === "") return undefined;
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

/** Treść okna ustawień: formularz rysowany ze SCHEMA, zmiany od razu na stronie. */
export function createSettingsContent(api: PluginApi, store: SettingsStore) {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Check, Field: FormField, Input, Button, Notice } = api.ui.components;

  /** Pole liczbowe: poprawna liczba działa od razu przy wpisywaniu; wyjście z pola albo Enter dopinają resztę. */
  function NumberField({ field, value, onCommit }: { field: Extract<Field, { type: "number" }>; value: number; onCommit: (n: number) => void }) {
    const [text, setText] = useState(String(value));
    // Tekst zmienia się z zewnątrz (reset, import), ale nie wtedy, gdy już znaczy tę liczbę („14.” przy 14).
    useEffect(() => setText((t: string) => (Number(t.replace(",", ".")) === value ? t : String(value))), [value]);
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
        onChange: (e: { target: { value: string } }) => {
          setText(e.target.value);
          const live = liveNumber(e.target.value, field.min, field.max);
          if (live !== undefined && live !== value) onCommit(live);
        },
        onBlur: commit,
        onKeyDown: (e: { key: string }) => { if (e.key === "Enter") commit(); },
      }),
    );
  }

  type ImportResult = { ok: boolean; message: string };
  function BackupSection({ result, onResult }: { result: ImportResult | null; onResult: (r: ImportResult) => void }) {
    const doImport = async () => {
      const r = await store.importSettings();
      if (r.message) onResult(r);
    };
    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Kopia ustawień"),
      h(
        "div",
        { className: "popup-muted" },
        "Klient nie przenosi ustawień pluginów w kopii zapasowej ani w synchronizacji, więc zapisz je do pliku (z datą i godziną w nazwie) i wczytaj w drugiej przeglądarce. Import zastępuje obecne ustawienia Forge+.",
      ),
      h(
        "div",
        { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
        h(Button, { variant: "ghost", onClick: () => store.exportSettings() }, "Eksportuj do pliku"),
        h(Button, { variant: "ghost", onClick: () => void doImport() }, "Importuj z pliku"),
      ),
      result ? h(Notice, null, result.message) : null,
    );
  }

  function SettingsForm({ result, onResult, onReset }: { result: ImportResult | null; onResult: (r: ImportResult) => void; onReset: () => void }) {
    const [values, setValues] = useState<Settings>(store.get());
    const change = (key: keyof Settings, value: boolean | number) => {
      const next = sanitize({ ...values, [key]: value });
      setValues(next);
      store.set(next);
    };
    const reset = () => {
      store.reset();
      onReset();
    };

    return h(
      "div",
      { className: "popup-stack", style: { padding: "10px 12px", boxSizing: "border-box" } },
      h(Notice, null, "Zmiany działają od razu i są zapisywane w tej przeglądarce. Dotyczą motywu Forge."),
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
      h(BackupSection, { result, onResult }),
      h("div", null, h(Button, { variant: "ghost", onClick: reset }, "Przywróć domyślne")),
    );
  }

  // Po imporcie i resecie formularz montuje się od nowa, żeby pokazać wczytane wartości.
  function Root() {
    const [generation, setGeneration] = useState(0);
    const [result, setResult] = useState<ImportResult | null>(null);
    const onResult = (r: ImportResult) => {
      setResult(r);
      if (r.ok) setGeneration((g: number) => g + 1);
    };
    return h(SettingsForm, { key: generation, result, onResult, onReset: () => setGeneration((g: number) => g + 1) });
  }

  return h(Root);
}
