import type { PluginApi } from "@arkadia/plugin-types";
import { clampFade, FADE_MAX, FADE_MIN } from "./modalCollapseCss";
import { chipsInClientOrder, sanitizeAlways, type AlwaysChips, type FooterChip } from "./footerChips";
import { DEFAULTS, FOLD_MODES, SCHEMA, sanitize, sanitizeFold, type FoldMode, type Settings, type WindowKey } from "./settings";

/** Przyciski w nagłówkach dużych okien: zwijanie i przezroczystość (z krytem w %). */
export interface ModalTools {
  collapse: boolean;
  fade: boolean;
  opacity: number;
}

export interface SettingsStore {
  get(): Settings;
  /** Zapisuje i stosuje ustawienia. */
  set(next: Settings): void;
  /** Plakietki stopki, które mają być zawsze widoczne. */
  getAlways(): AlwaysChips;
  setAlways(next: AlwaysChips): void;
  /** Przyciski okien schowane pod jednym przyciskiem ⋯. */
  getModalTools(): ModalTools;
  setModalTools(next: ModalTools): void;
  getKeepClose(): boolean;
  setKeepClose(next: boolean): void;
  getFold(): FoldMode;
  setFold(next: FoldMode): void;
}

/** Treść okna ustawień: formularz rysowany ze SCHEMA, zmiany od razu na stronie. */
export function createSettingsContent(api: PluginApi, store: SettingsStore) {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Field: FormField, Select, Button, Notice, Check, Input } = api.ui.components;

  /** Elementy stopki w kolejności z ustawień stopki klienta, każdy z polem „zawsze”. */
  function FooterChipsSection({ always, onChange }: { always: AlwaysChips; onChange: (next: AlwaysChips) => void }) {
    const [chips, setChips] = useState<FooterChip[]>(() => chipsInClientOrder(undefined));
    useEffect(() => {
      let alive = true;
      void api.settings
        .getUiSettings()
        .then((ui) => alive && setChips(chipsInClientOrder((ui as unknown as { footerComponents?: unknown }).footerComponents)))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []);
    const toggle = (id: string, on: boolean) => {
      const next = sanitizeAlways(on ? [...always, id] : always.filter((x) => x !== id));
      onChange(next);
    };
    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Elementy stopki"),
      h(
        "div",
        { className: "popup-muted" },
        "Zaznaczony element jest w stopce zawsze: gdy nie ma danych (np. po końcu walki), pokazuje się przyciemniony z kreską zamiast wartości. Dotyczy tylko elementów włączonych w ustawieniach stopki klienta.",
      ),
      // Dwie kolumny, a w wąskim oknie jedna (auto-fit zwija kolumny, gdy brak miejsca).
      h(
        "div",
        { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: "6px 16px" } },
        ...(chips as FooterChip[]).map((chip) =>
          h(Check, { key: chip.id, label: chip.name, checked: always.includes(chip.id), onChange: (e: { target: { checked: boolean } }) => toggle(chip.id, e.target.checked) }),
        ),
      ),
    );
  }

  function WindowsSection() {
    const [fold, setFold] = useState<FoldMode>(store.getFold());
    const [keepClose, setKeepClose] = useState<boolean>(store.getKeepClose());
    const changeLook = (value: string) => {
      const next = value === "close";
      setKeepClose(next);
      store.setKeepClose(next);
    };
    const change = (value: string) => {
      const next = sanitizeFold(value);
      setFold(next);
      store.setFold(next);
    };
    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Okna"),
      h(
        FormField,
        {
          label: "Zawijaj toolbar",
          hint: "Ustawienia, blokada, pin, osobne okno i zamknij chowają się pod jednym przyciskiem ⋯ w nagłówku okna; klik rozwija pasek pod nagłówkiem. „Tylko w wąskim oknie”: zawija, gdy nagłówek jest za wąski i klient układa go w dwóch rzędach.",
        },
        h(
          Select,
          { value: fold, onChange: (e: { target: { value: string } }) => change(e.target.value) },
          ...FOLD_MODES.map((m) => h("option", { key: m.value, value: m.value }, m.label)),
        ),
      ),
      h(
        FormField,
        { label: "Wygląd zawiniętego toolbara", hint: "Co zostaje w nagłówku, gdy przyciski są zawinięte. Okna bez zamykania mają tylko ⋯." },
        h(
          Select,
          { value: keepClose ? "close" : "more", onChange: (e: { target: { value: string } }) => changeLook(e.target.value) },
          h("option", { value: "more" }, "Tylko ⋯"),
          h("option", { value: "close" }, "⋯ i przycisk zamknięcia"),
        ),
      ),
    );
  }

  /** Pole liczbowe: wpisywany tekst jest zatwierdzany po wyjściu z pola albo Enterem. */
  function PercentField({ value, onCommit }: { value: number; onCommit: (n: number) => void }) {
    const [text, setText] = useState(String(value));
    useEffect(() => setText(String(value)), [value]);
    const commit = () => {
      const n = Number(text.replace(",", "."));
      if (text.trim() !== "" && Number.isFinite(n)) onCommit(n);
      else setText(String(value));
    };
    return h(
      FormField,
      { label: `Krycie okna (%)`, hint: `Od ${FADE_MIN} do ${FADE_MAX}. Im mniej, tym okno bardziej przezroczyste.` },
      h(Input, {
        type: "number",
        value: text,
        min: FADE_MIN,
        max: FADE_MAX,
        step: 5,
        onChange: (e: { target: { value: string } }) => setText(e.target.value),
        onBlur: commit,
        onKeyDown: (e: { key: string }) => { if (e.key === "Enter") commit(); },
      }),
    );
  }

  function ModalsSection() {
    const [tools, setTools] = useState<ModalTools>(store.getModalTools());
    const change = (patch: Partial<ModalTools>) => {
      const next = { ...tools, ...patch, opacity: clampFade(patch.opacity ?? tools.opacity) };
      setTools(next);
      store.setModalTools(next);
    };
    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Duże okna (Ustawienia, Wtyczki, Klawisze, Skrypty, Miejsca)"),
      h(
        FormField,
        { hint: "Dodaje w nagłówku przycisk zwijający okno do samego paska z tytułem w prawym górnym rogu okna głównego. Tło znika, więc widać zmiany w grze; przycisk rozwija okno z powrotem. Zamknięte okno otwiera się rozwinięte." },
        h(Check, { label: "Przycisk zwijania okna", checked: tools.collapse, onChange: (e: { target: { checked: boolean } }) => change({ collapse: e.target.checked }) }),
      ),
      h(
        FormField,
        { hint: "Dodaje w nagłówku przycisk, który robi okno przezroczystym (i usuwa przyciemnienie tła strony), żeby widzieć grę przez nie. Stan pamiętany jest osobno dla każdego okna." },
        h(Check, { label: "Przycisk przezroczystości okna", checked: tools.fade, onChange: (e: { target: { checked: boolean } }) => change({ fade: e.target.checked }) }),
      ),
      h(PercentField, { value: tools.opacity, onCommit: (n: number) => change({ opacity: n }) }),
    );
  }

  function SettingsForm() {
    const [values, setValues] = useState<Settings>(store.get());
    const change = (key: WindowKey, value: string) => {
      const next = sanitize({ ...values, [key]: value });
      setValues(next);
      store.set(next);
    };
    const [always, setAlways] = useState<AlwaysChips>(store.getAlways());
    const changeAlways = (next: AlwaysChips) => {
      setAlways(next);
      store.setAlways(next);
    };
    const reset = () => {
      setValues({ ...DEFAULTS });
      store.set({ ...DEFAULTS });
      changeAlways([]);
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
      h(WindowsSection),
      h(ModalsSection),
      h(FooterChipsSection, { always, onChange: changeAlways }),
      h("div", null, h(Button, { variant: "ghost", onClick: reset }, "Przywróć domyślne")),
    );
  }

  return h(SettingsForm);
}
