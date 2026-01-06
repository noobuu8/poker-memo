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
});
