import type { PluginApi } from "@arkadia/plugin-types";
import * as ops from "./editorOps";
import { ANCHOR_ARROWS, ANCHOR_NAMES, offBounds, offsetLabels, type Anchor, type Measure, type Rect } from "../../../shared/placement";
import type { TextTone } from "./colors";
import { createFields } from "./fields";
import { refRect } from "./layout";
import { POPUP_SIDES, maxBounds, type Config, type PanelSettings, type SizeUnit } from "./model";
import { exportConfig, importConfig } from "./transfer";
import type { Store } from "./store";

/** Treść okna „Przyciski+”: układ panelu, przyciski, kategorie, eksport i import. */
export interface EditorEnv {
  /** Wymiary strony i okna gry (do schematu). */
  measure(): Measure;
  /** Prostokąt panelu na stronie albo null, gdy go nie ma. */
  panelRect(): Rect | null;
}

export function createEditorContent(api: PluginApi, store: Store, env: EditorEnv) {
  const { createElement: h, useState, useEffect } = api.ui.react;
  const { Check, Input, Button, Notice } = api.ui.components;
  const { Field, Text, ColorField } = createFields(api);
  const apply = (fn: (c: Config) => Config) => store.update(fn);

  const Num = (p: { label: string; value: number; min: number; max: number; onCommit: (n: number) => void }) =>
    h(Text, { label: p.label, value: String(p.value), type: "number", onCommit: (v: string) => {
      const n = Number(v.replace(",", "."));
      if (v.trim() !== "" && Number.isFinite(n)) p.onCommit(Math.min(p.max, Math.max(p.min, n)));
    } });
  const Sel = (p: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) =>
    h(Field, { label: p.label }, h("select", { className: "popup-input popup-input--control", value: p.value, onChange: (e: { target: { value: string } }) => p.onChange(e.target.value) },
      ...p.options.map(([v, l]) => h("option", { key: v, value: v }, l))));
  const small = (label: string, onClick: () => void, variant: "ghost" | "secondary" | "danger" = "ghost") => h(Button, { variant, onClick }, label);

  /** Pole liczbowe z listą jednostek (px / %); zmiana jednostki przelicza wartość, żeby panel nie skakał. */
  function NumUnit(p: { label: string; hint: string; value: number; unit: SizeUnit; bounds: { min: number; max: number }; full: number; onCommit: (n: number, unit: SizeUnit) => void }) {
    const [text, setText] = useState(String(p.value));
    useEffect(() => setText(String(p.value)), [p.value]);
    const commit = () => {
      const n = Number(text.replace(",", "."));
      if (text.trim() !== "" && Number.isFinite(n)) {
        const k = p.unit === "%" ? 10 : 1;
        const v = Math.min(p.bounds.max, Math.max(p.bounds.min, Math.round(n * k) / k));
        if (v !== p.value) p.onCommit(v, p.unit);
        else setText(String(p.value));
      } else setText(String(p.value));
    };
    const changeUnit = (unit: SizeUnit) => {
      if (unit === p.unit) return;
      const next = unit === "px" ? (p.full * p.value) / 100 : (p.value / Math.max(1, p.full)) * 100;
      p.onCommit(unit === "%" ? Math.round(next * 10) / 10 : Math.round(next), unit);
    };
    return h(Field, { label: p.label, hint: p.hint },
      h("div", { className: "pp-num" },
        h(Input, { type: "number", value: text, onChange: (e: { target: { value: string } }) => setText(e.target.value), onBlur: commit, onKeyDown: (e: { key: string }) => { if (e.key === "Enter") commit(); } }),
        h("select", { className: "popup-input popup-input--control", "aria-label": "Jednostka", value: p.unit, onChange: (e: { target: { value: string } }) => changeUnit(e.target.value as SizeUnit) },
          h("option", { value: "px" }, "px"), h("option", { value: "%" }, "%"))));
  }

  /** Schemat strony: okno gry (przerywane) i panel tam, gdzie leży. */
  function Preview({ s }: { s: PanelSettings }) {
    const [m, setM] = useState<Measure>(env.measure());
    const [r, setR] = useState<Rect | null>(env.panelRect());
    useEffect(() => {
      const t = setInterval(() => { setM(env.measure()); setR(env.panelRect()); }, 1000);
      return () => clearInterval(t);
    }, []);
    useEffect(() => { setM(env.measure()); setR(env.panelRect()); }, [s]);
    const pct = (v: number, of: number) => `${((v / Math.max(1, of)) * 100).toFixed(2)}%`;
    const box = (x: Rect) => ({ left: pct(x.left, m.view.width), top: pct(x.top, m.view.height), width: pct(x.width, m.view.width), height: pct(x.height, m.view.height) });
    return h("div", { className: "pp-prev", style: { aspectRatio: `${m.view.width} / ${Math.max(1, m.view.height)}` }, "aria-hidden": true },
      h("span", { className: "pp-prev-lbl" }, "przeglądarka"),
      m.game && h("div", { className: "pp-prev-game", style: box(m.game) }, h("span", null, "okno gry")),
      r ? h("div", { className: "pp-prev-panel", style: box(r) }, h("span", null, "panel")) : h("div", { className: "pp-prev-none" }, "Panel jest pusty: dodaj przyciski"));
  }

  function Layout({ s }: { s: PanelSettings }) {
    const set = (patch: Partial<PanelSettings>) => apply((c) => ({ ...c, settings: { ...c.settings, ...patch } }));
    const refName = s.mode === "game" ? "okna gry" : "przeglądarki";
    const ref = refRect(s, env.measure());
    const labels = offsetLabels(s.anchor);
    const vertical = s.orientation === "vertical";
    return h("div", { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Położenie panelu"),
      h(Field, { label: "Względem czego", hint: s.mode === "game" ? "Panel leży na tekście gry i idzie za oknem gry, gdy zmienisz układ klienta albo wielkość przeglądarki." : "Panel liczony od krawędzi całej strony." },
        h("select", { className: "popup-input popup-input--control", value: s.mode, onChange: (e: { target: { value: string } }) => set({ mode: e.target.value as PanelSettings["mode"] }) },
          h("option", { value: "game" }, "Względem okna gry"), h("option", { value: "browser" }, "Względem przeglądarki"))),
      h(Preview, { s }),
      h("div", { className: "pp-anchor" },
        h("div", { className: "pp-grid", role: "group", "aria-label": "Wyrównanie" },
          ...([7, 8, 9, 4, 5, 6, 1, 2, 3] as Anchor[]).map((a) =>
            h("button", { key: a, type: "button", className: a === s.anchor ? "is-on" : "", "aria-pressed": a === s.anchor, title: `Wyrównaj: ${ANCHOR_NAMES[a]}`, onClick: () => set({ anchor: a }) }, ANCHOR_ARROWS[a]))),
        h("div", { className: "pp-anchor-txt" }, h("b", null, "Wyrównanie"), h("br"),
          `${ANCHOR_NAMES[s.anchor][0].toUpperCase()}${ANCHOR_NAMES[s.anchor].slice(1)} ${refName}. Odsunięcie liczy się od tej krawędzi do środka ${refName}.`)),
      h("div", { className: "pp-row2" },
        h(NumUnit, { label: labels.x, hint: s.offXUnit === "%" ? `W % szerokości ${refName}.` : "W pikselach.", value: s.offX, unit: s.offXUnit, bounds: offBounds(s.offXUnit), full: ref.width, onCommit: (n: number, u: SizeUnit) => set({ offX: n, offXUnit: u }) }),
        h(NumUnit, { label: labels.y, hint: s.offYUnit === "%" ? `W % wysokości ${refName}.` : "W pikselach.", value: s.offY, unit: s.offYUnit, bounds: offBounds(s.offYUnit), full: ref.height, onCommit: (n: number, u: SizeUnit) => set({ offY: n, offYUnit: u }) })),
      h("div", { className: "pp-row2" },
        Sel({ label: "Układ przycisków", value: s.orientation, options: [["horizontal", "Poziomo (rząd, zawija w dół)"], ["vertical", "Pionowo (kolumna, zawija w bok)"]], onChange: (v) => set({ orientation: v as PanelSettings["orientation"] }) }),
        Num({ label: "Odstęp między przyciskami (px)", value: s.gap, min: 0, max: 50, onCommit: (n) => set({ gap: n }) })),
      h("div", { className: "pp-row2" },
        h(NumUnit, { label: vertical ? "Wysokość panelu" : "Szerokość panelu", hint: s.maxUnit === "%" ? `W % ${vertical ? "wysokości" : "szerokości"} ${refName}.` : "W pikselach.", value: s.maxSize, unit: s.maxUnit, bounds: maxBounds(s.maxUnit), full: vertical ? ref.height : ref.width, onCommit: (n: number, u: SizeUnit) => set({ maxSize: n, maxUnit: u }) }),
        h(ColorField, { label: "Domyślny kolor przycisków", value: s.buttonColor, onChange: (v: string) => set({ buttonColor: v }) })),
      h("div", { className: "pp-row2" },
        h(Field, { label: "Okienko kategorii otwiera się", hint: "Zawsze w tym samym miejscu przy panelu; otwarcie kategorii zamyka poprzednią." },
          h("select", { className: "popup-input popup-input--control", value: s.popupSide, onChange: (e: { target: { value: string } }) => set({ popupSide: e.target.value as PanelSettings["popupSide"] }) },
            ...POPUP_SIDES.map((x) => h("option", { key: x.value, value: x.value }, x.label)))),
        h("div", null)),
      h(Check, { label: "Tryb edycji: dodawanie i zmiana przycisków (✎), sekcji i okienek, przesuwanie i rozmiar panelu", checked: store.editMode, onChange: (e: { target: { checked: boolean } }) => store.setEditMode(e.target.checked) }));
  }

  function MainButtons({ c }: { c: Config }) {
    return h("div", { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Przyciski główne"),
      ...c.buttons.map((b) => h("div", { key: b.id, className: "pp-line pp-line--main" },
        h(Text, { label: "Nazwa", value: b.label, width: "140px", onCommit: (v) => apply((x) => ops.patchMainButton(x, b.id, { label: v })) }),
        Sel({ label: "Rodzaj", value: b.kind, options: [["command", "Komenda / alias"], ["category", "Kategoria"]], onChange: (v) => apply((x) => ops.patchMainButton(x, b.id, { kind: v as "command" | "category" })) }),
        b.kind === "command"
          ? h(Text, { label: "Komenda lub alias", value: b.command, width: "200px", mono: true, onCommit: (v) => apply((x) => ops.patchMainButton(x, b.id, { command: v })) })
          : Sel({ label: "Kategoria", value: b.categoryId, options: [["", "(wybierz)"], ...c.categories.map((k) => [k.id, k.title || "(bez nazwy)"] as [string, string])], onChange: (v) => apply((x) => ops.patchMainButton(x, b.id, { categoryId: v })) }),
        h(ColorField, { label: "Kolor", value: b.color, defaultLabel: "Domyślny", onChange: (v: string) => apply((x) => ops.patchMainButton(x, b.id, { color: v })),
          tone: b.textTone, onTone: (t: TextTone) => apply((x) => ops.patchMainButton(x, b.id, { textTone: t })) }),
        h("div", { className: "pp-actions" },
          small("↑", () => apply((x) => ops.moveMainButton(x, b.id, -1))),
          small("↓", () => apply((x) => ops.moveMainButton(x, b.id, 1))),
          small("Usuń", () => apply((x) => ops.removeMainButton(x, b.id)))))),
      h("div", null, small("Dodaj przycisk", () => apply(ops.addMainButton), "secondary")));
  }

  function Categories({ c }: { c: Config }) {
    return h("div", { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Kategorie (okienka)"),
      ...c.categories.map((cat) => h("div", { key: cat.id, className: "popup-section popup-stack" },
        h("div", { className: "pp-line pp-line--head" },
          h(Text, { label: "Tytuł okna", value: cat.title, width: "200px", onCommit: (v) => apply((x) => ops.patchCategory(x, cat.id, { title: v })) }),
          h("div", { className: "pp-actions" },
            small("Dodaj sekcję", () => apply((x) => ops.addSection(x, cat.id))),
            small("Usuń kategorię", () => apply((x) => ops.removeCategory(x, cat.id))))),
        ...cat.sections.map((sec) => h("div", { key: sec.id, className: "popup-stack" },
          h("div", { className: "pp-line pp-line--head" },
            h(Text, { label: "Sekcja", value: sec.title, placeholder: "Nazwa sekcji (opcjonalnie)", onCommit: (v) => apply((x) => ops.patchSection(x, cat.id, sec.id, v)) }),
            h("div", { className: "pp-actions" },
              small("↑", () => apply((x) => ops.moveSection(x, cat.id, sec.id, -1))),
              small("↓", () => apply((x) => ops.moveSection(x, cat.id, sec.id, 1))),
              small("Dodaj przycisk", () => apply((x) => ops.addCatButton(x, cat.id, sec.id))),
              small("Usuń sekcję", () => apply((x) => ops.removeSection(x, cat.id, sec.id))))),
          ...sec.buttons.map((b) => h("div", { key: b.id, className: "pp-line pp-line--main" },
            h(Text, { label: "Nazwa", value: b.label, width: "140px", onCommit: (v) => apply((x) => ops.patchCatButton(x, cat.id, sec.id, b.id, { label: v })) }),
            h(Text, { label: "Komenda lub alias", value: b.command, width: "220px", mono: true, onCommit: (v) => apply((x) => ops.patchCatButton(x, cat.id, sec.id, b.id, { command: v })) }),
            h(ColorField, { label: "Kolor", value: b.color, defaultLabel: "Domyślny", onChange: (v: string) => apply((x) => ops.patchCatButton(x, cat.id, sec.id, b.id, { color: v })),
              tone: b.textTone, onTone: (t: TextTone) => apply((x) => ops.patchCatButton(x, cat.id, sec.id, b.id, { textTone: t })) }),
            h("div", { className: "pp-actions" },
              small("↑", () => apply((x) => ops.moveCatButton(x, cat.id, sec.id, b.id, -1))),
              small("↓", () => apply((x) => ops.moveCatButton(x, cat.id, sec.id, b.id, 1))),
              small("Usuń", () => apply((x) => ops.removeCatButton(x, cat.id, sec.id, b.id)))))))))),
      h("div", null, small("Dodaj kategorię", () => apply(ops.addCategory), "secondary")));
  }

  /** Kopiowanie do schowka; gdy przeglądarka nie daje Clipboard API, zapas przez zaznaczone pole. */
  async function copyText(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* spróbuj zapasu */
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  function Transfer({ c }: { c: Config }) {
    const [withSettings, setWithSettings] = useState(true);
    const [input, setInput] = useState("");
    const [msg, setMsg] = useState<null | { ok: boolean; text: string }>(null);
    // Wczytany i sprawdzony import czekający na potwierdzenie (zastępuje obecne przyciski).
    const [pending, setPending] = useState<null | { config: Config; source: string }>(null);

    const hasData = () => store.get().buttons.length > 0 || store.get().categories.length > 0;
    const apply = (config: Config) => {
      store.update(() => config);
      setPending(null);
      setMsg({ ok: true, text: "Zaimportowano." });
    };
    const load = (text: string, source: string) => {
      const r = importConfig(text, store.get());
      if (!r.ok) {
        setPending(null);
        setMsg({ ok: false, text: r.error });
        return;
      }
      setMsg(null);
      if (hasData()) setPending({ config: r.config, source });
      else apply(r.config);
    };
    const download = () => {
      const url = URL.createObjectURL(new Blob([exportConfig(c, withSettings)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "przyciski-plus.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg({ ok: true, text: "Zapisano plik przyciski-plus.json." });
    };
    const copy = async () => {
      const ok = await copyText(exportConfig(c, withSettings));
      setMsg(ok ? { ok: true, text: "Skopiowano do schowka." } : { ok: false, text: "Nie udało się skopiować do schowka." });
    };
    const pickFile = async (e: { target: { files: FileList | File[] | null; value: string } }) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      load(await f.text(), `plik ${f.name}`);
    };

    return h("div", { className: "popup-section popup-stack" },
      h("div", { className: "popup-muted" }, "Eksport i import"),
      h(Check, { label: "Dołącz układ panelu do eksportu", checked: withSettings, onChange: (e: { target: { checked: boolean } }) => setWithSettings(e.target.checked) }),
      h("div", { className: "pp-actions" },
        small("Eksportuj plik", download, "secondary"),
        h("label", { className: "popup-btn popup-btn--control pp-file-btn" }, "Importuj plik",
          h("input", { type: "file", accept: "application/json,.json", onChange: pickFile })),
        small("Kopiuj do schowka", () => void copy(), "secondary")),
      h("textarea", { className: "popup-input pp-import-text", rows: 5, placeholder: "Albo wklej tu JSON z przyciskami…", value: input, style: { width: "100%", fontFamily: "monospace", boxSizing: "border-box" },
        onChange: (e: { target: { value: string } }) => setInput(e.target.value) }),
      h("div", { className: "pp-actions" }, small("Wczytaj", () => load(input, "wklejony JSON"), "secondary")),
      pending
        ? h("div", { className: "pp-confirm" },
            h("span", null, `Wczytać ${pending.source}? To zastąpi obecne przyciski i kategorie.`),
            h("div", { className: "pp-actions" },
              small("Zastąp", () => apply(pending.config), "danger"),
              small("Anuluj", () => setPending(null))))
        : null,
      msg ? h(Notice, { variant: msg.ok ? "success" : "danger", children: msg.text }) : null);
  }

  function Editor() {
    const [, setTick] = useState(0);
    useEffect(() => store.subscribe(() => setTick((n: number) => n + 1)), []);
    const c = store.get();
    return h("div", { className: "popup-stack", style: { padding: "10px 12px", boxSizing: "border-box" } },
      h(Notice, null, "Zmiany działają od razu i są zapisywane w tej przeglądarce."),
      h(Layout, { s: c.settings }), h(MainButtons, { c }), h(Categories, { c }), h(Transfer, { c }));
  }
  return h(Editor);
}
