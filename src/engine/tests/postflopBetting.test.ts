import { describe, it, expect } from "vitest";
import {
  initPreflopRound,
  applyActionAndAdvance,
  preflopToFlopSelect,
  selectFlopCards,
  applyPostflopActionAndAdvance,
} from "../rules";

describe("Postflop betting (flop) - shared logic", () => {
  it("check/check ends flop round (HU: SB first, then BB)", () => {
    // Heads-up style by folding UTG+BTN preflop so only SB/BB remain
    let pre = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
        { id: "BTN", stack: 1000 },
      ],
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // UTG fold, BTN fold, SB calls 100, BB checks
    pre = applyActionAndAdvance(pre, { type: "fold", actorId: "UTG" });
    pre = applyActionAndAdvance(pre, { type: "fold", actorId: "BTN" });
    pre = applyActionAndAdvance(pre, { type: "call", actorId: "SB" });
    pre = applyActionAndAdvance(pre, { type: "check", actorId: "BB" });

    const flopSel = preflopToFlopSelect(pre);
    const flop = selectFlopCards(flopSel, ["As", "Kd", "2c"]);

    expect(flop.actorId).toBe("SB");

    let s = applyPostflopActionAndAdvance(flop, { type: "check", actorId: "SB" });
    expect(s.actorId).toBe("BB");

    s = applyPostflopActionAndAdvance(s, { type: "check", actorId: "BB" });
    expect(s.actorId).toBe(null); // round complete
  });

  it("bet/call updates committed and pot, then round completes", () => {
    let pre = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
        { id: "BTN", stack: 1000 },
      ],
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // make it HU on flop
    pre = applyActionAndAdvance(pre, { type: "fold", actorId: "UTG" });
    pre = applyActionAndAdvance(pre, { type: "fold", actorId: "BTN" });
    pre = applyActionAndAdvance(pre, { type: "call", actorId: "SB" });
    pre = applyActionAndAdvance(pre, { type: "check", actorId: "BB" });

    const flopSel = preflopToFlopSelect(pre);
    const flop = selectFlopCards(flopSel, ["As", "Kd", "2c"]);

    const potBefore = flop.pot;

    // SB bets 300 to pot
    let s = applyPostflopActionAndAdvance(flop, { type: "betTo", actorId: "SB", amount: 300 });
    expect(s.committed["SB"]).toBe(300);
    expect(s.pot).toBe(potBefore + 300);
    expect(s.actorId).toBe("BB");

    // BB calls 300
    s = applyPostflopActionAndAdvance(s, { type: "call", actorId: "BB" });
    expect(s.committed["BB"]).toBe(300);
    expect(s.pot).toBe(potBefore + 600);
    expect(s.actorId).toBe(null); // round complete
  });

  it("fold ends immediately when only one active remains", () => {
    let pre = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
        { id: "BTN", stack: 1000 },
      ],
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // HU on flop
    pre = applyActionAndAdvance(pre, { type: "fold", actorId: "UTG" });
    pre = applyActionAndAdvance(pre, { type: "fold", actorId: "BTN" });
    pre = applyActionAndAdvance(pre, { type: "call", actorId: "SB" });
    pre = applyActionAndAdvance(pre, { type: "check", actorId: "BB" });

    const flopSel = preflopToFlopSelect(pre);
    const flop = selectFlopCards(flopSel, ["As", "Kd", "2c"]);

    let s = applyPostflopActionAndAdvance(flop, { type: "betTo", actorId: "SB", amount: 300 });
    expect(s.actorId).toBe("BB");

    s = applyPostflopActionAndAdvance(s, { type: "fold", actorId: "BB" });
    expect(s.actorId).toBe(null);
  });
});
