import { describe, expect, it } from "vitest";
import { buildExport, exportFileName, fileStamp, FORMAT, isoLocal, KEYS, parseImport, sanitizeStored } from "../src/backup";

const stored = {
  ustawienia: { main: "toBottom", combat: "off", chat: "default", other: "default" },
  schowane: { main: true, combat: true, chat: false, other: false },
  okna: "narrow",
  oknaZamknij: true,
  duzeOkna: true,
  przezroczystosc: { enabled: true, opacity: 40 },
  przezroczyste: { "settings-modal": true },
  zmianaRozmiaru: false,
  rozmiaryOkien: { "settings-modal": { w: 900, h: 500 } },
};
const now = new Date(2026, 11, 24, 14, 5, 7);

describe("nazwa i czas", () => {
  it("data i godzina w nazwie pliku, bez dwukropków", () => {
    expect(fileStamp(now)).toBe("2026-12-24_14-05-07");
    expect(exportFileName("ui-plus", now)).toBe("ui-plus-ustawienia-2026-12-24_14-05-07.json");
  });
  it("exportedAt to ISO z przesunięciem strefy", () => {
    expect(isoLocal(now)).toMatch(/^2026-12-24T14:05:07[+-]\d\d:\d\d$/);
    expect(new Date(isoLocal(now)).getTime()).toBe(now.getTime());
  });
});

describe("eksport i import", () => {
  it("round trip zachowuje wszystkie ustawienia", () => {
    const parsed = parseImport(buildExport("ui-plus", "0.9.0", stored, now), "ui-plus");
    expect(parsed).toMatchObject({ ok: true, pluginVersion: "0.9.0" });
    expect(parsed.ok && parsed.data).toEqual({ ...stored, schowane: { main: true, combat: false, chat: false, other: false } });
  });
  it("plik ma nagłówek formatu", () => {
    const file = JSON.parse(buildExport("ui-plus", "0.9.0", stored, now));
    expect(file).toMatchObject({ format: FORMAT, formatVersion: 1, plugin: "ui-plus" });
    expect(Object.keys(file)).toEqual(["format", "formatVersion", "plugin", "pluginVersion", "exportedAt", "data"]);
  });
  it("brakujące klucze zostają brakujące (domyślne)", () => {
    expect(sanitizeStored({ okna: "always" })).toEqual({ okna: "always" });
    expect(sanitizeStored(null)).toEqual({});
  });
  it("nieznane klucze odpadają, złe wartości są poprawiane", () => {
    const out = sanitizeStored({ stopka: ["a"], okna: "xx", przezroczystosc: { enabled: 1, opacity: 9999 }, rozmiaryOkien: { "a b": { w: 1, h: 1 } }, duzeOkna: "tak" });
    expect(out).toEqual({ okna: "always", przezroczystosc: { enabled: false, opacity: 95 }, rozmiaryOkien: {}, duzeOkna: true });
    expect(Object.keys(out)).not.toContain("stopka");
  });
  it("zmianaRozmiaru: tylko jawne false wyłącza", () => {
    expect(sanitizeStored({ [KEYS.resize]: "x" })[KEYS.resize]).toBe(true);
  });
});

describe("parseImport odrzuca", () => {
  const ok = buildExport("ui-plus", "0.9.0", stored, now);
  it("nie-JSON", () => expect(parseImport("{", "ui-plus")).toMatchObject({ ok: false }));
  it("obcy JSON", () => expect(parseImport('{"a":1}', "ui-plus")).toMatchObject({ ok: false, error: expect.stringMatching(/nie jest plik/) }));
  it("plik innego pluginu", () => expect(parseImport(ok, "forge-plus")).toMatchObject({ ok: false, error: expect.stringMatching(/innego pluginu/) }));
  it("nowszą wersję formatu", () => {
    const newer = JSON.stringify({ ...JSON.parse(ok), formatVersion: 2 });
    expect(parseImport(newer, "ui-plus")).toMatchObject({ ok: false, error: expect.stringMatching(/nowszej/) });
  });
  it("brak data", () => {
    const { data: _d, ...rest } = JSON.parse(ok);
    expect(parseImport(JSON.stringify(rest), "ui-plus")).toMatchObject({ ok: false });
  });
});
