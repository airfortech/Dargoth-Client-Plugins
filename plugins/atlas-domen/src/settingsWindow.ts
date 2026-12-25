import type { PluginApi } from "@arkadia/plugin-types";
import { BUTTON_PLACES, DEFAULTS, NUMBER_FIELDS, START_VIEWS, sanitize, type NumberField, type Settings } from "./settings";
import type { Measure } from "./windowPlacer";
import { CLEAR_GROUPS, parseBackup, type Backup, type BackupSummary, type ClearId } from "./backup";
import { downloadText, pickTextFile } from "../../../shared/fileIo";
import { targetRect } from "./windowPlacer";
import {
  ANCHOR_NAMES,
  offBounds,
  offsetLabels,
    POS_MODES,
  POS_PRESETS,
  sizeBounds,
  type Anchor,
  type SizeUnit,
  type WindowPos,
} from "./windowPos";

type NumSpec = Omit<NumberField, "key">;

export interface SettingsStore {
  get(): Settings;
  /** Zapisuje i stosuje ustawienia. */
  set(next: Settings): void;
  /** Otwiera okno atlasu. */
  openAtlas(): void;
  /** Wymiary strony i okna gry (do podglądu położenia). */
  measure(): Measure;
  /** Kopia wszystkich danych pluginu jako plik JSON. */
  backup(): { name: string; text: string };
  /** Wczytuje kopię (zastępuje dane) i zwraca nowe ustawienia. */
  restore(b: Backup): Settings;
  /** Ile zmian gracza jest w każdej grupie. */
  counts(): Record<ClearId, number>;
  /** Usuwa wybrane zmiany gracza (atlas i GPS od razu bez nich). */
  clear(ids: ClearId[]): void;
  /** Zestaw danych z pluginu (null: plugin go nie ma). */
  pack(): { size: number; plugin?: string; pending: boolean } | null;
  /** Okno zestawu: nowe zmiany albo porównanie z danymi gracza. */
  openPack(mode: "update" | "compare"): void;
}

const ARROWS: Record<Anchor, string> = { 7: "↖", 8: "↑", 9: "↗", 4: "←", 5: "•", 6: "→", 1: "↙", 2: "↓", 3: "↘" };

