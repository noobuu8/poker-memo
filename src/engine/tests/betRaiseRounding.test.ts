import { describe, it, expect } from "vitest";
import {
  roundToChipUnit,
  normalizeBetPercents,
  buildBetOptions,
  buildRaiseOptions,
} from "../rules";

describe("Chip unit rounding", () => {
  it("roundToChipUnit HALF_UP with unit=100", () => {
    expect(roundToChipUnit(440, 100, "HALF_UP")).toBe(400);
    expect(roundToChipUnit(450, 100, "HALF_UP")).toBe(500);
    expect(roundToChipUnit(149, 100, "HALF_UP")).toBe(100);
    expect(roundToChipUnit(150, 100, "HALF_UP")).toBe(200);
  });

  it("raise options are rounded by chipUnit", () => {
    const opts = buildRaiseOptions({
      mode: "OPEN",
      bb: 200,
      base: 200,
      multipliers: [2, 2.5, 3, 4, 5],
      chipUnit: 100,
      rounding: "HALF_UP",
    });
    // 200*2.5=500 -> already multiple of 100
    expect(opts.fixed).toEqual([400, 500, 600, 800, 1000]);
  });
});

describe("Bet options config", () => {
  it("normalizeBetPercents enforces 1% step and 5 items", () => {
    expect(normalizeBetPercents([33, 50, 75, 100, 125])).toEqual([33, 50, 75, 100, 125]);
    expect(normalizeBetPercents([33.2, 40.4, 66.6, 80.1, 110.9])).toEqual([33, 40, 67, 80, 111]);
  });

  it("bet options are % of base and rounded to chipUnit", () => {
    const opts = buildBetOptions({
      base: 750, // e.g., pot size
      percents: [33, 50, 75, 100, 125],
      chipUnit: 100,
      rounding: "HALF_UP",
    });

    // raw: 247.5, 375, 562.5, 750, 937.5
    // rounded to 100: 200/400/600/800/900 (HALF_UP)
    expect(opts.fixed).toEqual([200, 400, 600, 800, 900]);
    expect(opts.hasManual).toBe(true);
  });
});
