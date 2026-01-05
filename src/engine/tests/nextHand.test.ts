import { describe, it, expect } from "vitest";
import {
  startNextHand,
} from "../rules";

describe("Next Hand (BTN advance + blinds + BB ante single)", () => {
  it("advances BTN, derives SB/BB, applies forced bets to stacks, sets actorId=UTG", () => {
    const state = startNextHand({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 1000 },
        { id: "BTN", stack: 1000 },
      ],
      btnId: "BTN",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // BTN moves to SB (clockwise order)
    expect(state.btnId).toBe("SB");
    // SB is seat after BTN -> BB
    expect(state.sbId).toBe("BB");
    // BB is seat after SB -> UTG
    expect(state.bbId).toBe("UTG");

    // stacks: SB pays 100, BB pays 200+200
    const pSB = state.players.find(p => p.id === "BB")!;   // new SB
    const pBB = state.players.find(p => p.id === "UTG")!;  // new BB

    expect(pSB.stack).toBe(900);
    expect(pBB.stack).toBe(600);

    // committed: only SB/BB posted (ante not in committed)
    expect(state.committed[state.sbId]).toBe(100);
    expect(state.committed[state.bbId]).toBe(200);

    // pot base
    expect(state.potAtStreetStart).toBe(500);

    // first actor preflop = after BB -> BTN
    expect(state.actorId).toBe("BTN");
  });

  it("handles short stack on BB (all-in style for forced bets)", () => {
    const state = startNextHand({
      players: [
        { id: "SB", stack: 1000 },
        { id: "BB", stack: 1000 },
        { id: "UTG", stack: 250 }, // will become BB
        { id: "BTN", stack: 1000 },
      ],
      btnId: "BTN",
      sb: 100,
      bb: 200,
      ante: 200, // due = 400, but stack=250 -> all-in
      chipUnit: 100,
    });

    expect(state.bbId).toBe("UTG");
    const bb = state.players.find(p => p.id === "UTG")!;
    expect(bb.stack).toBe(0);
    expect(bb.status).toBe("allin");
  });
});
