import { describe, it, expect } from "vitest";
import {
  initPreflopRound,
  applyActionAndAdvance,
  deriveToCallMap,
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
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // committed: SB=100, BB=200, UTG=0
    expect(state.committed["SB"]).toBe(100);
    expect(state.committed["BB"]).toBe(200);
    expect(state.committed["UTG"]).toBe(0);

    const toCall = deriveToCallMap(state);
    expect(toCall["UTG"]).toBe(200);
    expect(toCall["SB"]).toBe(100);
    expect(toCall["BB"]).toBe(0);

    // first actor is UTG
    expect(state.actorId).toBe("UTG");
  });

  it("UTG calls 200 -> committed becomes 200 and stack decreases", () => {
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

    state = applyActionAndAdvance(state, { type: "call", actorId: "UTG" });

    expect(state.committed["UTG"]).toBe(200);
    expect(state.players.find(p => p.id==="UTG")!.stack).toBe(800);

    // next actor should be SB
    expect(state.actorId).toBe("SB");
  });

  it("SB calls 100 -> NOT complete yet; BB must act (check) to finish", () => {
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

    state = applyActionAndAdvance(state, { type: "call", actorId: "UTG" }); // -> SB
    state = applyActionAndAdvance(state, { type: "call", actorId: "SB" });  // -> BB

    // new spec: BB must take an action to complete
    expect(isBettingRoundComplete(state)).toBe(false);
    expect(state.actorId).toBe("BB");

    state = applyActionAndAdvance(state, { type: "check", actorId: "BB" });

    expect(isBettingRoundComplete(state)).toBe(true);
    expect(state.actorId).toBe(null);
  });

  it("check is allowed only when toCall=0", () => {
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

    // UTG cannot check (toCall=200)
    expect(() => applyActionAndAdvance(state, { type: "check", actorId: "UTG" })).toThrow();

    // UTG call -> SB
    state = applyActionAndAdvance(state, { type: "call", actorId: "UTG" });
    // SB call -> BB
    state = applyActionAndAdvance(state, { type: "call", actorId: "SB" });

    // BB toCall=0 so check allowed
    state = applyActionAndAdvance(state, { type: "check", actorId: "BB" });
    expect(state.actorId).toBe(null);
  });

  it("fold removes player from completion requirement; still BB must act to finish", () => {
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

    // UTG folds -> next SB
    state = applyActionAndAdvance(state, { type: "fold", actorId: "UTG" });
    expect(state.actorId).toBe("SB");

    // SB calls 100 -> next BB
    state = applyActionAndAdvance(state, { type: "call", actorId: "SB" });
    expect(state.actorId).toBe("BB");

    // not complete yet until BB acts
    expect(isBettingRoundComplete(state)).toBe(false);

    // BB checks -> complete
    state = applyActionAndAdvance(state, { type: "check", actorId: "BB" });
    expect(isBettingRoundComplete(state)).toBe(true);
    expect(state.actorId).toBe(null);
  });
});
