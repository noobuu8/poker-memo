import { describe, expect, test } from "vitest";
import {
  initPreflopRound,
  applyActionAndAdvance,
  preflopToFlopSelect,
  selectFlopCards,
  applyPostflopActionAndAdvance,
  flopToTurnSelect,
  selectTurnCard,
  turnToRiverSelect,
  selectRiverCard,
} from "../rules";

describe("Street transitions: flop -> turn_select -> turn -> river_select -> river", () => {
  test("HU line: preflop completes -> flop -> check/check -> turn_select; select turn -> turn; check/check -> river_select; select river -> river", () => {
    // Heads-up: players are [BTN, SB] style is okay; we will set explicit ids
    const players = [
      { id: "BTN", stack: 5000 },
      { id: "SB", stack: 5000 },
      { id: "BB", stack: 5000 },
    ];

    // We'll create a 3-handed table for simplicity, but only SB/BB will go to flop in this line
    // Set positions such that BTN folds preflop quickly.
    let pre = initPreflopRound({
      players,
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // Preflop: BTN folds, SB calls, BB checks => round complete
    pre = applyActionAndAdvance(pre, { type: "fold", actorId: "BTN" });
    pre = applyActionAndAdvance(pre, { type: "call", actorId: "SB" });
    pre = applyActionAndAdvance(pre, { type: "check", actorId: "BB" });
    expect(pre.actorId).toBe(null);

    const flopSelect = preflopToFlopSelect(pre);
    const flop = selectFlopCards(flopSelect, ["As", "Kd", "2c"]);

    // Flop: check/check ends round (HU: SB first then BB)
    expect(flop.actorId).toBe("SB");
    let f = applyPostflopActionAndAdvance(flop, { type: "check", actorId: "SB" });
    expect(f.actorId).toBe("BB");
    f = applyPostflopActionAndAdvance(f, { type: "check", actorId: "BB" });
    expect(f.actorId).toBe(null);

    const turnSelect = flopToTurnSelect(f);
    expect(turnSelect.street).toBe("turn_select");
    expect(turnSelect.pot).toBe(f.pot);

    const turn = selectTurnCard(turnSelect, "7h");
    expect(turn.street).toBe("turn");
    expect(turn.board.length).toBe(4);
    expect(turn.board[3]).toBe("7h");
    expect(turn.actorId).toBe("SB"); // postflop first actor is SB (HU)

    // Turn: check/check ends
    let t = applyPostflopActionAndAdvance(turn, { type: "check", actorId: "SB" });
    expect(t.actorId).toBe("BB");
    t = applyPostflopActionAndAdvance(t, { type: "check", actorId: "BB" });
    expect(t.actorId).toBe(null);

    const riverSelect = turnToRiverSelect(t);
    expect(riverSelect.street).toBe("river_select");

    const river = selectRiverCard(riverSelect, "Qc");
    expect(river.street).toBe("river");
    expect(river.board.length).toBe(5);
    expect(river.board[4]).toBe("Qc");
    expect(river.actorId).toBe("SB");
  });
});
