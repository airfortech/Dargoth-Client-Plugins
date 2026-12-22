import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/model";
import { importConfig } from "../src/transfer";

it("demo z my-config wczytuje się bez błędów i z powiązanymi kategoriami", () => {
  const text = readFileSync(new URL("../../../../my-config/przyciski-plus-demo.json", import.meta.url), "utf8");
  const r = importConfig(text, DEFAULT_CONFIG);
  if (!r.ok) throw new Error(r.error);
  expect(r.config.buttons.length).toBe(6);
  for (const b of r.config.buttons.filter((x) => x.kind === "category")) expect(r.config.categories.some((c) => c.id === b.categoryId)).toBe(true);
  const all = r.config.categories.flatMap((c) => c.sections.flatMap((s) => s.buttons));
  for (const b of all) expect(b.command.startsWith("echo ")).toBe(true);
  // Kolory przetrwały import (sanitize odrzuca nieznane): z palety i z motywu.
  const raw = JSON.parse(text) as { categories: { sections: { buttons: { color: string }[] }[] }[]; buttons: { color: string }[] };
  const rawColors = [...raw.buttons.map((b) => b.color), ...raw.categories.flatMap((c) => c.sections.flatMap((s) => s.buttons.map((b) => b.color)))];
  const colors = [...r.config.buttons.map((b) => b.color), ...all.map((b) => b.color)];
  expect(colors).toEqual(rawColors);
  expect(colors.some((c) => c.startsWith("theme:"))).toBe(true);
  expect(colors.some((c) => c.startsWith("#"))).toBe(true);
});
