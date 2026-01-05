import { describe, it, expect } from "vitest";
import { calculateInitialPotBBAnteSingle, calculateForcedBetsBBAnteSingle } from "../rules";

describe("BB Ante (single ante paid by BB only) spec", () => {
  it("SB/BB/ANTE=100/200/200 -> POT=500 (independent of players)", () => {
    const pot = calculateInitialPotBBAnteSingle({
      sb: 100,
      bb: 200,
      ante: 200,
    });
    expect(pot).toBe(500);
  });

  it("forced bets (stack decrease): SB pays 100, BB pays 400", () => {
    const forced = calculateForcedBetsBBAnteSingle({
      sb: 100,
      bb: 200,
      ante: 200,
    });

    expect(forced.sbPay).toBe(100);
    expect(forced.bbPay).toBe(400); // 200 + 200
    expect(forced.antePaidByBb).toBe(200);
  });
});
