import { describe, it, expect } from "vitest";
import { initPreflopRound, type PreflopState } from "../rules";
import { applyHandAction, type HandState } from "../hand";

describe("Preflop completion bug fix - UTG shouldn't get action back", () => {
  it("preflopRaiseCallFoldShouldAdvanceToFlopSelect: UTG raises, SB calls, BB folds -> flop_select", () => {
    // Bug: UTG would get action back instead of advancing to flop_select
    // This happens when lastToActId points to a folded player
    let state: HandState = initPreflopRound({
      players: [
        { id: "BTN", stack: 5000 },
        { id: "SB", stack: 5000 },
        { id: "BB", stack: 5000 },
        { id: "UTG", stack: 5000 },
      ],
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    expect(state.street).toBe("preflop");
    expect(state.actorId).toBe("UTG");

    // UTG raises to 600
    state = applyHandAction(state, { kind: "preflop", type: "raiseTo", actorId: "UTG", amount: 600 });
    expect(state.street).toBe("preflop");
    expect((state as PreflopState).actorId).toBe("BTN");

    // BTN folds
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "BTN" });
    expect(state.street).toBe("preflop");
    expect((state as PreflopState).actorId).toBe("SB");

    // SB calls
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    expect(state.street).toBe("preflop");
    expect((state as PreflopState).actorId).toBe("BB");

    // BB folds -> should advance to flop_select (BUG: used to give action back to UTG)
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "BB" });
    expect(state.street).toBe("flop_select");
  });

  it("preflopLimpLimpCheckShouldAdvanceToFlopSelect: UTG calls, BTN folds, SB calls, BB checks -> flop_select", () => {
    // Bug: UTG would get action back instead of advancing to flop_select
    let state: HandState = initPreflopRound({
      players: [
        { id: "BTN", stack: 5000 },
        { id: "SB", stack: 5000 },
        { id: "BB", stack: 5000 },
        { id: "UTG", stack: 5000 },
      ],
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    expect(state.street).toBe("preflop");
    expect(state.actorId).toBe("UTG");

    // UTG calls
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "UTG" });
    expect(state.street).toBe("preflop");
    expect((state as PreflopState).actorId).toBe("BTN");

    // BTN folds
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "BTN" });
    expect(state.street).toBe("preflop");
    expect((state as PreflopState).actorId).toBe("SB");

    // SB calls
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    expect(state.street).toBe("preflop");
    expect((state as PreflopState).actorId).toBe("BB");

    // BB checks -> should advance to flop_select (BUG: used to give action back to UTG)
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("flop_select");
  });

  it("3-way preflop: UTG raises, SB folds, BB calls -> flop_select", () => {
    let state: HandState = initPreflopRound({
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

    expect((state as PreflopState).actorId).toBe("UTG");

    // UTG raises to 600
    state = applyHandAction(state, { kind: "preflop", type: "raiseTo", actorId: "UTG", amount: 600 });
    expect((state as PreflopState).actorId).toBe("SB");

    // SB folds
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "SB" });
    expect((state as PreflopState).actorId).toBe("BB");

    // BB calls -> should advance to flop_select
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "BB" });
    expect(state.street).toBe("flop_select");
  });

  it("Heads-up: SB raises, BB calls -> flop_select", () => {
    let state: HandState = initPreflopRound({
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

    expect((state as PreflopState).actorId).toBe("SB");

    // SB raises to 600
    state = applyHandAction(state, { kind: "preflop", type: "raiseTo", actorId: "SB", amount: 600 });
    expect((state as PreflopState).actorId).toBe("BB");

    // BB calls -> should advance to flop_select
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "BB" });
    expect(state.street).toBe("flop_select");
  });
});
