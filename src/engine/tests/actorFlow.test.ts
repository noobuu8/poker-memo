import { describe, it, expect } from "vitest";
import {
  advanceButton,
  initPreflopRound,
  applyActionAndAdvance,
  isBettingRoundComplete,
} from "../rules";

describe("Button & actor flow", () => {
  it("advanceButton moves BTN to next seat in table order", () => {
    const players = [{ id: "BTN" }, { id: "SB" }, { id: "BB" }, { id: "UTG" }];
    expect(advanceButton({ players, btnId: "BTN" })).toBe("SB");
    expect(advanceButton({ players, btnId: "SB" })).toBe("BB");
  });

  it("first preflop actor is seat after BB (UTG)", () => {
    const state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });
    expect(state.actorId).toBe("UTG");
  });

  it("getNext actor progression skips folded/allin via applyActionAndAdvance flow", () => {
    // このテストは「actorId進行」を見る（getNextActorIdを直接叩かない）
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // UTG folds -> SB
    state = applyActionAndAdvance(state, { type: "fold", actorId: "UTG" });
    expect(state.actorId).toBe("SB");

    // SB calls -> BB
    state = applyActionAndAdvance(state, { type: "call", actorId: "SB" });
    expect(state.actorId).toBe("BB");
  });

  it("when round complete, actorId becomes null after BB action", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // UTG call -> SB
    state = applyActionAndAdvance(state, { type: "call", actorId: "UTG" });
    // SB call -> BB
    state = applyActionAndAdvance(state, { type: "call", actorId: "SB" });

    // new spec: not complete until BB acts
    expect(isBettingRoundComplete(state)).toBe(false);
    expect(state.actorId).toBe("BB");

    // BB check -> complete
    state = applyActionAndAdvance(state, { type: "check", actorId: "BB" });
    expect(isBettingRoundComplete(state)).toBe(true);
    expect(state.actorId).toBe(null);
  });
});
