import { describe, it, expect } from "vitest";
import { initPreflopRound } from "../rules";
import { applyHandAction } from "../hand";

describe("Full street transition: preflop -> flop -> turn -> river -> hand_over", () => {
  it("should transition through all streets with check/check on each postflop street", () => {
    // Start with heads-up for simplicity
    let state = initPreflopRound({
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

    // Preflop: BTN folds, SB calls, BB checks
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "BTN" });
    expect(state.street).toBe("preflop");

    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    expect(state.street).toBe("preflop");

    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("flop_select");

    // Select flop cards
    state = applyHandAction(state, { kind: "select_flop", board: ["As", "Kd", "Qc"] });
    expect(state.street).toBe("flop");
    expect(state.board).toEqual(["As", "Kd", "Qc"]);
    expect(state.actorId).toBe("SB"); // SB acts first postflop

    // Flop: check/check
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    expect(state.street).toBe("flop");
    expect(state.actorId).toBe("BB");

    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("turn_select");

    // Select turn card
    state = applyHandAction(state, { kind: "select_turn", card: "Jh" });
    expect(state.street).toBe("turn");
    expect(state.board).toEqual(["As", "Kd", "Qc", "Jh"]);
    expect(state.actorId).toBe("SB");

    // Turn: check/check
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    expect(state.street).toBe("turn");
    expect(state.actorId).toBe("BB");

    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("river_select");

    // Select river card
    state = applyHandAction(state, { kind: "select_river", card: "9d" });
    expect(state.street).toBe("river");
    expect(state.board).toEqual(["As", "Kd", "Qc", "Jh", "9d"]);
    expect(state.actorId).toBe("SB");

    // River: check/check -> hand_over
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    expect(state.street).toBe("river");
    expect(state.actorId).toBe("BB");

    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("hand_over");
  });

  it("should transition through all streets with betting action", () => {
    let state = initPreflopRound({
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

    // Preflop: BTN raises to 600, SB folds, BB calls
    state = applyHandAction(state, { kind: "preflop", type: "raiseTo", actorId: "BTN", amount: 600 });
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "BB" });
    expect(state.street).toBe("flop_select");

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["2h", "3s", "4c"] });
    expect(state.street).toBe("flop");
    expect(state.actorId).toBe("BB"); // BB first (SB folded)

    // Flop: BB bets 400, BTN calls
    state = applyHandAction(state, { kind: "postflop", type: "betTo", actorId: "BB", amount: 400 });
    expect(state.street).toBe("flop");
    expect(state.actorId).toBe("BTN");

    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "BTN" });
    expect(state.street).toBe("turn_select");

    // Select turn
    state = applyHandAction(state, { kind: "select_turn", card: "5d" });
    expect(state.street).toBe("turn");
    expect(state.board.length).toBe(4);
    expect(state.actorId).toBe("BB"); // Verify BB is first actor on turn

    // Turn: BB checks, BTN checks
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    expect(state.street).toBe("turn");
    expect(state.actorId).toBe("BTN");

    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BTN" });
    expect(state.street).toBe("river_select");

    // Select river
    state = applyHandAction(state, { kind: "select_river", card: "6h" });
    expect(state.street).toBe("river");
    expect(state.board.length).toBe(5);

    // River: BB bets 1200, BTN calls -> hand_over
    state = applyHandAction(state, { kind: "postflop", type: "betTo", actorId: "BB", amount: 1200 });
    expect(state.street).toBe("river");
    expect(state.actorId).toBe("BTN");

    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "BTN" });
    expect(state.street).toBe("hand_over");
  });

  it("should handle early termination when all but one player fold preflop", () => {
    let state = initPreflopRound({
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

    // Everyone folds to BB
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "BTN" });
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "SB" });

    // Should go directly to hand_over
    expect(state.street).toBe("hand_over");
  });

  it("should handle early termination when player goes all-in and others fold on flop", () => {
    let state = initPreflopRound({
      players: [
        { id: "BTN", stack: 500 },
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

    // Preflop: BTN all-in 500, SB calls, BB calls
    state = applyHandAction(state, { kind: "preflop", type: "raiseTo", actorId: "BTN", amount: 500 });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "BB" });
    expect(state.street).toBe("flop_select");

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });
    expect(state.street).toBe("flop");

    // SB bets, BB folds -> only BTN (allin) and SB remain
    state = applyHandAction(state, { kind: "postflop", type: "betTo", actorId: "SB", amount: 1000 });
    state = applyHandAction(state, { kind: "postflop", type: "fold", actorId: "BB" });

    // Since BTN is all-in and SB is the only active player, should advance through streets automatically
    expect(state.street).toBe("turn_select");
  });
});
