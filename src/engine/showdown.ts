import type {
  PreflopState,
  FlopState,
  TurnState,
  RiverState,
  PostflopState,
  PlayerState,
} from "./rules";
import {
  isBettingRoundComplete,
  countActionablePlayers,
} from "./rules";

// Union type of states that can potentially enter showdown
type ShowdownableState = PreflopState | FlopState | TurnState | RiverState;

/**
 * Determines if the hand should enter showdown phase.
 *
 * RULES:
 * A) River street with betting round complete → true
 * B) Any street with 0 actionable players AND ≥2 non-folded players → true
 * C) ≤1 non-folded players → false (hand_over path)
 *
 * NOTE: Does NOT modify existing betting round completion logic.
 * Uses existing isBettingRoundComplete() and isBettingRoundCompletePostflop() functions.
 */
export function shouldEnterShowdown(state: ShowdownableState): boolean {
  // Count non-folded players
  const nonFoldedCount = state.players.filter(p => p.status !== "folded").length;

  // Exception: If ≤1 non-folded players, this is hand_over case, not showdown
  if (nonFoldedCount <= 1) {
    return false;
  }

  // Rule A: River street with betting round complete
  if (state.street === "river") {
    // Use existing postflop completion logic
    return isBettingRoundCompletePostflop(state as RiverState);
  }

  // Rule B: 0 actionable players with ≥2 non-folded players
  const actionableCount = countActionablePlayers(state.players);
  if (actionableCount === 0 && nonFoldedCount >= 2) {
    return true;
  }

  return false;
}

/**
 * Helper for postflop betting round completion check.
 * Mirrors the logic in rules.ts but exported for use in showdown.
 */
function isBettingRoundCompletePostflop(state: PostflopState): boolean {
  // Check if hand is over (all folded except one)
  const nonFoldedCount = state.players.filter(p => p.status !== "folded").length;
  if (nonFoldedCount <= 1) return true;

  // Get current max committed in this street
  const maxC = Math.max(
    ...state.participants.map((id) => state.committed[id] ?? 0)
  );

  // No bet yet: one-lap completion using lastToActId
  if (maxC === 0) {
    return !!state.lastToActId && state.lastActorId === state.lastToActId;
  }

  // Bet exists: complete when action returns to last aggressor
  if (state.lastAggressorId && state.actorId === state.lastAggressorId) {
    return true;
  }

  return false;
}
