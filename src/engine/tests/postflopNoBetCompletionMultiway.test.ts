import { describe, it, expect } from "vitest";
import { initPreflopRound, type FlopState, type TurnState, type RiverState } from "../rules";
import { applyHandAction, type HandState } from "../hand";

describe("Postflop no-bet completion in multiway (bug fix)", () => {
  it("3-way (BTN/SB/BB): BTN folds preflop, then SB/BB check/check on flop/turn/river should complete each street", () => {
    // This test reproduces the bug where lastToActId points to a folded/allin player
    // causing infinite loop on check/check in multiway postflop
    let state: HandState = initPreflopRound({
      players: [
        { id: "BTN", stack: 5000 },
        { id: "SB", stack: 5000 },
        { id: "BB", stack: 5000 },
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
    expect(state.actorId).toBe("BTN");

    // Preflop: BTN folds, SB calls, BB checks
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "BTN" });
    expect(state.street).toBe("preflop");
    expect((state as any).actorId).toBe("SB");

    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    expect(state.street).toBe("preflop");
    expect((state as any).actorId).toBe("BB");

    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("flop_select");

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });
    expect(state.street).toBe("flop");
    const flopState1 = state as FlopState;
    expect(flopState1.actorId).toBe("SB");

    // Flop: SB checks, BB checks -> should complete and go to turn_select
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    expect(state.street).toBe("flop");
    const flopState2 = state as FlopState;
    expect(flopState2.actorId).toBe("BB");

    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("turn_select"); // Bug would cause infinite loop here

    // Select turn
    state = applyHandAction(state, { kind: "select_turn", card: "Jh" });
    expect(state.street).toBe("turn");
    const turnState1 = state as TurnState;
    expect(turnState1.actorId).toBe("SB");

    // Turn: SB checks, BB checks -> should complete and go to river_select
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    expect(state.street).toBe("turn");
    const turnState2 = state as TurnState;
    expect(turnState2.actorId).toBe("BB");

    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("river_select"); // Bug would cause infinite loop here

    // Select river
    state = applyHandAction(state, { kind: "select_river", card: "9d" });
    expect(state.street).toBe("river");
    const riverState1 = state as RiverState;
    expect(riverState1.actorId).toBe("SB");

    // River: SB checks, BB checks -> should complete and go to hand_over
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    expect(state.street).toBe("river");
    const riverState2 = state as RiverState;
    expect(riverState2.actorId).toBe("BB");

    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("showdown"); // River complete -> showdown
  });

  it("4-way: one player allin preflop, one folds on flop, remaining 2 check/check on turn/river", () => {
    let state: HandState = initPreflopRound({
      players: [
        { id: "BTN", stack: 500 }, // Will go allin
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

    // Preflop: UTG folds, BTN all-in 500, SB calls, BB calls
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "raiseTo", actorId: "BTN", amount: 500 });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "BB" });
    expect(state.street).toBe("flop_select");

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["2c", "3c", "4c"] });
    expect(state.street).toBe("flop");
    const flopState3 = state as FlopState;
    expect(flopState3.actorId).toBe("SB");

    // Flop: SB checks, BB checks -> complete
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("turn_select");

    // Select turn
    state = applyHandAction(state, { kind: "select_turn", card: "5c" });
    expect(state.street).toBe("turn");

    // Turn: SB checks, BB checks -> complete
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("river_select");

    // Select river
    state = applyHandAction(state, { kind: "select_river", card: "6c" });
    expect(state.street).toBe("river");

    // River: SB checks, BB checks -> showdown
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("showdown");
  });
});
