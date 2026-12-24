import { describe, expect, it } from "vitest";
import { buildExport, KEYS, parseImport, sanitizeStored } from "../src/backup";
import { DEFAULTS } from "../src/settings";
import { exportFileName, fileStamp, FORMAT, isoLocal } from "../../../shared/settingsBackup";

const now = new Date(2026, 11, 24, 14, 5, 7);
const stored = { ustawienia: { ...DEFAULTS, valueSize: 16, footer: false } };

describe("nazwa i czas (wspólne)", () => {
  it("data i godzina w nazwie pliku, bez dwukropków", () => {
    expect(fileStamp(now)).toBe("2026-12-24_14-05-07");
    expect(exportFileName("forge-plus", now)).toBe("forge-plus-ustawienia-2026-12-24_14-05-07.json");
  });
  it("exportedAt to ISO z przesunięciem strefy", () => {
    expect(isoLocal(now)).toMatch(/^2026-12-24T14:05:07[+-]\d\d:\d\d$/);
    expect(new Date(isoLocal(now)).getTime()).toBe(now.getTime());
  });
});

describe("eksport i import Forge+", () => {
  it("round trip zachowuje ustawienia", () => {
    const parsed = parseImport(buildExport("forge-plus", "0.8.0", stored, now), "forge-plus");
    expect(parsed).toMatchObject({ ok: true, pluginVersion: "0.8.0" });
    expect(parsed.ok && parsed.data).toEqual(stored);
  });

  it("plik ma nagłówek formatu we właściwej kolejności", () => {
    const file = JSON.parse(buildExport("forge-plus", "0.8.0", stored, now));
    expect(file).toMatchObject({ format: FORMAT, formatVersion: 1, plugin: "forge-plus" });
    expect(Object.keys(file)).toEqual(["format", "formatVersion", "plugin", "pluginVersion", "exportedAt", "data"]);
  });

  it("brakujący klucz zostaje brakujący (wartość domyślna), nieznane odpadają", () => {
    expect(sanitizeStored({})).toEqual({});
    expect(sanitizeStored({ cos: 1, [KEYS.settings]: {} })).toEqual({ ustawienia: DEFAULTS });
  });

  it("uszkodzone wartości są obcinane do granic", () => {
    const parsed = parseImport(buildExport("forge-plus", "0.8.0", { ustawienia: { valueSize: 999, footer: "tak" } }, now), "forge-plus");
    const s = parsed.ok ? (parsed.data.ustawienia as typeof DEFAULTS) : null;
    expect(s?.valueSize).toBe(24);
    expect(s?.footer).toBe(DEFAULTS.footer);
  });

  it("odrzuca śmieci, zły format, nowszy format i plik innego pluginu", () => {
    const good = JSON.parse(buildExport("forge-plus", "0.8.0", stored, now));
    const err = (v: unknown, text = JSON.stringify(v)) => {
      const r = parseImport(text, "forge-plus");
      return r.ok ? "" : r.error;
    };
    expect(err(null, "to nie json")).toMatch(/JSON/);
    expect(err({ ...good, format: "x" })).toMatch(/nie jest plik/);
    expect(err({ ...good, formatVersion: 2 })).toMatch(/nowszej/);
    expect(err({ ...good, plugin: "ui-plus" })).toMatch(/innego pluginu \(ui-plus\)/);
    expect(err({ ...good, data: null })).toMatch(/nie ma ustawień/);
  });
});
