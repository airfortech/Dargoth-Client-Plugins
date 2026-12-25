// Zestaw z pluginu z eksportu danych: yarn zestaw <atlas-domen-ustawienia-….json>
// Bierze obszary i punkty GPS, punkty i napisy miast, własne miejsca
// (bez ustawień, filtrów i widoku mapy) i zapisuje src/data/zestaw.json.
import { readFileSync, writeFileSync } from "node:fs";

const KEYS = ["obszary", "kalibracja", "polozenia", "napisy", "wlasne"];
const file = process.argv[2];
if (!file) {
  console.error("Podaj plik eksportu: yarn zestaw <atlas-domen-ustawienia-….json>");
  process.exit(1);
}
const input = JSON.parse(readFileSync(file, "utf8"));
// Wspólny format pluginów albo dawny format kopii atlasu.
const shared = input.format === "arkadia-plugin-settings" && input.plugin === "atlas-domen";
if (!shared && input.format !== "atlas-domen-kopia") {
  console.error("To nie jest eksport Atlasu domen.");
  process.exit(1);
}
const data = {};
for (const k of KEYS) if (input.data?.[k] !== undefined) data[k] = input.data[k];
const pack = shared
  ? { plugin: input.pluginVersion, created: input.exportedAt, data }
  : { plugin: input.plugin, created: input.created, data };
writeFileSync(new URL("../src/data/zestaw.json", import.meta.url), JSON.stringify(pack, null, 1) + "\n");
const size = (v) => (Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0);
console.log("Zapisano src/data/zestaw.json:", KEYS.map((k) => `${k} ${size(data[k])}`).join(", "));
