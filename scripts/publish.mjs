#!/usr/bin/env node
// Publikuje do katalogu pluginy, których wersja w plugin.json jest wyższa niż
// opublikowana. Uruchamiane z GitHub Actions (token OIDC); lokalnie z --dry-run
// tylko sprawdza i wypisuje plan.
//
//   node scripts/publish.mjs --dry-run
//
// Plugin nieobecny w katalogu jest pomijany: pierwszą wersję wgrywa się ręcznie
// przez stronę (to rezerwuje nazwę), a potem wiąże repozytorium z tym workflow.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REGISTRY = process.env.REGISTRY ?? "https://arkadia-package-repository.vercel.app";
const AUDIENCE = "arkadia-plugins";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGINS = join(ROOT, "plugins");
const dryRun = process.argv.includes("--dry-run");

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const fail = (msg) => {
  console.error(`::error::${msg}`);
  process.exitCode = 1;
};

/** -1, 0, 1 dla wersji x.y.z (bez części pre-release). */
export function compareSemver(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) < (pb[i] ?? 0) ? -1 : 1;
  }
  return 0;
}

/** Sekcja `## [wersja]` z CHANGELOG.md, bez nagłówka; null, gdy jej brak albo jest pusta. */
export function changelogSection(text, version) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith("## ["));
  const body = (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
  return body || null;
}

async function publishedVersion(slug) {
  const res = await fetch(`${REGISTRY}/api/v1/plugins/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Katalog zwrócił ${res.status} dla ${slug}`);
  const body = await res.json();
  return body?.plugin?.latestVersion ?? null;
}

/** Sprawdza plugin i zwraca, co z nim zrobić. */
async function plan(slug) {
  const dir = join(PLUGINS, slug);
  const meta = readJson(join(dir, "plugin.json"));
  const pkg = readJson(join(dir, "package.json"));
  const version = meta.version;
  const errors = [];
  if (pkg.name !== slug) errors.push(`package.json ma nazwę "${pkg.name}", a katalog "${slug}"`);
  if (pkg.version !== version) errors.push(`wersja w package.json (${pkg.version}) różni się od plugin.json (${version})`);
  const entry = readFileSync(join(dir, meta.entryPoint ?? "plugin.ts"), "utf8");
  // Katalog odczytuje wersję tylko wpisaną wprost w PluginInfo, nie ze stałej.
  const declared = [...entry.matchAll(/\bversion:\s*["']([^"']+)["']/g)].map((m) => m[1]);
  if (!declared.length) errors.push(`w ${meta.entryPoint ?? "plugin.ts"} PluginInfo nie ma wersji wpisanej wprost (version: "${version}")`);
  else if (declared.some((v) => v !== version)) errors.push(`wersja w PluginInfo (${declared.join(", ")}) różni się od plugin.json (${version})`);
  const consts = [...entry.matchAll(/\b[A-Z_]*VERSION\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]);
  if (consts.some((v) => v !== version)) errors.push(`stała wersji w kodzie (${consts.join(", ")}) różni się od plugin.json (${version})`);
  if (!new RegExp(`stableId\\s*=\\s*["']${slug}["']`).test(entry)) errors.push(`stableId w kodzie to nie "${slug}"`);

  const published = await publishedVersion(slug);
  if (published === null) return { slug, version, action: "skip", why: "nie ma go w katalogu (pierwsza wersja ręcznie)" };
  const cmp = compareSemver(version, published);
  if (cmp === 0) return { slug, version, action: "skip", why: `wersja ${version} już opublikowana` };
  if (cmp < 0) errors.push(`wersja ${version} jest niższa niż opublikowana ${published}`);

  const changelogPath = join(dir, "CHANGELOG.md");
  const changelog = existsSync(changelogPath) ? changelogSection(readFileSync(changelogPath, "utf8"), version) : null;
  if (!changelog) errors.push(`brak sekcji "## [${version}]" w CHANGELOG.md`);
  const readmePath = join(dir, "README.md");
  const readme = existsSync(readmePath) ? readFileSync(readmePath, "utf8") : null;

  if (errors.length) return { slug, version, action: "error", why: errors.join("; ") };
  return { slug, version, published, action: "publish", changelog, readme, description: meta.description };
}

async function oidcToken() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const auth = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !auth) throw new Error("Brak tokenu OIDC: workflow potrzebuje permissions: id-token: write");
  const res = await fetch(`${url}&audience=${AUDIENCE}`, { headers: { Authorization: `bearer ${auth}` } });
  if (!res.ok) throw new Error(`Nie udało się pobrać tokenu OIDC (${res.status})`);
  return (await res.json()).value;
}

function run(cmd, args, cwd) {
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
}

async function publish(p) {
  const dir = join(PLUGINS, p.slug);
  console.log(`::group::${p.slug} ${p.published} -> ${p.version}`);
  run("yarn", ["install", "--frozen-lockfile"], dir);
  run("yarn", ["typecheck"], dir);
  run("yarn", ["test"], dir);
  run("yarn", ["build"], dir);
  const bundle = readFileSync(join(dir, "dist", "plugin.js"));

  // Każda publikacja dostaje własny token: katalog przyjmuje token tylko raz.
  const token = await oidcToken();
  const form = new FormData();
  form.set("slug", p.slug);
  form.set("version", p.version);
  form.set("changelog", p.changelog);
  if (p.readme) form.set("readme", p.readme);
  if (p.description) form.set("description", p.description);
  form.set("file", new Blob([bundle], { type: "text/javascript" }), `${p.slug}.js`);
  const res = await fetch(`${REGISTRY}/api/v1/publish`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const text = await res.text();
  console.log("::endgroup::");
  if (!res.ok) throw new Error(`Publikacja ${p.slug} ${p.version} odrzucona (${res.status}): ${text}`);
  console.log(`Opublikowano ${p.slug} ${p.version}`);
}

async function main() {
  const slugs = readdirSync(PLUGINS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(PLUGINS, d.name, "plugin.json")))
    .map((d) => d.name)
    .sort();
  const plans = [];
  for (const slug of slugs) plans.push(await plan(slug));

  for (const p of plans) {
    if (p.action === "publish") console.log(`${p.slug}: do publikacji ${p.published} -> ${p.version}`);
    else if (p.action === "skip") console.log(`${p.slug}: pomijam, ${p.why}`);
    else fail(`${p.slug}: ${p.why}`);
  }
  if (process.exitCode) return;
  if (dryRun) return;

  for (const p of plans.filter((x) => x.action === "publish")) {
    try {
      await publish(p);
    } catch (err) {
      fail(err.message);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
