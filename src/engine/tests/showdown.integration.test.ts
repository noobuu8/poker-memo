import { describe, it, expect } from "vitest";
import { initPreflopRound } from "../rules";
import { applyHandAction, type HandState } from "../hand";

describe("Showdown Integration Tests", () => {
  it("(1) river betting round completes → showdown", () => {
    // Setup: 3-way hand, play through to river, all check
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

    // Preflop: UTG calls, SB calls, BB checks
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });

    // Select flop
    expect(state.street).toBe("flop_select");
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });

    // Flop: all check
    expect(state.street).toBe("flop");
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "UTG" });

    // Select turn
    expect(state.street).toBe("turn_select");
    state = applyHandAction(state, { kind: "select_turn", card: "Jh" });

    // Turn: all check
    expect(state.street).toBe("turn");
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "UTG" });

    // Select river
    expect(state.street).toBe("river_select");
    state = applyHandAction(state, { kind: "select_river", card: "Th" });

    // River: all check → showdown
    expect(state.street).toBe("river");
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "UTG" });

    // Should be in showdown
    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      expect(state.participants).toHaveLength(3);
      expect(state.participants).toContain("SB");
      expect(state.participants).toContain("BB");
      expect(state.participants).toContain("UTG");
      expect(state.board).toEqual(["Ah", "Kh", "Qh", "Jh", "Th"]);
    }
  });

  it("(2) preflop all-in → showdown", () => {
    // Setup: 3-way hand where everyone goes all-in preflop
    let state: HandState = initPreflopRound({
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

    // UTG raises all-in (UTG has 1000, needs to match BB 200, so 1000 total committed)
    state = applyHandAction(state, { kind: "preflop", type: "allin", actorId: "UTG" });

    // SB calls all-in (1000)
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });

    // BB calls all-in (remaining 800 + 200 already in = 1000 total)
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "BB" });

    // Should go to showdown (all players allin, actionable=0, non-folded=3)
    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      expect(state.participants).toHaveLength(3);
      expect(state.lastStreet).toBe("preflop");
      expect(state.board).toBeUndefined();

      // All players should be all-in
      const sbPlayer = state.players.find(p => p.id === "SB");
      const bbPlayer = state.players.find(p => p.id === "BB");
      const utgPlayer = state.players.find(p => p.id === "UTG");

      expect(sbPlayer?.status).toBe("allin");
      expect(bbPlayer?.status).toBe("allin");
      expect(utgPlayer?.status).toBe("allin");
    }
  });

  it("(3) flop two go all-in, one folds → showdown", () => {
    // Setup: 3-way hand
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

    // Preflop: all call/check to see flop
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });

    // Flop: SB bets all-in (allin action)
    expect(state.street).toBe("flop");
    state = applyHandAction(state, { kind: "postflop", type: "allin", actorId: "SB" });

    // BB calls all-in
    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "BB" });

    // UTG folds
    state = applyHandAction(state, { kind: "postflop", type: "fold", actorId: "UTG" });

    // Should go to showdown (2 all-in, 1 folded, actionable=0, non-folded=2)
    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      expect(state.participants).toHaveLength(2);
      expect(state.participants).toContain("SB");
      expect(state.participants).toContain("BB");
      expect(state.participants).not.toContain("UTG");
      expect(state.lastStreet).toBe("flop");
      expect(state.board).toEqual(["Ah", "Kh", "Qh"]);
    }
  });

  it("(4) turn all check, then river all check → showdown", () => {
    // Setup: Heads-up hand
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
      ante: 0,
      chipUnit: 100,
    });

    // Preflop: SB calls, BB checks
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["2c", "3c", "4c"] });

    // Flop: both check
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });

    // Select turn
    state = applyHandAction(state, { kind: "select_turn", card: "5c" });

    // Turn: both check
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });

    // Select river
    state = applyHandAction(state, { kind: "select_river", card: "6c" });

    // River: both check → showdown
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });

    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      expect(state.participants).toHaveLength(2);
      expect(state.lastStreet).toBe("river");
      expect(state.board).toEqual(["2c", "3c", "4c", "5c", "6c"]);
    }
  });

  it("(5) 3-way preflop all-in with BB paying ante creates sidepot", () => {
    // Setup: 3-way hand, all start with 5000
    // BB pays BB(200) + ANTE(200) = 400, remaining 4600
    // After all-in:
    //   SB: 100(SB) + 4900(allin) = 5000 totalCommitted
    //   BB: 200(BB) + 4600(allin) = 4800 totalCommitted (ante excluded)
    //   UTG: 5000 totalCommitted
    // Expected pots: main=4800×3+200(ante)=14600, side=200×2=400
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

    // Verify initial totalCommitted (ante is managed separately)
    if (state.street === "preflop") {
      expect(state.totalCommitted["SB"]).toBe(100);  // SB only
      expect(state.totalCommitted["BB"]).toBe(200);  // BB only (ante excluded)
      expect(state.totalCommitted["UTG"]).toBe(0);
    }

    // Preflop: UTG all-in (5000), SB all-in (5000), BB all-in (4600 remaining)
    state = applyHandAction(state, { kind: "preflop", type: "allin", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "allin", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "allin", actorId: "BB" });

    // Should go to showdown
    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      expect(state.participants).toHaveLength(3);
      expect(state.lastStreet).toBe("preflop");

      // Verify pots
      expect(state.pots).toBeDefined();
      expect(state.pots.length).toBe(2);

      // Main pot: 4800 × 3 + 200(ante) = 14600 (all three up to BB's total)
      expect(state.pots[0].amount).toBe(14600);
      expect(state.pots[0].eligiblePlayerIds.sort()).toEqual(["BB", "SB", "UTG"]);

      // Side pot: 200 × 2 = 400 (SB and UTG only)
      expect(state.pots[1].amount).toBe(400);
      expect(state.pots[1].eligiblePlayerIds.sort()).toEqual(["SB", "UTG"]);
    }
  });

  it("(6) fold on flop then bet → single merged pot", () => {
    // Setup: 3-way hand, one folds on flop, remaining two bet
    // Folded player's contribution should merge into main pot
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

    // Preflop: all call/check
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });

    // Flop: SB bets, BB calls, UTG folds
    state = applyHandAction(state, { kind: "postflop", type: "betTo", actorId: "SB", amount: 500 });
    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "BB" });
    state = applyHandAction(state, { kind: "postflop", type: "fold", actorId: "UTG" });

    // Select turn
    state = applyHandAction(state, { kind: "select_turn", card: "Jh" });

    // Turn: SB bets, BB calls
    state = applyHandAction(state, { kind: "postflop", type: "betTo", actorId: "SB", amount: 1000 });
    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "BB" });

    // Select river
    state = applyHandAction(state, { kind: "select_river", card: "Th" });

    // River: both check → showdown
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });

    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      // Both SB and BB are eligible, UTG folded
      // Pots should be merged into a single pot since eligible players are the same
      expect(state.pots.length).toBe(1);

      // Total: preflop(200×3) + ante(200) + flop(500×2) + turn(1000×2) = 600 + 200 + 1000 + 2000 = 3800
      expect(state.pots[0].amount).toBe(3800);
      expect(state.pots[0].eligiblePlayerIds.sort()).toEqual(["BB", "SB"]);
    }
  });

  it("(7) 3-way to flop, one folds, remaining two go all-in → showdown", () => {
    // Scenario: 3 players, one folds on flop, then remaining two go all-in
    // Should correctly go to turn_select, not hand_over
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

    // Preflop: all call/check
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });
    expect(state.street).toBe("flop");

    // Flop: SB goes all-in
    state = applyHandAction(state, { kind: "postflop", type: "allin", actorId: "SB" });

    // BB folds
    state = applyHandAction(state, { kind: "postflop", type: "fold", actorId: "BB" });

    // UTG calls all-in → both are all-in, should go directly to showdown
    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "UTG" });

    // Should go directly to showdown (both are all-in, no more betting possible)
    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      expect(state.participants).toHaveLength(2);
      expect(state.participants).toContain("SB");
      expect(state.participants).toContain("UTG");
      expect(state.lastStreet).toBe("flop");
    }
  });

  it("(8) smaller stack allin, larger stack calls with chips remaining → showdown", () => {
    // Scenario: BB has smaller stack (4600 after posting), goes allin
    // Other player calls but has chips remaining (200 extra)
    // Should complete betting and go to showdown, not loop back to caller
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

    // Preflop: all call/check
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });
    expect(state.street).toBe("flop");

    // BB has 4600 remaining (5000 - 400 for BB+ante)
    // SB bets 1000
    state = applyHandAction(state, { kind: "postflop", type: "betTo", actorId: "SB", amount: 1000 });

    // BB goes all-in (4600)
    state = applyHandAction(state, { kind: "postflop", type: "allin", actorId: "BB" });

    // UTG folds
    state = applyHandAction(state, { kind: "postflop", type: "fold", actorId: "UTG" });

    // SB calls BB's all-in (needs to add 3600 more to match BB's 4600)
    // SB has 4800 remaining, so after calling 3600 they still have 1200 left
    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "SB" });

    // Should go to turn_select (BB is allin, SB has chips but betting is complete)
    expect(state.street).toBe("turn_select");
  });

  it("(9) 2 players, smaller allin, larger calls → uncalled bet returned", () => {
    // Scenario: BB has 4600 remaining (after BB+ante), goes allin
    // UTG calls but has 200 more chips than BB
    // The 200 should be returned to UTG's stack, only main pot should exist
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

    // Preflop: UTG calls, SB folds, BB checks
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "fold", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "check", actorId: "BB" });

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });
    expect(state.street).toBe("flop");

    // BB allin (4600 remaining)
    state = applyHandAction(state, { kind: "postflop", type: "allin", actorId: "BB" });

    // UTG calls (4600, but had 4800, so 200 excess)
    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "UTG" });

    // Should skip turn/river betting and go through card selection to showdown
    expect(state.street).toBe("turn_select");
    state = applyHandAction(state, { kind: "select_turn", card: "Jh" });

    expect(state.street).toBe("river_select");
    state = applyHandAction(state, { kind: "select_river", card: "Th" });

    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      // Only 1 pot (main pot), no sidepot
      expect(state.pots.length).toBe(1);

      // UTG should have 200 returned to stack
      const utg = state.players.find(p => p.id === "UTG");
      expect(utg?.stack).toBe(200);

      // BB should have 0 stack (went all-in)
      const bb = state.players.find(p => p.id === "BB");
      expect(bb?.stack).toBe(0);
    }
  });

  it("(10) pots are correctly generated from totalCommitted", () => {
    // Setup: 3-way hand with different committed amounts and one folded
    let state: HandState = initPreflopRound({
      players: [
        { id: "SB", stack: 5000 },
        { id: "BB", stack: 5000 },
        { id: "UTG", stack: 1000 }, // Will go allin
      ],
      btnId: "SB",
      sbId: "SB",
      bbId: "BB",
      sb: 100,
      bb: 200,
      ante: 200,
      chipUnit: 100,
    });

    // Preflop: UTG all-in (1000 total), SB calls, BB calls
    state = applyHandAction(state, { kind: "preflop", type: "allin", actorId: "UTG" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "SB" });
    state = applyHandAction(state, { kind: "preflop", type: "call", actorId: "BB" });

    // Select flop
    state = applyHandAction(state, { kind: "select_flop", board: ["Ah", "Kh", "Qh"] });

    // Flop: SB bets 1000, BB calls
    state = applyHandAction(state, { kind: "postflop", type: "betTo", actorId: "SB", amount: 1000 });
    state = applyHandAction(state, { kind: "postflop", type: "call", actorId: "BB" });

    // Select turn
    state = applyHandAction(state, { kind: "select_turn", card: "Jh" });

    // Turn: SB checks, BB checks
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });

    // Select river
    state = applyHandAction(state, { kind: "select_river", card: "Th" });

    // River: SB checks, BB checks → showdown
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "SB" });
    state = applyHandAction(state, { kind: "postflop", type: "check", actorId: "BB" });

    // Verify showdown with pots
    expect(state.street).toBe("showdown");
    if (state.street === "showdown") {
      expect(state.pots).toBeDefined();
      expect(state.pots.length).toBeGreaterThan(0);

      // UTG: 1000 totalCommitted (allin)
      // SB: 100 (SB blind) + 900 (call) + 1000 (flop bet) = 2000 totalCommitted
      // BB: 200 (BB blind, ante excluded) + 800 (call) + 1000 (flop call) = 2000 totalCommitted

      // Main pot: 1000 × 3 + 200(ante) = 3200 (all three players up to UTG's 1000, plus ante)
      // Side pot: 1000 × 2 = 2000 (SB and BB after UTG's allin)

      expect(state.pots[0].amount).toBe(3200);
      expect(state.pots[0].eligiblePlayerIds.sort()).toEqual(["BB", "SB", "UTG"]);

      expect(state.pots[1].amount).toBe(2000);
      expect(state.pots[1].eligiblePlayerIds.sort()).toEqual(["BB", "SB"]);
    }
  });
});
