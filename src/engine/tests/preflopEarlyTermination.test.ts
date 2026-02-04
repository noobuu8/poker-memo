import { describe, it, expect } from "vitest";
import { applyHandAction, type HandState } from "../hand";
import { initPreflopRound, type ShowdownState } from "../rules";

describe("Preflop Early Termination", () => {
  it("should end immediately when only one player remains after folds", () => {
    const state = initPreflopRound({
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

    // UTG folds
    const after1 = applyHandAction(state, {
      kind: "preflop",
      type: "fold",
      actorId: "UTG",
    });

    // SB folds
    const after2 = applyHandAction(after1 as any, {
      kind: "preflop",
      type: "fold",
      actorId: "SB",
    });

    // Only BB remains, hand should be over
    expect(after2.street).toBe("hand_over");
    expect((after2 as any).reason).toBe("only_one_player_left");
  });

  it("should end immediately after raise when remaining players fold", () => {
    const state = initPreflopRound({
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

    // UTG raises to 600
    const after1 = applyHandAction(state, {
      kind: "preflop",
      type: "raiseTo",
      actorId: "UTG",
      amount: 600,
    });

    // SB folds
    const after2 = applyHandAction(after1 as any, {
      kind: "preflop",
      type: "fold",
      actorId: "SB",
    });

    // BB folds
    const after3 = applyHandAction(after2 as any, {
      kind: "preflop",
      type: "fold",
      actorId: "BB",
    });

    // Only UTG remains, hand should be over
    expect(after3.street).toBe("hand_over");
    expect((after3 as any).reason).toBe("only_one_player_left");
  });

  it("should transition to flop_select when all players are all-in", () => {
    const state = initPreflopRound({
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

    // UTG goes all-in
    const after1 = applyHandAction(state, {
      kind: "preflop",
      type: "allin",
      actorId: "UTG",
    });

    // SB goes all-in
    const after2 = applyHandAction(after1 as any, {
      kind: "preflop",
      type: "allin",
      actorId: "SB",
    });

    // BB goes all-in
    const after3 = applyHandAction(after2 as any, {
      kind: "preflop",
      type: "allin",
      actorId: "BB",
    });

    // All players all-in, should transition to showdown
    expect(after3.street).toBe("showdown");
    const showdownState = after3 as ShowdownState;
    expect(showdownState.lastStreet).toBe("preflop");
  });

  it("should allow BB to act when not all players are all-in yet", () => {
    const state = initPreflopRound({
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

    // UTG goes all-in
    const after1 = applyHandAction(state, {
      kind: "preflop",
      type: "allin",
      actorId: "UTG",
    });

    // SB goes all-in
    const after2 = applyHandAction(after1 as any, {
      kind: "preflop",
      type: "allin",
      actorId: "SB",
    });

    // BB should still be able to act
    expect(after2.street).toBe("preflop");
    expect((after2 as any).actorId).toBe("BB");

    // BB goes all-in
    const after3 = applyHandAction(after2 as any, {
      kind: "preflop",
      type: "allin",
      actorId: "BB",
    });

    // Now all players are all-in, should transition to showdown
    expect(after3.street).toBe("showdown");
  });
});
