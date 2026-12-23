// Zestaw z pluginu z kopii danych: yarn zestaw <atlas-domen-kopia-….json>
// Bierze obszary i punkty GPS, punkty i napisy miast, własne miejsca
// (bez ustawień, filtrów i widoku mapy) i zapisuje src/data/zestaw.json.
import { readFileSync, writeFileSync } from "node:fs";

const KEYS = ["obszary", "kalibracja", "polozenia", "napisy", "wlasne"];
const file = process.argv[2];
if (!file) {
  console.error("Podaj plik kopii: yarn zestaw <atlas-domen-kopia-….json>");
  process.exit(1);
}
const backup = JSON.parse(readFileSync(file, "utf8"));
if (backup.format !== "atlas-domen-kopia") {
  console.error("To nie jest kopia Atlasu domen.");
  process.exit(1);
}
const data = {};
for (const k of KEYS) if (backup.data?.[k] !== undefined) data[k] = backup.data[k];
const pack = { plugin: backup.plugin, created: backup.created, data };
writeFileSync(new URL("../src/data/zestaw.json", import.meta.url), JSON.stringify(pack, null, 1) + "\n");
const size = (v) => (Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0);
console.log("Zapisano src/data/zestaw.json:", KEYS.map((k) => `${k} ${size(data[k])}`).join(", "));
