import { describe, it, expect } from "vitest";
import {
  calculateInitialPotBBAnteSingle,
  calculateForcedBetsBBAnteSingle,
  applyForcedBetsBBAnteSingle,
  initPreflopRound,
  deriveToCallMap,
  applyAction,
  isBettingRoundComplete,
} from "../rules";

describe("Preflop minimal engine (no raise yet)", () => {
  it("init: committed and toCall are correct (A: ante not in committed)", () => {
    const state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
    });

    expect(state.committed["SB"]).toBe(100);
    expect(state.committed["BB"]).toBe(200);
    expect(state.committed["UTG"]).toBe(0);

    const toCall = deriveToCallMap(state);
    expect(toCall["SB"]).toBe(100);  // needs +100 to match 200
    expect(toCall["BB"]).toBe(0);
    expect(toCall["UTG"]).toBe(200);
  });

  it("UTG calls 200 -> committed becomes 200 and stack decreases", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
    });

    state = applyAction(state, { type: "call", actorId: "UTG" });

    expect(state.committed["UTG"]).toBe(200);
    const utg = state.players.find((p) => p.id === "UTG")!;
    expect(utg.stack).toBe(800);

    const toCall = deriveToCallMap(state);
    expect(toCall["UTG"]).toBe(0);
  });

  it("SB calls 100 -> round complete (SB/BB/UTG all matched 200)", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
    });

    state = applyAction(state, { type: "call", actorId: "UTG" });
    state = applyAction(state, { type: "call", actorId: "SB" });

    expect(isBettingRoundComplete(state)).toBe(true);
  });

  it("check is allowed only when toCall=0", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
    });

    // BB has toCall=0 -> check ok
    state = applyAction(state, { type: "check", actorId: "BB" });

    // SB has toCall=100 -> check should throw
    expect(() => applyAction(state, { type: "check", actorId: "SB" })).toThrow();
  });

  it("fold removes player from completion requirement", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
    });

    // UTG folds, SB calls, round completes (only SB/BB remain active)
    state = applyAction(state, { type: "fold", actorId: "UTG" });
    state = applyAction(state, { type: "call", actorId: "SB" });

    expect(isBettingRoundComplete(state)).toBe(true);
  });
});
