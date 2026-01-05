import { describe, it, expect } from "vitest";
import {
  calculateInitialPotBBAnteSingle,
  calculateForcedBetsBBAnteSingle,
  applyForcedBetsBBAnteSingle,
} from "../rules";

describe("BB Ante (single ante paid by BB only) spec", () => {
  it("POT = SB + BB + ANTE (100/200/200 -> 500)", () => {
    const pot = calculateInitialPotBBAnteSingle({
      sb: 100,
      bb: 200,
      ante: 200,
    });
    expect(pot).toBe(500);
  });

  it("forced bets (stack decrease plan): SB=100, BB=400", () => {
    const forced = calculateForcedBetsBBAnteSingle({
      sb: 100,
      bb: 200,
      ante: 200,
    });

    expect(forced.sbPay).toBe(100);
    expect(forced.bbPay).toBe(400);
    expect(forced.antePaidByBb).toBe(200);
  });

  it("apply forced bets: stacks are updated (normal)", () => {
    const result = applyForcedBetsBBAnteSingle({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
    });

    // SB pays 100, BB pays 400, others pay 0
    expect(result.payments["SB"]).toBe(100);
    expect(result.payments["BB"]).toBe(400);
    expect(result.payments["UTG"]).toBe(0);

    // stacks decreased
    const sbPlayer = result.players.find((p) => p.id === "SB")!;
    const bbPlayer = result.players.find((p) => p.id === "BB")!;
    const utgPlayer = result.players.find((p) => p.id === "UTG")!;
    expect(sbPlayer.stack).toBe(900);
    expect(bbPlayer.stack).toBe(600);
    expect(utgPlayer.stack).toBe(1000);

    // pot delta equals actual payments
    expect(result.potDelta).toBe(500);
  });

  it("apply forced bets: short stack handling (all-in style)", () => {
    const result = applyForcedBetsBBAnteSingle({
      players: [
        { id: "SB", stack: 50 },   // can't pay full 100
        { id: "BB", stack: 300 },  // can't pay full 400
        { id: "UTG", stack: 1000 },
      ],
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
    });

    // pays only what they have
    expect(result.payments["SB"]).toBe(50);
    expect(result.payments["BB"]).toBe(300);
    expect(result.payments["UTG"]).toBe(0);

    const sbPlayer = result.players.find((p) => p.id === "SB")!;
    const bbPlayer = result.players.find((p) => p.id === "BB")!;
    expect(sbPlayer.stack).toBe(0);
    expect(bbPlayer.stack).toBe(0);

    // pot delta equals actual payments
    expect(result.potDelta).toBe(350);
  });
});