/** Treść okna ustawień: zmiany działają od razu. */
export function createSettingsContent(api: PluginApi, store: SettingsStore) {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Field: FormField, Select, Input, Button, Notice, Check } = api.ui.components;

  /** Pole liczbowe: wpisany tekst zatwierdza wyjście z pola albo Enter. */
  /**
   * Pole liczbowe: wpisany tekst zatwierdza wyjście z pola albo Enter. Z `live`
   * każda poprawna liczba w granicach działa od razu, w trakcie pisania
   * (spoza granic czeka na wyjście z pola, wtedy jest przycinana).
   */
  function NumberInput({
    field,
    value,
    onCommit,
    live,
    children,
  }: {
    field: NumSpec;
    value: number;
    onCommit: (n: number) => void;
    live?: boolean;
    children?: unknown;
  }) {
    const [text, setText] = useState(String(value));
    useEffect(() => {
      // Nie przepisuj tekstu, gdy oznacza tę samą liczbę (np. „1.” w trakcie pisania).
      setText((t: string) => (Number(t.replace(",", ".")) === value && t.trim() !== "" ? t : String(value)));
    }, [value]);
    const typed = (t: string) => {
      setText(t);
      if (!live) return;
      const n = Number(t.replace(",", "."));
      if (t.trim() !== "" && Number.isFinite(n) && n >= field.min && n <= field.max && n !== value) onCommit(n);
    };
    const commit = () => {
      const n = Number(text.replace(",", "."));
      if (text.trim() !== "" && Number.isFinite(n)) onCommit(n);
      else setText(String(value));
    };
    return h(
      FormField,
      { label: field.label, hint: `${field.hint} Od ${field.min} do ${field.max}.`.trim() },
      h(
        "div",
        { className: "ad-pos-num" },
        h(Input, {
        type: "number",
        value: text,
        min: field.min,
        max: field.max,
        step: field.step,
        onChange: (e: { target: { value: string } }) => typed(e.target.value),
        onBlur: commit,
        onKeyDown: (e: { key: string }) => {
          if (e.key === "Enter") commit();
        },
        }),
        children as never,
      ),
    );
  }

  /** Schemat strony: okno gry (przerywane) i okno atlasu tam, gdzie stanie. */
  function PosPreview({ pos }: { pos: WindowPos }) {
    const [m, setM] = useState<Measure>(store.measure());
    useEffect(() => {
      const t = setInterval(() => setM(store.measure()), 1000);
      return () => clearInterval(t);
    }, []);
    useEffect(() => setM(store.measure()), [pos]);
    const r = targetRect(pos, m);
    const pct = (v: number, of: number) => `${((v / Math.max(1, of)) * 100).toFixed(2)}%`;
    const box = (rect: { left: number; top: number; width: number; height: number }) => ({
      left: pct(rect.left, m.view.width),
      top: pct(rect.top, m.view.height),
      width: pct(rect.width, m.view.width),
      height: pct(rect.height, m.view.height),
    });
    return h(
      "div",
      { className: "ad-pos-prev", style: { aspectRatio: `${m.view.width} / ${Math.max(1, m.view.height)}` }, "aria-hidden": true },
      h("span", { className: "ad-pos-prev-lbl" }, "przeglądarka"),
      m.game && h("div", { className: "ad-pos-game", style: box(m.game) }, h("span", null, "okno gry")),
      r
        ? h("div", { className: "ad-pos-atlas", style: box(r) }, h("span", null, `Atlas ${r.width}×${r.height}`))
        : h("div", { className: "ad-pos-free" }, "Atlas tam, gdzie go przeciągniesz"),
    );
  }

  function PositionSection({ pos, onChange }: { pos: WindowPos; onChange: (p: WindowPos) => void }) {
    const set = (patch: Partial<WindowPos>) => onChange({ ...pos, ...patch });
    const mode = POS_MODES.find((x) => x.value === pos.mode)!;
    const labels = offsetLabels(pos.anchor);
    const refName = pos.mode === "game" ? "okna gry" : "przeglądarki";
    type Key = "w" | "h" | "offX" | "offY";
    const UNIT: Record<Key, "wUnit" | "hUnit" | "offXUnit" | "offYUnit"> = { w: "wUnit", h: "hUnit", offX: "offXUnit", offY: "offYUnit" };
    const horizontal = (k: Key) => k === "w" || k === "offX";
    const spec = (k: Key, label: string): NumSpec => {
      const unit = pos[UNIT[k]];
      const b = k === "w" || k === "h" ? sizeBounds(unit, k) : offBounds(unit);
      return { label, hint: unit === "%" ? `W % ${horizontal(k) ? "szerokości" : "wysokości"} ${refName}.` : "W pikselach.", ...b };
    };
    /** Zmiana jednostki przelicza wartość, żeby okno nie skakało. */
    const unitChange = (k: Key, unit: SizeUnit) => {
      if (pos[UNIT[k]] === unit) return;
      const m = store.measure();
      const ref = pos.mode === "game" && m.game ? m.game : { left: 0, top: 0, ...m.view };
      const full = horizontal(k) ? ref.width : ref.height;
      const cur = pos[k];
      const next = unit === "px" ? (full * cur) / 100 : (cur / Math.max(1, full)) * 100;
      set({ [UNIT[k]]: unit, [k]: next } as Partial<WindowPos>);
    };
    const field = (k: Key, label: string) =>
      h(
        NumberInput,
        { field: spec(k, label), value: pos[k], live: true, onCommit: (n: number) => set({ [k]: n } as Partial<WindowPos>) },
        h(
          Select,
          { value: pos[UNIT[k]], onChange: (e: { target: { value: string } }) => unitChange(k, e.target.value as SizeUnit), "aria-label": "Jednostka" },
          h("option", { value: "px" }, "px"),
          h("option", { value: "%", title: `% ${horizontal(k) ? "szerokości" : "wysokości"} ${refName}` }, "%"),
        ),
      );

    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Położenie okna atlasu"),
      h(
        "div",
        { className: "ad-pos-presets" },
        ...POS_PRESETS.map((p) => h(Button, { key: p.label, variant: "ghost", onClick: () => onChange(p.pos) }, p.label)),
        h(Button, { key: "free", variant: "ghost", onClick: () => set({ mode: "free" }) }, "Swobodnie"),
      ),
      h(
        FormField,
        { label: "Względem czego", hint: mode.hint },
        h(
          Select,
          { value: pos.mode, onChange: (e: { target: { value: string } }) => set({ mode: e.target.value as WindowPos["mode"] }) },
          ...POS_MODES.map((x) => h("option", { key: x.value, value: x.value }, x.label)),
        ),
      ),
      h(PosPreview, { pos }),
      h(
        "div",
        { className: "popup-muted", style: { fontSize: "12px" } },
        "Schemat pokazuje, gdzie stanie okno. Żeby widzieć prawdziwe okno przy zmianach, przypnij atlas (pinezka w jego nagłówku): nieprzypięte okno zamyka się, gdy otwierasz ustawienia.",
      ),
      pos.mode !== "free" &&
        h(
          "div",
          { className: "popup-stack" },
          h(
            "div",
            { className: "ad-pos-anchor" },
            h(
              "div",
              { className: "ad-pos-grid", role: "group", "aria-label": "Wyrównanie" },
              ...([7, 8, 9, 4, 5, 6, 1, 2, 3] as Anchor[]).map((a) =>
                h(
                  "button",
                  {
                    key: a,
                    type: "button",
                    className: a === pos.anchor ? "is-on" : "",
                    "aria-pressed": a === pos.anchor,
                    title: `Wyrównaj: ${ANCHOR_NAMES[a]}`,
                    onClick: () => set({ anchor: a }),
                  },
                  ARROWS[a],
                ),
              ),
            ),
            h(
              "div",
              { className: "ad-pos-anchor-txt" },
              h("b", null, "Wyrównanie"),
              h("br"),
              `${ANCHOR_NAMES[pos.anchor][0].toUpperCase()}${ANCHOR_NAMES[pos.anchor].slice(1)} ${refName}. Odsunięcie liczy się od tej krawędzi do środka ${refName}.`,
            ),
          ),
          h(
            "div",
            { className: "ad-pos-row" },
            field("offX", labels.x),
            field("offY", labels.y),
          ),
          h(
            "div",
            { className: "ad-pos-row" },
            field("w", "Szerokość"),
            field("h", "Wysokość"),
          ),
          h(
            "div",
            { className: "popup-muted", style: { fontSize: "12px" } },
            "Gdy położenie ustawia plugin, okna nie przesuniesz ani nie zmienisz myszą. Okno przypięte do boku klienta zostaje tam, gdzie jest. Okno zawsze mieści się w przeglądarce.",
          ),
        ),
    );
  }

  const plural = (n: number, one: string, few: string, many: string) => {
    const t = n % 100;
    const u = n % 10;
    return n === 1 ? one : u >= 2 && u <= 4 && (t < 12 || t > 14) ? few : many;
  };
  const describe = (s: BackupSummary) =>
    [
      `${s.anchors} ${plural(s.anchors, "punkt kontrolny GPS", "punkty kontrolne GPS", "punktów kontrolnych GPS")}`,
      `${s.areas} ${plural(s.areas, "ustawiony obszar", "ustawione obszary", "ustawionych obszarów")}`,
      `${s.custom} ${plural(s.custom, "własne miejsce", "własne miejsca", "własnych miejsc")}`,
      `${s.positions} ${plural(s.positions, "poprawiony punkt", "poprawione punkty", "poprawionych punktów")}`,
      `${s.labels} ${plural(s.labels, "położenie napisu", "położenia napisów", "położeń napisów")}`,
      s.settings ? "ustawienia" : "",
    ]
      .filter(Boolean)
      .join(", ");

  /** Zapis kopii do pliku i wczytanie jej (z potwierdzeniem, bo zastępuje dane). */
  function BackupSection({ onRestored }: { onRestored: (s: Settings) => void }) {
    const [pending, setPending] = useState<{ backup: Backup; summary: BackupSummary } | null>(null);
    const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

    const save = () => {
      const { name, text } = store.backup();
      const parsed = parseBackup(text);
      downloadText(document, name, text);
      setMsg({ kind: "ok", text: `Zapisano ${name}${parsed.ok ? `: ${describe(parsed.summary)}` : ""}.` });
    };
    const pick = async () => {
      const text = await pickTextFile(document);
      if (text === null) return;
      const r = parseBackup(text);
      if (!r.ok) {
        setPending(null);
        setMsg({ kind: "error", text: r.error });
        return;
      }
      setMsg(null);
      setPending({ backup: r.backup, summary: r.summary });
    };
    const confirm = () => {
      if (!pending) return;
      onRestored(store.restore(pending.backup));
      setMsg({ kind: "ok", text: `Zaimportowano: ${describe(pending.summary)}.` });
      setPending(null);
    };
    const when = (iso: string) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? "" : ` z ${d.toLocaleDateString("pl-PL")} ${d.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}`;
    };

    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Kopia ustawień"),
      h(
        "div",
        { className: "popup-muted", style: { fontSize: "12px" } },
        "Dane atlasu są zapisane tylko w tej przeglądarce. Eksport zapisuje do pliku (z datą i godziną w nazwie) wszystko: przypisania obszarów i punkty kontrolne GPS, punkty i napisy miast, własne miejsca i ustawienia. Zaimportuj plik w innej przeglądarce albo na innym komputerze.",
      ),
      h(
        "div",
        { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
        h(Button, { variant: "ghost", onClick: save }, "Eksportuj do pliku"),
        h(Button, { variant: "ghost", onClick: () => void pick() }, "Importuj z pliku"),
      ),
      pending &&
        h(
          "div",
          { className: "ad-restore" },
          h("div", null, h("b", null, "Plik"), `${when(pending.summary.created)} (Atlas domen ${pending.summary.plugin})`),
          h("div", null, `W pliku: ${describe(pending.summary)}.`),
          h("div", { className: "ad-restore-warn" }, "Import zastąpi dane atlasu w tej przeglądarce. Obecnych nie da się potem przywrócić, więc jeśli chcesz je zachować, najpierw je wyeksportuj."),
          h(
            "div",
            { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
            h(Button, { onClick: confirm }, "Zastąp moje dane"),
            h(Button, { variant: "ghost", onClick: () => setPending(null) }, "Anuluj"),
          ),
        ),
      msg && h(Notice, { variant: msg.kind === "error" ? "danger" : "success", onClose: () => setMsg(null) }, msg.text),
    );
  }

  /** Usuwanie własnych zmian (punktów GPS, obszarów, miejsc), z potwierdzeniem. */
  function ClearSection() {
    const [counts, setCounts] = useState(store.counts());
    const [picked, setPicked] = useState<ClearId[]>([] as ClearId[]);
    const [asking, setAsking] = useState(false);
    const [msg, setMsg] = useState<string | null>(null);
    const toggle = (id: ClearId, on: boolean) => setPicked(on ? [...picked, id] : picked.filter((x: ClearId) => x !== id));
    const chosen = CLEAR_GROUPS.filter((g) => picked.includes(g.id) && counts[g.id] > 0);
    const what = (g: (typeof CLEAR_GROUPS)[number]) => `${g.label[0].toLowerCase()}${g.label.slice(1)} (${counts[g.id]})`;
    const run = () => {
      store.clear(chosen.map((g) => g.id));
      setMsg(`Usunięto: ${chosen.map(what).join(", ")}.`);
      setCounts(store.counts());
      setPicked([]);
      setAsking(false);
    };
    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Moje zmiany w atlasie"),
      h(
        "div",
        { className: "popup-muted", style: { fontSize: "12px" } },
        "Tu usuwasz punkty, obszary i miejsca zapisane w atlasie, także te wczytane z zestawu z pluginu. Zaznacz rodzaje i kliknij „Usuń zaznaczone…”. Liczba obok mówi, ile ich masz. Opcji z tego okna to nie zmienia: do tego służy „Przywróć domyślne opcje” na dole.",
      ),
      ...CLEAR_GROUPS.map((g) =>
        h(Check, {
          key: g.id,
          label: `${g.label}: ${counts[g.id]}`,
          checked: picked.includes(g.id) && counts[g.id] > 0,
          disabled: counts[g.id] === 0,
          onChange: (e: { target: { checked: boolean } }) => toggle(g.id, e.target.checked),
        }),
      ),
      !asking && h("div", null, h(Button, { variant: "ghost", disabled: !chosen.length, onClick: () => (setMsg(null), setAsking(true)) }, "Usuń zaznaczone…")),
      asking &&
        chosen.length > 0 &&
        h(
          "div",
          { className: "ad-restore" },
          h("div", null, `Usunąć: ${chosen.map(what).join(", ")}?`),
          h("div", { className: "ad-restore-warn" }, "Tego nie da się cofnąć. Jeśli chcesz je zachować, najpierw zapisz kopię do pliku (wyżej)."),
          h(
            "div",
            { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
            h(Button, { onClick: run }, "Usuń"),
            h(Button, { variant: "ghost", onClick: () => setAsking(false) }, "Anuluj"),
          ),
        ),
      msg && h(Notice, { variant: "success", onClose: () => setMsg(null) }, msg),
    );
  }

  /** Zestaw danych dostarczany z pluginem. */
  function PackSection() {
    const info = store.pack();
    if (!info) return null;
    return h(
      "div",
      { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Zestaw z pluginu"),
      h(
        "div",
        { className: "popup-muted", style: { fontSize: "12px" } },
        `Plugin ma gotowe obszary i punkty GPS, miasta i miejsca (${info.size} wpisów). Wczytane są Twoje: możesz je zmieniać i usuwać. Przy nowym zestawie plugin pokaże, co się zmieniło, i zapyta o wpisy, które masz po swojemu.`,
      ),
      info.pending && h(Notice, null, "Jest nowy zestaw, którego jeszcze nie przejrzałeś."),
      h(
        "div",
        { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
        info.pending && h(Button, { onClick: () => store.openPack("update") }, "Pokaż zmiany z zestawu"),
        h(Button, { variant: info.pending ? "ghost" : undefined, onClick: () => store.openPack("compare") }, "Porównaj z moimi danymi…"),
      ),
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
    const start = START_VIEWS.find((v) => v.value === values.startView)!;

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
        h("div", { className: "popup-muted" }, "Widok mapy"),
        h(
          FormField,
          { label: "Widok po otwarciu atlasu", hint: start.hint },
          h(
            Select,
            { value: values.startView, onChange: (e: { target: { value: string } }) => change({ startView: e.target.value as Settings["startView"] }) },
            ...START_VIEWS.map((v) => h("option", { key: v.value, value: v.value }, v.label)),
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
        { className: "popup-section popup-stack" },
        h("div", { className: "popup-muted" }, "Moja pozycja (GPS)"),
        h(Check, {
          label: "Pokazuj na atlasie, gdzie jest postać",
          checked: values.gps,
          onChange: (e: { target: { checked: boolean } }) => change({ gps: e.target.checked }),
        }),
        h(
          "div",
          { className: "popup-muted", style: { fontSize: "12px" } },
          "Kropka pokazuje miasto albo miejsce przypisane do obszaru mapy klienta, w którym stoisz. Przypisania zmienisz w atlasie: Edycja → GPS.",
        ),
      ),
      h(PositionSection, { pos: values.window, onChange: (p: WindowPos) => change({ window: p }) }),
      h(PackSection, null),
      h(BackupSection, { onRestored: (next: Settings) => setValues(next) }),
      h(ClearSection, null),
      h(
        "div",
        { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
        h(Button, { onClick: () => store.openAtlas() }, "Otwórz atlas"),
        h(Button, { variant: "ghost", onClick: () => change({ ...DEFAULTS }), title: "Tylko opcje z tego okna; punkty GPS, obszary i miejsca zostają" }, "Przywróć domyślne opcje"),
      ),
    );
  }

  return h(SettingsForm);
}
