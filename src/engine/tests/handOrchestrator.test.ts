import { describe, it, expect } from "vitest";
import { initPreflopRound } from "../rules";
import { applyHandAction } from "../hand";

describe("Hand orchestrator", () => {
  it("HU: preflop does NOT complete until the next actor also acts -> then auto transition to flop_select", () => {
    let s: any = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
      ],
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    expect(s.street).toBe("preflop");
    expect(s.actorId).toBe("SB");

    // ✅ HandAction は {kind:"preflop"} & PreflopAction なので "フラット" に渡す
    s = applyHandAction(s, { kind: "preflop", type: "call", actorId: "SB" });
    expect(s.street).toBe("preflop");
    expect(s.actorId).toBe("BB");

    s = applyHandAction(s, { kind: "preflop", type: "check", actorId: "BB" });
    expect(s.street).toBe("flop_select");
  });

  it("3-way preflop: UTG raise -> SB call -> BB call completes and transitions to flop_select", () => {
    let s: any = initPreflopRound({
      players: [
        { id: "SB", stack: 5000 },
        { id: "BB", stack: 5000 },
        { id: "UTG", stack: 5000 },
      ],
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    expect(s.street).toBe("preflop");
    expect(s.actorId).toBe("UTG");

    // UTG raises to 400
    s = applyHandAction(s, { kind: "preflop", type: "raiseTo", actorId: "UTG", amount: 400 });
    expect(s.street).toBe("preflop");
    expect(s.actorId).toBe("SB");

    // SB calls 400
    s = applyHandAction(s, { kind: "preflop", type: "call", actorId: "SB" });
    expect(s.street).toBe("preflop");
    expect(s.actorId).toBe("BB");

    // BB calls, next actor would be UTG (lastAggressor), so round completes
    s = applyHandAction(s, { kind: "preflop", type: "call", actorId: "BB" });
    expect(s.street).toBe("flop_select");
  });

  it("flop bet/call completes and auto-transitions to turn_select", () => {
    let s: any = initPreflopRound({
      players: [
        { id: "SB", stack: 5000 },
        { id: "BB", stack: 5000 },
      ],
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // SB call, BB check -> flop
    s = applyHandAction(s, { kind: "preflop", type: "call", actorId: "SB" });
    s = applyHandAction(s, { kind: "preflop", type: "check", actorId: "BB" });
    expect(s.street).toBe("flop_select");

    // select flop
    s = applyHandAction(s, { kind: "select_flop", board: ["As", "Kd", "2c"] });
    expect(s.street).toBe("flop");
    expect(s.actorId).toBe("SB");

    // SB bets, BB calls -> turn_select
    s = applyHandAction(s, { kind: "postflop", type: "betTo", actorId: "SB", amount: 500 });
    expect(s.street).toBe("flop");
    expect(s.actorId).toBe("BB");

    s = applyHandAction(s, { kind: "postflop", type: "call", actorId: "BB" });
    expect(s.street).toBe("turn_select");
  });
});
