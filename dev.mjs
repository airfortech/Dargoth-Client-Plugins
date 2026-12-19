#!/usr/bin/env node
/**
 * Jeden serwer dev dla wszystkich pluginów z plugins/<nazwa>/.
 *
 *   node dev.mjs [--port 5177]
 *
 * Każdy plugin jest pod własnym adresem: http://localhost:5177/<nazwa>/plugin.js
 * Przebudowuje się przy zapisie. Klient przeładowuje pluginy z tego serwera po
 * każdej przebudowie. Endpoint `/esbuild` jest jeden na cały adres, więc klient
 * przeładowuje wtedy wszystkie pluginy stąd, nie tylko zmieniony.
 *
 * Używa esbuild i `arkadiaHostUi()` z @arkadia/plugin-types zainstalowanych
 * w pluginach (jak `arkadia-plugin dev`). Nie czyta arkadia-plugin.config.mjs.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PLUGINS = path.join(ROOT, "plugins");
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Private-Network": "true",
  "Cache-Control": "no-store",
};

const portFlag = process.argv.indexOf("--port");
const PORT = portFlag > -1 ? Number(process.argv[portFlag + 1]) : 5177;

const names = fs
  .readdirSync(PLUGINS, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(PLUGINS, d.name, "plugin.json")))
  .map((d) => d.name);

if (names.length === 0) {
  console.error("Brak pluginów w plugins/ (szukam katalogów z plugin.json).");
  process.exit(1);
}

const streams = new Set();
const contexts = [];

for (const name of names) {
  const dir = path.join(PLUGINS, name);
  const req = createRequire(path.join(dir, "package.json"));
  let esbuild, arkadiaHostUi;
  try {
    esbuild = req("esbuild");
  } catch {
    try {
      esbuild = createRequire(req.resolve("@arkadia/plugin-types/package.json"))("esbuild");
    } catch {
      console.error(`[${name}] brak zależności - uruchom 'yarn install' w plugins/${name}.`);
      continue;
    }
  }
  ({ arkadiaHostUi } = req("@arkadia/plugin-types/esbuild.cjs"));
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "plugin.json"), "utf8"));
  let first = true;
  const notify = {
    name: "live-reload",
    setup(build) {
      build.onEnd((result) => {
        if (result.errors.length > 0) return;
        if (first) { first = false; return; }
        console.log(`[${name}] przebudowano`);
        for (const s of streams) s.write("event: change\ndata: {}\n\n");
      });
    },
  };
  const ctx = await esbuild.context({
    absWorkingDir: dir,
    entryPoints: [path.join(dir, manifest.entryPoint ?? "plugin.ts")],
    outfile: path.join(dir, "dist", "plugin.js"),
    bundle: true,
    format: "esm",
    target: "es2022",
    jsx: "automatic",
    sourcemap: true,
    logLevel: "warning",
    plugins: [arkadiaHostUi(), notify],
  });
  await ctx.watch();
  contexts.push(ctx);
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, { ...HEADERS, "Access-Control-Allow-Methods": "GET", "Access-Control-Allow-Headers": "*" });
    return res.end();
  }
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (pathname === "/esbuild") {
    res.writeHead(200, { ...HEADERS, "Content-Type": "text/event-stream", Connection: "keep-alive" });
    res.write(": connected\n\n");
    streams.add(res);
    req.on("close", () => streams.delete(res));
    return;
  }
  // /<nazwa>/plugin.js albo /<nazwa>/plugin.js.map
  const m = /^\/([^/]+)\/(plugin\.js(?:\.map)?)$/.exec(pathname);
  const file = m && names.includes(m[1]) ? path.join(PLUGINS, m[1], "dist", m[2]) : null;
  if (!file || !fs.existsSync(file)) {
    res.writeHead(404, { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }
  const type = file.endsWith(".map") ? "application/json" : "text/javascript";
  res.writeHead(200, { ...HEADERS, "Content-Type": `${type}; charset=utf-8` });
  fs.createReadStream(file).pipe(res);
});

server.on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `Port ${PORT} jest zajęty (zatrzymaj 'arkadia-plugin dev' albo użyj --port).` : e);
  process.exit(1);
});
server.listen(PORT, () => {
  console.log("\nPluginy (dodaj raz w kliencie: Wtyczki -> Dodaj plugin -> Z adresu URL):\n");
  for (const name of names) console.log(`  ${name.padEnd(20)} http://localhost:${PORT}/${name}/plugin.js`);
  console.log("");
});

setInterval(() => { for (const s of streams) s.write(": ping\n\n"); }, 30000).unref();
const stop = async () => {
  for (const s of streams) s.end();
  server.close();
  await Promise.all(contexts.map((c) => c.dispose()));
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
