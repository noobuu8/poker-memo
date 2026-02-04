import { describe, it, expect } from "vitest";
import { shouldEnterShowdown } from "../showdown";
import type { RiverState, TurnState } from "../rules";

describe("shouldEnterShowdown", () => {
  it("(1) river with betting round complete → true", () => {
    // Setup: River state with betting round complete
    // - All players checked, lastActorId === lastToActId
    const state: RiverState = {
      street: "river",
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      chipUnit: 100,
      participants: ["SB", "BB", "UTG"],
      potAtStreetStart: 1000,
      pot: 1000,
      ante: 0,
      board: ["Ah", "Kh", "Qh", "Jh", "Th"],
      lastRaiseSize: 0,
      actorId: null, // Betting round complete → actorId becomes null
      lastAggressorId: null, // No bet made
      lastActorId: "SB", // SB acted last
      lastToActId: "SB", // Target was SB
      players: [
        { id: "SB", stack: 4900, status: "active" },
        { id: "BB", stack: 4800, status: "active" },
        { id: "UTG", stack: 4700, status: "active" },
      ],
      committed: { SB: 0, BB: 0, UTG: 0 },
      totalCommitted: { SB: 100, BB: 200, UTG: 200 },
    };

    expect(shouldEnterShowdown(state)).toBe(true);
  });

  it("(2) river but betting round incomplete → false", () => {
    // Setup: River state with betting round NOT complete
    // - Someone bet, waiting for response
    const state: RiverState = {
      street: "river",
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      chipUnit: 100,
      participants: ["SB", "BB", "UTG"],
      potAtStreetStart: 1000,
      pot: 1200,
      ante: 0,
      board: ["Ah", "Kh", "Qh", "Jh", "Th"],
      lastRaiseSize: 200,
      actorId: "BB", // Still has an actor → incomplete
      lastAggressorId: "SB",
      lastActorId: "SB",
      lastToActId: "UTG",
      players: [
        { id: "SB", stack: 4700, status: "active" },
        { id: "BB", stack: 4800, status: "active" },
        { id: "UTG", stack: 4700, status: "active" },
      ],
      committed: { SB: 200, BB: 0, UTG: 0 },
      totalCommitted: { SB: 300, BB: 200, UTG: 200 },
    };

    expect(shouldEnterShowdown(state)).toBe(false);
  });

  it("(3) turn with all allin/folded, actionable=0, non-folded≥2 → true", () => {
    // Setup: Turn state where all remaining players are allin
    // - 2 players allin, 1 folded → 0 actionable, 2 non-folded
    const state: TurnState = {
      street: "turn",
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      chipUnit: 100,
      participants: ["SB", "BB"],
      potAtStreetStart: 1000,
      pot: 5000,
      ante: 0,
      board: ["Ah", "Kh", "Qh", "Jh"],
      lastRaiseSize: 2000,
      actorId: null, // No more actions possible
      lastAggressorId: "SB",
      lastActorId: "BB",
      lastToActId: "SB",
      players: [
        { id: "SB", stack: 0, status: "allin" }, // allin
        { id: "BB", stack: 0, status: "allin" }, // allin
        { id: "UTG", stack: 3000, status: "folded" }, // folded
      ],
      committed: { SB: 2000, BB: 2000, UTG: 0 },
      totalCommitted: { SB: 2100, BB: 2200, UTG: 200 },
    };

    expect(shouldEnterShowdown(state)).toBe(true);
  });

  it("(4) actionable=0 but non-folded≤1 → false (hand_over case)", () => {
    // Setup: Only 1 non-folded player left
    // - 1 active, 2 folded → 0 actionable, but only 1 non-folded
    const state: TurnState = {
      street: "turn",
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      chipUnit: 100,
      participants: ["SB"],
      potAtStreetStart: 1000,
      pot: 1500,
      ante: 0,
      board: ["Ah", "Kh", "Qh", "Jh"],
      lastRaiseSize: 500,
      actorId: null,
      lastAggressorId: "SB",
      lastActorId: "BB",
      lastToActId: null,
      players: [
        { id: "SB", stack: 4500, status: "active" }, // Only non-folded
        { id: "BB", stack: 4800, status: "folded" },
        { id: "UTG", stack: 4700, status: "folded" },
      ],
      committed: { SB: 500, BB: 0, UTG: 0 },
      totalCommitted: { SB: 600, BB: 200, UTG: 200 },
    };

    expect(shouldEnterShowdown(state)).toBe(false);
  });

  it("(5) preflop with all allin, actionable=0, non-folded≥2 → true", () => {
    // Setup: Preflop where all remaining players went allin
    const state = {
      street: "preflop" as const,
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      chipUnit: 100,
      potAtStreetStart: 600, // ante
      lastRaiseSize: 1000,
      posted: { sb: 100, bb: 200, ante: 600 },
      actorId: null,
      lastAggressorId: "UTG",
      lastActorId: "BB",
      lastToActId: "UTG",
      players: [
        { id: "SB", stack: 0, status: "allin" as const },
        { id: "BB", stack: 0, status: "allin" as const },
        { id: "UTG", stack: 0, status: "allin" as const },
      ],
      committed: { SB: 1000, BB: 1000, UTG: 1000 },
      totalCommitted: { SB: 1000, BB: 1000, UTG: 1000 },
    };

    expect(shouldEnterShowdown(state)).toBe(true);
  });

  it("(6) flop with 2 allin + 1 folded, actionable=0, non-folded=2 → true", () => {
    // Setup: Flop with 2 allin, 1 folded
    const state = {
      street: "flop" as const,
      btnId: "BTN",
      sbId: "SB",
      bbId: "BB",
      chipUnit: 100,
      participants: ["SB", "BB"],
      potAtStreetStart: 900,
      pot: 2900,
      ante: 0,
      board: ["Ah", "Kh", "Qh"] as [string, string, string],
      lastRaiseSize: 1000,
      actorId: null,
      lastAggressorId: "SB",
      lastActorId: "BB",
      lastToActId: "SB",
      players: [
        { id: "SB", stack: 0, status: "allin" as const },
        { id: "BB", stack: 0, status: "allin" as const },
        { id: "UTG", stack: 3900, status: "folded" as const },
      ],
      committed: { SB: 1000, BB: 1000, UTG: 0 },
      totalCommitted: { SB: 1100, BB: 1200, UTG: 200 },
    };

    expect(shouldEnterShowdown(state)).toBe(true);
  });
});
