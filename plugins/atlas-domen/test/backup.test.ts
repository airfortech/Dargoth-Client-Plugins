import { describe, expect, it } from "vitest";
import { buildBackup, clearCounts, clearGroups, LEGACY_FORMAT, parseBackup } from "../src/backup";

const stored: Record<string, unknown> = {
  ustawienia: { button: "footer", gps: true },
  kalibracja: [{ area: "Polnocna Tilea", iid: "x1", room: 5950, gx: 0, gy: 0, map: "stary", x: 164, y: 1023 }],
  polozenia: { nuln: { map: "stary", x: 1, y: 2 } },
  napisy: { nuln: 3 },
  wlasne: [],
  obcy: "nie trafia do kopii",
};

describe("kopia ustawień", () => {
  it("eksport we wspólnym formacie: nagłówek, nazwa pliku z godziną, obce klucze pominięte", () => {
    const { name, text } = buildBackup((k) => stored[k], "1.0.0", new Date(2026, 11, 24, 14, 35, 7));
    expect(name).toBe("atlas-domen-ustawienia-2026-12-24_14-35-07.json");
    const file = JSON.parse(text);
    expect(file).toMatchObject({ format: "arkadia-plugin-settings", formatVersion: 1, plugin: "atlas-domen", pluginVersion: "1.0.0" });
    expect(file.exportedAt).toMatch(/^2026-12-24T14:35:07[+-]\d\d:\d\d$/);
    expect(Object.keys(file.data)).not.toContain("obcy");
    const r = parseBackup(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.backup.data.kalibracja).toEqual(stored.kalibracja);
    expect(r.summary).toMatchObject({ anchors: 1, positions: 1, labels: 1, custom: 0, settings: true, plugin: "1.0.0" });
  });

  it("wczytuje dawny format kopii atlasu", () => {
    const old = { format: LEGACY_FORMAT, version: 1, plugin: "0.13.0", created: "2026-12-23T22:04:34.539Z", data: { kalibracja: stored.kalibracja, obcy: 1 } };
    const r = parseBackup(JSON.stringify(old));
    expect(r).toMatchObject({ ok: true, backup: { plugin: "0.13.0", created: old.created, data: { kalibracja: stored.kalibracja } } });
    if (r.ok) expect(Object.keys(r.backup.data)).toEqual(["kalibracja"]);
  });

  it("odrzuca nie-JSON, obcy plik, plik innego pluginu, nowszą wersję i plik bez danych", () => {
    const env = (o: object) => JSON.stringify({ format: "arkadia-plugin-settings", formatVersion: 1, plugin: "atlas-domen", data: { mapa: "stary" }, ...o });
    expect(parseBackup("{")).toMatchObject({ ok: false, error: "To nie jest poprawny plik JSON." });
    expect(parseBackup('{"a":1}')).toMatchObject({ ok: false, error: "To nie jest plik z ustawieniami pluginu." });
    expect(parseBackup(env({ plugin: "forge-plus" }))).toMatchObject({ ok: false });
    expect(parseBackup(env({ formatVersion: 2 }))).toMatchObject({ ok: false });
    expect(parseBackup(env({ data: { obcy: 1 } }))).toMatchObject({ ok: false, error: "W pliku nie ma danych atlasu." });
    expect(parseBackup(JSON.stringify({ format: LEGACY_FORMAT, version: 99, data: { mapa: "stary" } })).ok).toBe(false);
    expect(parseBackup(env({}))).toMatchObject({ ok: true });
  });
});

describe("usuwanie własnych zmian", () => {
  it("liczy grupy i czyści tylko wybrane, pustymi wartościami właściwego typu", () => {
    const data: Record<string, unknown> = {
      kalibracja: [{}, {}],
      obszary: { A: { kind: "none" } },
      wlasne: [{}],
      polozenia: { wyzima: {} },
      napisy: {},
      ustawienia: { size: 120 },
    };
    expect(clearCounts((k) => data[k])).toEqual({ kalibracja: 2, obszary: 1, wlasne: 1, polozenia: 1, napisy: 0 });
    clearGroups(["kalibracja", "polozenia"], (k, v) => (data[k] = v));
    expect(data).toMatchObject({ kalibracja: [], polozenia: {}, obszary: { A: { kind: "none" } }, wlasne: [{}], ustawienia: { size: 120 } });
  });
});
