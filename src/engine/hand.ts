import {
  // preflop
  applyActionAndAdvance,
  isBettingRoundComplete,
  preflopToFlopSelect,

  // flop select -> flop
  selectFlopCards,

  // postflop (flop)
  applyPostflopActionAndAdvance,

  // turn/river transitions
  flopToTurnSelect,
  selectTurnCard,
  turnToRiverSelect,
  selectRiverCard,

  // showdown
  toShowdown,

  // utility
  countActionablePlayers,
} from "./rules";

import { shouldEnterShowdown } from "./showdown";

import type {
  PreflopState,
  FlopSelectState,
  FlopState,
  TurnSelectState,
  TurnState,
  RiverSelectState,
  RiverState,
  HandOverState,
  ShowdownState,
  Action as PreflopAction,
  PostflopAction,
} from "./rules";

export type HandState =
  | PreflopState
  | FlopSelectState
  | FlopState
  | TurnSelectState
  | TurnState
  | RiverSelectState
  | RiverState
  | HandOverState
  | ShowdownState;

// Actions dispatched from UI
export type HandAction =
  | ({ kind: "preflop" } & PreflopAction)
  | { kind: "select_flop"; board: [string, string, string] }
  | { kind: "select_turn"; card: string }
  | { kind: "select_river"; card: string }
  | ({ kind: "postflop" } & PostflopAction);

export function applyHandAction(state: HandState, action: HandAction): HandState {
  // -------- preflop --------
  if (state.street === "preflop") {
    if (action.kind !== "preflop") throw new Error("expected preflop action");

    const { kind, ...preflopAction } = action;
    const after = applyActionAndAdvance(state, preflopAction);

    // Check alive and actionable players after each action
    const alive = after.players.filter(p => p.status !== "folded");
    const actionable = countActionablePlayers(after.players);

    // Hand over if only one or fewer players remain (highest priority)
    if (alive.length <= 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "preflop" };
    }

    // If all players are all-in, check for showdown
    if (actionable === 0) {
      if (shouldEnterShowdown(after)) {
        return toShowdown(after);
      }
      return preflopToFlopSelect(after);
    }

    // If actorId is null, betting round is complete
    if (after.actorId === null) {
      if (shouldEnterShowdown(after)) {
        return toShowdown(after);
      }
      return preflopToFlopSelect(after);
    }

    return after;
  }

  // -------- flop_select --------
  if (state.street === "flop_select") {
    if (action.kind !== "select_flop") throw new Error("expected select_flop");
    const flopState = selectFlopCards(state, action.board);

    // Check alive (non-folded) players
    const alive = flopState.players.filter(p => p.status !== "folded");
    if (alive.length <= 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "flop" };
    }

    // Check actionable players
    const actionable = countActionablePlayers(flopState.players);

    // If 0 or 1 players can act and all others are allin, skip betting
    // (betting is meaningless when only one player can act against all-in opponents)
    const aliveAllin = alive.filter(p => p.status === "allin");
    if (actionable <= 1 && aliveAllin.length === alive.length - actionable) {
      const withNullActor = { ...flopState, actorId: null };
      if (shouldEnterShowdown(withNullActor)) {
        return toShowdown(withNullActor);
      }
      return flopToTurnSelect(withNullActor);
    }

    return flopState;
  }

  // -------- flop (postflop betting) --------
  if (state.street === "flop") {
    if (action.kind !== "postflop") throw new Error("expected postflop action");

    const { kind, ...postflopAction } = action;
    const after = applyPostflopActionAndAdvance(state, postflopAction);

    // If actorId is null, betting round is complete
    if (after.actorId === null) {
      // Hand over if only one player remains (fold ending) - highest priority
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "flop" };
      }

      // Check for showdown before advancing to next street
      if (shouldEnterShowdown(after)) {
        return toShowdown(after);
      }

      // Flop complete -> auto-advance to turn_select
      return flopToTurnSelect(after);
    }

    return after;
  }

  // -------- turn_select --------
  if (state.street === "turn_select") {
    if (action.kind !== "select_turn") throw new Error("expected select_turn");
    const turnState = selectTurnCard(state, action.card);

    // Check alive (non-folded) players
    const alive = turnState.players.filter(p => p.status !== "folded");
    if (alive.length <= 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "turn" };
    }

    // Check actionable players
    const actionable = countActionablePlayers(turnState.players);

    // If 0 or 1 players can act and all others are allin, skip betting
    // (betting is meaningless when only one player can act against all-in opponents)
    const aliveAllin = alive.filter(p => p.status === "allin");
    if (actionable <= 1 && aliveAllin.length === alive.length - actionable) {
      const withNullActor = { ...turnState, actorId: null };
      if (shouldEnterShowdown(withNullActor)) {
        return toShowdown(withNullActor);
      }
      return turnToRiverSelect(withNullActor);
    }

    return turnState;
  }

  // -------- turn (postflop betting) --------
  if (state.street === "turn") {
    if (action.kind !== "postflop") throw new Error("expected postflop action");

    const { kind, ...postflopAction } = action;
    const after = applyPostflopActionAndAdvance(state, postflopAction);

    // If actorId is null, betting round is complete
    if (after.actorId === null) {
      // Hand over if only one player remains (fold ending) - highest priority
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "turn" };
      }

      // Check for showdown before advancing to next street
      if (shouldEnterShowdown(after)) {
        return toShowdown(after);
      }

      // Turn complete -> auto-advance to river_select
      return turnToRiverSelect(after);
    }

    return after;
  }

  // -------- river_select --------
  if (state.street === "river_select") {
    if (action.kind !== "select_river") throw new Error("expected select_river");
    const riverState = selectRiverCard(state, action.card);

    // Check alive (non-folded) players
    const alive = riverState.players.filter(p => p.status !== "folded");
    if (alive.length <= 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "river" };
    }

    // Check actionable players
    const actionable = countActionablePlayers(riverState.players);

    // If 0 or 1 players can act and all others are allin, skip betting
    // (betting is meaningless when only one player can act against all-in opponents)
    const aliveAllin = alive.filter(p => p.status === "allin");
    if (actionable <= 1 && aliveAllin.length === alive.length - actionable) {
      const withNullActor = { ...riverState, actorId: null };
      if (shouldEnterShowdown(withNullActor)) {
        return toShowdown(withNullActor);
      }
      return {
        street: "hand_over",
        reason: "street_complete_not_implemented_yet",
        lastStreet: "river",
      };
    }

    return riverState;
  }

  // -------- river (postflop betting) --------
  if (state.street === "river") {
    if (action.kind !== "postflop") throw new Error("expected postflop action");

    const { kind, ...postflopAction } = action;
    const after = applyPostflopActionAndAdvance(state, postflopAction);

    // If actorId is null, betting round is complete
    if (after.actorId === null) {
      // Hand over if only one player remains (fold ending)
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "river" };
      }

      // River complete -> check for showdown
      if (shouldEnterShowdown(after)) {
        return toShowdown(after);
      }

      // Fallback to hand_over (should not reach here if showdown logic is correct)
      return {
        street: "hand_over",
        reason: "street_complete_not_implemented_yet",
        lastStreet: "river",
      };
    }

    return after;
  }

  // -------- showdown --------
  if (state.street === "showdown") {
    // Showdown state is terminal (no actions can be taken)
    return state;
  }

  // -------- hand_over --------
  return state;
}
