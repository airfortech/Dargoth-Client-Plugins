import { describe, expect, it } from "vitest";
import { liveNumber } from "../src/settingsWindow";

describe("liveNumber", () => {
  it("poprawna liczba w granicach działa od razu", () => {
    expect(liveNumber("14", 8, 24)).toBe(14);
    expect(liveNumber("12.5", 8, 24)).toBe(12.5);
    expect(liveNumber("12,5", 8, 24)).toBe(12.5);
    expect(liveNumber("14.", 8, 24)).toBe(14);
  });

  it("niedokończony albo zły wpis czeka na wyjście z pola", () => {
    expect(liveNumber("", 8, 24)).toBeUndefined();
    expect(liveNumber("1", 8, 24)).toBeUndefined();
    expect(liveNumber("99", 8, 24)).toBeUndefined();
    expect(liveNumber("-", 8, 24)).toBeUndefined();
    expect(liveNumber("abc", 8, 24)).toBeUndefined();
  });

  it("granice są włączone", () => {
    expect(liveNumber("8", 8, 24)).toBe(8);
    expect(liveNumber("24", 8, 24)).toBe(24);
  });
});
