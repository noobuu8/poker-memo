import { describe, it, expect } from "vitest";
import {
  initPreflopRound,
  applyAction,
  deriveToCallMap,
  isBettingRoundComplete,
} from "../rules";

describe("Preflop engine: raiseTo / allin (minimal)", () => {
  it("UTG raiseTo 400 updates committed and lastRaiseSize", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
      ],
      btnId: "UTG",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,     // A: ante is NOT in committed, but exists in potAtStreetStart
      chipUnit: 100,
    });

    state = applyAction(state, { type: "raiseTo", actorId: "UTG", amount: 400 });

    expect(state.committed["UTG"]).toBe(400);
    const utg = state.players.find(p => p.id === "UTG")!;
    expect(utg.stack).toBe(600);

    // lastRaiseSize starts as BB (=200), raise 200 is allowed, then lastRaiseSize becomes 200
    expect(state.lastRaiseSize).toBe(200);

    const toCall = deriveToCallMap(state);
    expect(toCall["SB"]).toBe(300);
    expect(toCall["BB"]).toBe(200);
    expect(toCall["UTG"]).toBe(0);
  });

  it("BB re-raiseTo 800 allowed (base is current max), lastRaiseSize updates to 400", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 2000 },
        { id: "BB", stack: 2000 },
        { id: "UTG", stack: 2000 },
      ],
      btnId: "UTG",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    state = applyAction(state, { type: "raiseTo", actorId: "UTG", amount: 400 }); // raise size 200
    state = applyAction(state, { type: "raiseTo", actorId: "BB", amount: 800 });  // raise size 400

    expect(state.committed["BB"]).toBe(800);
    expect(state.lastRaiseSize).toBe(400);

    const toCall = deriveToCallMap(state);
    expect(toCall["SB"]).toBe(700);
    expect(toCall["UTG"]).toBe(400);
    expect(toCall["BB"]).toBe(0);
  });

  it("raiseTo enforces min-raise (raise size must be >= lastRaiseSize) unless all-in short", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 2000 },
        { id: "BB", stack: 2000 },
        { id: "UTG", stack: 2000 },
      ],
      btnId: "UTG",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      chipUnit: 100,
    });

    state = applyAction(state, { type: "raiseTo", actorId: "UTG", amount: 400 }); // lastRaiseSize=200, max=400

    // try illegal raiseTo 500: raise size would be 100 (<200)
    expect(() => applyAction(state, { type: "raiseTo", actorId: "BB", amount: 500 })).toThrow();
  });

  it("allin pays entire stack and marks player allin; round complete ignores allin toCall", () => {
    let state = initPreflopRound({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 150 }, // short
      ],
      btnId: "UTG",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      chipUnit: 50,
    });

    // UTG all-in 150 (committed becomes 150)
    state = applyAction(state, { type: "allin", actorId: "UTG" });

    const utg = state.players.find(p => p.id === "UTG")!;
    expect(utg.stack).toBe(0);
    expect(utg.status).toBe("allin");
    expect(state.committed["UTG"]).toBe(150);

    // SB calls to 200, BB checks -> round complete (UTG allin is ignored)
    state = applyAction(state, { type: "call", actorId: "SB" });
    state = applyAction(state, { type: "check", actorId: "BB" });

    expect(isBettingRoundComplete(state)).toBe(true);
  });
});
