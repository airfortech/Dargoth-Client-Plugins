import type { PluginApi } from "@arkadia/plugin-types";
import * as ops from "./editorOps";
import { ANCHOR_ARROWS, ANCHOR_NAMES, anchorRow, offBounds, offsetLabels, type Anchor, type Measure, type Rect } from "../../../shared/placement";
import type { TextTone } from "./colors";
import { createFields } from "./fields";
import { refRect } from "./layout";
import { POPUP_SIDES, maxBounds, type Config, type PanelSettings, type SizeUnit } from "./model";
import { exportConfig, importAllLayouts, importConfig, isAllLayoutsFile, type NamedLayout } from "./transfer";
import { buildExport, isBackupFile, parseImport } from "./backup";
import { exportFileName, fileStamp } from "../../../shared/settingsBackup";
import { downloadText } from "../../../shared/fileIo";
import { LAYOUTS_KEY as LAYOUTS_KEY_NAME, type Store } from "./store";

/** Treść okna „Przyciski+”: układ panelu, przyciski, kategorie, eksport i import. */
export interface EditorEnv {
  /** Wymiary strony i okna gry (do schematu). */
  measure(): Measure;
  /** Prostokąt panelu na stronie albo null, gdy go nie ma. */
  panelRect(): Rect | null;
  /** Wersja pluginu (do nagłówka kopii ustawień). */
  version: string;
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
        vertical
          ? h(Field, { label: "Okienko kategorii otwiera się", hint: "Zawsze w tym samym miejscu przy panelu; otwarcie kategorii zamyka poprzednią." },
              h("select", { className: "popup-input popup-input--control", value: s.popupSide, onChange: (e: { target: { value: string } }) => set({ popupSide: e.target.value as PanelSettings["popupSide"] }) },
                ...POPUP_SIDES.map((x) => h("option", { key: x.value, value: x.value }, x.label))))
          : h("div", { className: "pp-layout-note pp-popside-note" },
              anchorRow(s.anchor) === 2
                ? "Okienko kategorii otwiera się nad panelem (panel jest wyrównany do dołu)."
                : "Okienko kategorii otwiera się pod panelem (nad nim, gdy panel jest wyrównany do dołu)."),
        h("div", null)),
      h("div", { className: "pp-edit-row" },
        h("button", { type: "button", className: "popup-btn popup-btn--control pp-edit-toggle", "aria-pressed": store.editMode, onClick: () => store.setEditMode(!store.editMode) },
          h("span", { className: "pp-edit-dot", "aria-hidden": "true" }), `Tryb edycji: ${store.editMode ? "włączony" : "wyłączony"}`),
        h("span", { className: "pp-layout-note" }, "Dodawanie i zmiana przycisków (✎), sekcji i okienek, przesuwanie i rozmiar panelu.")));
  }

  /** Pokazywanie i chowanie przycisków: ustawienie wspólne dla wszystkich układów. */
  function ShowHide() {
    return h("div", { className: "popup-section popup-stack pp-showhide" },
      h("div", { className: "popup-muted" }, "Pokaż/ukryj przyciski"),
      h(Check, { label: "Przełącznik pokaż/ukryj przy przyciskach", checked: store.showToggle, onChange: (e: { target: { checked: boolean } }) => store.setShowToggle(e.target.checked) }),
      h("div", { className: "pp-layout-note" }, "Mały przycisk przy panelu chowa i pokazuje przyciski. Wspólne dla wszystkich układów; wyłączenie pokazuje schowane przyciski."));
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

  /** „1 układ”, „2 układy”, „5 układów”. */
  const layoutsCount = (n: number) => {
    const d = n % 10;
    const dd = n % 100;
    return `${n} ${n === 1 ? "układ" : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? "układy" : "układów"}`;
  };

  /** Nazwa pliku z nazwy układu: bez polskich znaków i spacji. */
  const fileSlug = (name: string) =>
    name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "uklad";

  function Transfer({ c }: { c: Config }) {
    const [withSettings, setWithSettings] = useState(true);
    const [input, setInput] = useState("");
    const [msg, setMsg] = useState<null | { ok: boolean; text: string }>(null);
    // Wczytany i sprawdzony import czekający na wybór: do bieżącego układu albo jako nowy.
    const [pending, setPending] = useState<null | { config: Config; source: string; name: string }>(null);
    // Wczytany plik ze wszystkimi układami czekający na potwierdzenie (dopisuje je jako nowe).
    const [pendingAll, setPendingAll] = useState<null | { layouts: NamedLayout[]; source: string }>(null);

    const current = () => store.layouts().find((l) => l.id === store.activeId)!;
    const layoutName = current().name;
    const hasData = () => store.get().buttons.length > 0 || store.get().categories.length > 0;
    const replace = (config: Config) => {
      store.update(() => config);
      setPending(null);
      setMsg({ ok: true, text: "Zaimportowano." });
    };
    const asNew = (config: Config, name: string) => {
      store.addLayout(name, config);
      setPending(null);
      setMsg({ ok: true, text: `Zaimportowano jako układ „${current().name}”.` });
    };
    /** `fallbackName`: nazwa nowego układu, gdy plik jej nie ma (nazwa pliku albo „Zaimportowany”). */
    const load = (text: string, source: string, fallbackName: string) => {
      if (isAllLayoutsFile(text)) return loadAll(text, source.startsWith("plik ") ? `pliku ${source.slice(5)}` : "wklejonego tekstu");
      setPendingAll(null);
      const r = importConfig(text, store.get());
      if (!r.ok) {
        setPending(null);
        setMsg({ ok: false, text: r.error });
        return;
      }
      setMsg(null);
      const name = r.name || fallbackName;
      // Pusty własny układ: od razu do niego. Wbudowany albo z przyciskami: wybór.
      if (!current().builtin && !hasData()) replace(r.config);
      else setPending({ config: r.config, source, name });
    };
    /** Plik ze wszystkimi układami: po sprawdzeniu pyta o dopisanie (istniejące zostają). */
    const loadAll = (text: string, source: string) => {
      setPending(null);
      const r = importAllLayouts(text, store.get());
      if (!r.ok) {
        setPendingAll(null);
        setMsg({ ok: false, text: r.error });
        return;
      }
      setMsg(null);
      setPendingAll({ layouts: r.layouts, source });
    };
    const addAll = (layouts: NamedLayout[]) => {
      store.addLayouts(layouts);
      setPendingAll(null);
      setMsg({ ok: true, text: `Dodano ${layoutsCount(layouts.length)}.` });
    };
    const saveFile = (file: string, text: string) => {
      downloadText(document, file, text);
      setMsg({ ok: true, text: `Zapisano plik ${file}.` });
    };
    // Jeden układ do przekazania komuś: nazwa układu i czas, jak w kopii ustawień.
    const download = () => saveFile(`przyciski-plus-uklad-${fileSlug(layoutName)}-${fileStamp(new Date())}.json`, exportConfig(c, withSettings, layoutName));
    const copy = async () => {
      const ok = await copyText(exportConfig(c, withSettings, layoutName));
      setMsg(ok ? { ok: true, text: "Skopiowano do schowka." } : { ok: false, text: "Nie udało się skopiować do schowka." });
    };
    const pickFile = async (e: { target: { files: FileList | File[] | null; value: string } }) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      const text = await f.text();
      if (isBackupFile(text)) setMsg({ ok: false, text: "To kopia ustawień: wczytaj ją przyciskiem „Importuj z pliku” w sekcji „Kopia ustawień”." });
      else if (isAllLayoutsFile(text)) loadAll(text, `pliku ${f.name}`);
      else load(text, `plik ${f.name}`, f.name.replace(/\.json$/i, ""));
    };
    const builtin = current().builtin;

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
      h("div", { className: "pp-actions" }, small("Wczytaj", () => load(input, "wklejony JSON", "Zaimportowany"), "secondary")),
      pending
        ? h("div", { className: "pp-confirm" },
            h("span", null, builtin
              ? `Wczytać ${pending.source} jako nowy układ? Układ wbudowany zostaje bez zmian.`
              : `Wczytać ${pending.source} do układu „${layoutName}” (zastąpi jego przyciski) czy jako nowy układ?`),
            h("div", { className: "pp-actions" },
              builtin ? null : small("Zastąp", () => replace(pending.config), "danger"),
              small("Jako nowy układ", () => asNew(pending.config, pending.name), "secondary"),
              small("Anuluj", () => setPending(null))))
        : null,
      pendingAll
        ? h("div", { className: "pp-confirm" },
            h("span", null, `Dodać ${layoutsCount(pendingAll.layouts.length)} z ${pendingAll.source} jako nowe własne układy? Istniejące zostają bez zmian.`),
            h("div", { className: "pp-actions" },
              small("Dodaj", () => addAll(pendingAll.layouts), "secondary"),
              small("Anuluj", () => setPendingAll(null))))
        : null,
      msg ? h(Notice, { variant: msg.ok ? "success" : "danger", children: msg.text }) : null);
  }

  /**
   * „Kopia ustawień”: wszystko z pamięci pluginu w jednym pliku, we wspólnym formacie pluginów.
   * Import zastępuje własne układy i ustawienia (po potwierdzeniu). Dawny plik „wszystkie układy”
   * dopisuje układy jako nowe, jak wcześniej.
   */
  function Backup() {
    const [msg, setMsg] = useState<null | { ok: boolean; text: string }>(null);
    const [pending, setPending] = useState<null | { data: Record<string, unknown>; file: string; count: number }>(null);
    const [pendingAll, setPendingAll] = useState<null | { layouts: NamedLayout[]; file: string }>(null);
    const exportFile = () => {
      const name = exportFileName("przyciski-plus", new Date());
      downloadText(document, name, buildExport("przyciski-plus", env.version, store.exportData(), new Date()));
      setMsg({ ok: true, text: `Zapisano plik ${name}.` });
    };
    const pick = async (e: { target: { files: FileList | File[] | null; value: string } }) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      const text = await f.text();
      setPending(null);
      setPendingAll(null);
      if (isAllLayoutsFile(text)) {
        const r = importAllLayouts(text, store.get());
        if (!r.ok) return setMsg({ ok: false, text: r.error });
        setMsg(null);
        return setPendingAll({ layouts: r.layouts, file: f.name });
      }
      if (!isBackupFile(text) && !isAllLayoutsFile(text)) {
        try {
          const raw = JSON.parse(text) as { buttons?: unknown } | null;
          if (raw && typeof raw === "object" && Array.isArray(raw.buttons))
            return setMsg({ ok: false, text: "To plik z przyciskami jednego układu: wczytaj go przyciskiem „Importuj plik” w sekcji „Eksport i import”." });
        } catch {
          /* komunikat z parseImport */
        }
      }
      const r = parseImport(text, "przyciski-plus");
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setMsg(null);
      const l = r.data[LAYOUTS_KEY_NAME] as { layouts?: unknown[] } | undefined;
      setPending({ data: r.data, file: f.name, count: l?.layouts?.length ?? 0 });
    };
    const apply = () => {
      if (!pending) return;
      store.replaceAll(pending.data);
      setPending(null);
      setMsg({ ok: true, text: `Wczytano ustawienia z pliku ${pending.file}.` });
    };
    const addAll = () => {
      if (!pendingAll) return;
      store.addLayouts(pendingAll.layouts);
      setPendingAll(null);
      setMsg({ ok: true, text: `Dodano ${layoutsCount(pendingAll.layouts.length)}.` });
    };
    return h("div", { className: "popup-section popup-stack pp-backup" },
      h("div", { className: "popup-muted" }, "Kopia ustawień"),
      h("div", { className: "popup-hint" }, "Wszystkie Twoje układy i ustawienia w jednym pliku: na inny komputer albo na zapas."),
      h("div", { className: "pp-actions" },
        small("Eksportuj do pliku", exportFile, "secondary"),
        h("label", { className: "popup-btn popup-btn--control pp-file-btn pp-file-btn--backup" }, "Importuj z pliku",
          h("input", { type: "file", accept: "application/json,.json", onChange: pick }))),
      pending
        ? h("div", { className: "pp-confirm" },
            h("span", null, `Zastąpić wszystkie Twoje układy i ustawienia zawartością pliku ${pending.file} (${layoutsCount(pending.count)})? Obecnych własnych układów nie będzie.`),
            h("div", { className: "pp-actions" },
              small("Zastąp", apply, "danger"),
              small("Anuluj", () => setPending(null))))
        : null,
      pendingAll
        ? h("div", { className: "pp-confirm" },
            h("span", null, `Dodać ${layoutsCount(pendingAll.layouts.length)} z pliku ${pendingAll.file} jako nowe własne układy? Istniejące zostają bez zmian.`),
            h("div", { className: "pp-actions" },
              small("Dodaj", addAll, "secondary"),
              small("Anuluj", () => setPendingAll(null))))
        : null,
      msg ? h(Notice, { variant: msg.ok ? "success" : "danger", children: msg.text }) : null);
  }

  /** Wybór układu na górze okna: wbudowane (tylko do odczytu) i własne. */
  function LayoutPicker() {
    const layouts = store.layouts();
    const cur = layouts.find((l) => l.id === store.activeId)!;
    const [name, setName] = useState(cur.name);
    const [confirm, setConfirm] = useState(false);
    useEffect(() => {
      setName(cur.name);
      setConfirm(false);
    }, [cur.id, cur.name]);
    const commitName = () => {
      if (name.trim() && name.trim() !== cur.name) store.rename(cur.id, name);
      else setName(cur.name);
    };
    const group = (label: string, list: typeof layouts) =>
      list.length ? h("optgroup", { key: label, label }, ...list.map((l) => h("option", { key: l.id, value: l.id }, l.name))) : null;
    return h("div", { className: "popup-section popup-stack pp-layout" },
      h("div", { className: "popup-muted" }, "Układ"),
      h("div", { className: "pp-layout-row" },
        h("select", { className: "popup-input popup-input--control pp-layout-select", "aria-label": "Układ", value: cur.id, onChange: (e: { target: { value: string } }) => store.select(e.target.value) },
          group("Wbudowane", layouts.filter((l) => l.builtin)), group("Własne", layouts.filter((l) => !l.builtin))),
        h("div", { className: "pp-actions" },
          small("Duplikuj", () => store.duplicate(), "secondary"),
          small("Nowy pusty", () => store.createEmpty()))),
      cur.builtin
        ? h("div", { className: "pp-layout-note" }, "Układ wbudowany jest tylko do odczytu. Pierwsza zmiana (tu albo w trybie edycji) tworzy jego kopię i dalej zmieniasz kopię.")
        : h("div", { className: "pp-layout-row" },
            h(Field, { label: "Nazwa układu" },
              h("input", { className: "popup-input popup-input--control pp-layout-name", value: name,
                onChange: (e: { target: { value: string } }) => setName(e.target.value), onBlur: commitName,
                onKeyDown: (e: { key: string; target: { blur(): void } }) => { if (e.key === "Enter") e.target.blur(); } })),
            confirm
              ? h("div", { className: "pp-confirm" },
                  h("span", null, `Usunąć układ „${cur.name}”?`),
                  h("div", { className: "pp-actions" }, small("Usuń", () => store.remove(cur.id), "danger"), small("Anuluj", () => setConfirm(false))))
              : h("div", { className: "pp-actions" }, small("Usuń układ", () => setConfirm(true), "danger"))));
  }

  function Editor() {
    const [, setTick] = useState(0);
    useEffect(() => store.subscribe(() => setTick((n: number) => n + 1)), []);
    const c = store.get();
    return h("div", { className: "popup-stack", style: { padding: "10px 12px", boxSizing: "border-box" } },
      h(LayoutPicker, { key: "uklad" }),
      h(Notice, null, "Zmiany działają od razu i są zapisywane w tej przeglądarce."),
      h(Layout, { s: c.settings }),
      h(ShowHide, null), h(MainButtons, { c }), h(Categories, { c }), h(Transfer, { c }), h(Backup, null));
  }
  return h(Editor);
}
