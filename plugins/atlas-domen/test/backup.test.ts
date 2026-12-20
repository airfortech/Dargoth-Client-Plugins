import { describe, expect, it } from "vitest";
import { BACKUP_FORMAT, backupFileName, makeBackup, parseBackup } from "../src/backup";

const stored: Record<string, unknown> = {
  ustawienia: { button: "footer", gps: true },
  kalibracja: [{ area: "Polnocna Tilea", iid: "x1", room: 5950, gx: 0, gy: 0, map: "stary", x: 164, y: 1023 }],
  polozenia: { nuln: { map: "stary", x: 1, y: 2 } },
  napisy: { nuln: 3 },
  wlasne: [],
  obcy: "nie trafia do kopii",
};

describe("kopia danych", () => {
  it("zapis i odczyt: te same dane, obce klucze pominięte, podsumowanie", () => {
    const b = makeBackup((k) => stored[k], "0.9.3", new Date("2026-12-20T10:00:00Z"));
    expect(b.format).toBe(BACKUP_FORMAT);
    expect(Object.keys(b.data)).not.toContain("obcy");
    const r = parseBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.backup.data.kalibracja).toEqual(stored.kalibracja);
    expect(r.summary).toMatchObject({ anchors: 1, positions: 1, labels: 1, custom: 0, settings: true, plugin: "0.9.3" });
  });

  it("odrzuca nie-JSON, obcy plik, nowszą wersję i pustą kopię", () => {
    expect(parseBackup("{")).toMatchObject({ ok: false, error: "To nie jest plik JSON." });
    expect(parseBackup('{"a":1}')).toMatchObject({ ok: false, error: "To nie jest kopia Atlasu domen." });
    expect(parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 99, data: { mapa: "stary" } })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, data: { obcy: 1 } })).ok).toBe(false);
  });

  it("nazwa pliku z datą", () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe("atlas-domen-kopia-2026-12-05.json");
  });
});
