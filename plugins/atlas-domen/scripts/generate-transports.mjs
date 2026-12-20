#!/usr/bin/env node
// Kopiuje trasy statków i dyliżansów z plików klienta do src/data/transports.json.
// PluginApi nie udostępnia tras, więc plugin ma ich kopię. Uruchom po aktualizacji
// klienta: yarn data
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLIENT = path.resolve(HERE, "../../../../arkadia-web-client-extension/src/client/scripts");
const OUT = path.resolve(HERE, "../src/data/transports.json");

const sources = [
  { dir: "ships", kind: "ship" },
  { dir: "other", kind: "carriage" },
];

const transports = [];
for (const { dir, kind } of sources) {
  const files = fs.readdirSync(path.join(CLIENT, dir)).filter((f) => f.endsWith(".json")).sort();
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(CLIENT, dir, file), "utf8"));
    for (const def of Array.isArray(raw) ? raw : [raw]) {
      transports.push({
        name: def.label,
        kind,
        stops: def.stops.map((s) => ({ label: s.label, room: s.destination, time: typeof s.time === "number" ? s.time : null })),
      });
    }
  }
}

fs.writeFileSync(OUT, JSON.stringify(transports, null, 1) + "\n");
console.log(`Zapisano ${transports.length} tras do ${path.relative(process.cwd(), OUT)}`);
