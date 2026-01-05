import { describe, it, expect } from "vitest";
import {
  initPreflopRound,
  applyActionAndAdvance,
  getFirstPreflopActorId,
} from "../rules";

describe("Auto-advance actorId", () => {
  it("init sets actorId = first preflop actor (after BB)", () => {
    const state = initPreflopRound({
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

    expect(state.actorId).toBe(getFirstPreflopActorId(state));
    expect(state.actorId).toBe("UTG");
  });

  it("after UTG folds, actorId moves to BTN automatically", () => {
    let state = initPreflopRound({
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

    state = applyActionAndAdvance(state, { type: "fold", actorId: "UTG" });
    expect(state.actorId).toBe("BTN");
  });

  it("when round completes, actorId becomes null", () => {
    let state = initPreflopRound({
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

    // UTG calls 200 -> BTN calls 200 -> SB calls 100 -> BB checks
    state = applyActionAndAdvance(state, { type: "call", actorId: "UTG" });
    state = applyActionAndAdvance(state, { type: "call", actorId: "BTN" });
    state = applyActionAndAdvance(state, { type: "call", actorId: "SB" });
    state = applyActionAndAdvance(state, { type: "check", actorId: "BB" });

    expect(state.actorId).toBe(null);
  });
});
