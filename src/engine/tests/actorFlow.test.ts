import { describe, it, expect } from "vitest";
import {
  initPreflopRound,
  getFirstPreflopActorId,
  getNextActorId,
  advanceButton,
  applyAction,
  isBettingRoundComplete,
} from "../rules";

describe("Button & actor flow", () => {
  it("advanceButton moves BTN to next seat in table order", () => {
    const players = [
      { id: "SB", stack: 1000 },
      { id: "BB", stack: 1000 },
      { id: "UTG", stack: 1000 },
      { id: "BTN", stack: 1000 },
    ];

    expect(advanceButton({ players, btnId: "SB" })).toBe("BB");
    expect(advanceButton({ players, btnId: "BB" })).toBe("UTG");
    expect(advanceButton({ players, btnId: "UTG" })).toBe("BTN");
    expect(advanceButton({ players, btnId: "BTN" })).toBe("SB");
  });

  it("first preflop actor is seat after BB (UTG)", () => {
    const state = initPreflopRound({
      // table order (clockwise)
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

    expect(getFirstPreflopActorId(state)).toBe("UTG");
  });

  it("getNextActorId skips folded/allin players", () => {
    let state = initPreflopRound({
      // table order (clockwise)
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
      chipUnit: 100,
    });

    // UTG folds -> next actor should be BTN (next seat after UTG)
    state = applyAction(state, { type: "fold", actorId: "UTG" });

    expect(getNextActorId(state, "UTG")).toBe("BTN");
  });

  it("when round complete, next actor is null", () => {
    let state = initPreflopRound({
      // table order (clockwise)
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
      chipUnit: 100,
    });

    // Action flow: UTG calls 200, BTN calls 200, SB calls 100, BB checks
    state = applyAction(state, { type: "call", actorId: "UTG" });
    state = applyAction(state, { type: "call", actorId: "BTN" });
    state = applyAction(state, { type: "call", actorId: "SB" });
    state = applyAction(state, { type: "check", actorId: "BB" });

    expect(isBettingRoundComplete(state)).toBe(true);
    expect(getNextActorId(state, "BB")).toBe(null);
  });
});
