import { POS_DEFAULTS } from "../src/windowPos";
import { describe, expect, it } from "vitest";
import { DEFAULTS, pinScale, sanitize } from "../src/settings";

describe("ustawienia", () => {
  it("domyślne przy pustej albo złej pamięci", () => {
    expect(sanitize(undefined)).toEqual(DEFAULTS);
    expect(sanitize({ button: "dach", size: "duzo", growth: NaN })).toEqual(DEFAULTS);
  });

  it("pilnuje granic i zaokrągla", () => {
    expect(sanitize({ button: "widget", size: 500, growth: -3 })).toEqual({ button: "widget", size: 200, growth: 0, startView: "fill", gps: true, window: POS_DEFAULTS });
    expect(sanitize({ window: { mode: "game", anchor: 6, w: 50 } }).window).toMatchObject({ mode: "game", anchor: 6, w: 50 });
    expect(sanitize({ size: 123.4 }).size).toBe(123);
    expect(sanitize({ gps: false }).gps).toBe(false);
    expect(sanitize({ gps: "nie" }).gps).toBe(true);
    expect(DEFAULTS.startView).toBe("fill");
    expect(sanitize({ startView: "whole" }).startView).toBe("whole");
    expect(sanitize({ startView: "pelny" }).startView).toBe("fill");
  });

  it("wielkość kropek: bez powiększania stała, przy 100% rośnie razem z mapą", () => {
    expect(pinScale({ size: 100, growth: 0 }, 6)).toBe(1);
    expect(pinScale({ size: 100, growth: 100 }, 6)).toBeCloseTo(6);
    expect(pinScale({ size: 150, growth: 40 }, 1)).toBe(1.5);
    expect(pinScale({ size: 100, growth: 40 }, 6)).toBeCloseTo(2.05, 2);
  });
});
