import { describe, it, expect } from "vitest";
import {
  initPreflopRound,
  applyActionAndAdvance,
  preflopToFlopSelect,
  selectFlopCards,
} from "../rules";

describe("Street transition: preflop -> flop_select -> flop", () => {
  it("after preflop completes, transition to flop_select and compute pot; then select 3 flop cards and start flop with actor=SB", () => {
    // table order: clockwise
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
      ante: 200,     // BB-ante single (not in committed)
      chipUnit: 100,
    });

    // UTG calls 200, BTN calls 200, SB calls 100, BB checks -> round complete
    state = applyActionAndAdvance(state, { type: "call", actorId: "UTG" });
    state = applyActionAndAdvance(state, { type: "call", actorId: "BTN" });
    state = applyActionAndAdvance(state, { type: "call", actorId: "SB" });
    state = applyActionAndAdvance(state, { type: "check", actorId: "BB" });

    expect(state.actorId).toBe(null);

    const flopSelect = preflopToFlopSelect(state);
    expect(flopSelect.street).toBe("flop_select");

    // potAtStreetStart = 100 + 200 + 200 = 500
    // extra paid during preflop: UTG 200 + BTN 200 + SB 100 = 500
    // total pot = 1000
    expect(flopSelect.pot).toBe(1000);

    const flop = selectFlopCards(flopSelect, ["As", "Kd", "2c"]);
    expect(flop.street).toBe("flop");
    expect(flop.board).toEqual(["As", "Kd", "2c"]);
    // postflop first actor = SB (skip folded/allin if needed)
    expect(flop.actorId).toBe("SB");
    // committed should reset for new street
    expect(flop.committed["SB"]).toBe(0);
    expect(flop.committed["BB"]).toBe(0);
  });
});
