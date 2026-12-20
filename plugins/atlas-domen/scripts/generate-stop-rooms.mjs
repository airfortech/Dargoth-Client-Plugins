// Lokacje przystanków z tras (src/data/transports.json) -> src/data/stopRooms.json:
// numer lokacji -> stały identyfikator (internal_id) i nazwa obszaru z mapy klienta.
// Numery lokacji zmieniają się przy przerabianiu mapy; internal_id zostaje,
// więc GPS szuka przystanku najpierw po nim.
//
// Uruchom z pobraną mapą klienta:
//   node scripts/generate-stop-rooms.mjs /ścieżka/do/mapExport.json
// (https://delwing.github.io/arkadia-mapa/data/mapExport.json)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const mapPath = process.argv[2];
if (!mapPath) throw new Error("Podaj ścieżkę do mapExport.json");
const areas = JSON.parse(readFileSync(mapPath, "utf8"));
const rooms = new Map();
for (const a of areas) for (const r of a.rooms) rooms.set(r.id, { iid: r.userData?.internal_id ?? null, area: a.areaName });

const transports = JSON.parse(readFileSync(join(here, "../src/data/transports.json"), "utf8"));
const out = {};
let missing = 0;
for (const t of transports)
  for (const s of t.stops) {
    const r = rooms.get(s.room);
    if (!r || !r.iid) {
      missing++;
      continue;
    }
    out[s.room] = { iid: r.iid, area: r.area };
  }
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => Number(a) - Number(b)));
writeFileSync(join(here, "../src/data/stopRooms.json"), JSON.stringify(sorted, null, 1) + "\n");
console.log(`przystanki: ${Object.keys(sorted).length}, bez lokacji na mapie: ${missing}`);
