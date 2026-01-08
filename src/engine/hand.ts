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

  // utility
  countActionablePlayers,
} from "./rules";

import type {
  PreflopState,
  FlopSelectState,
  FlopState,
  TurnSelectState,
  TurnState,
  RiverSelectState,
  RiverState,
  HandOverState,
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
  | HandOverState;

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

    // Hand over if only one or fewer players remain
    if (alive.length <= 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "preflop" };
    }

    // If all players are all-in, skip betting and advance to flop select
    if (actionable === 0) {
      return preflopToFlopSelect(after);
    }

    // If actorId is null, betting round is complete (same pattern as postflop)
    if (after.actorId === null) {
      return preflopToFlopSelect(after);
    }

    return after;
  }

  // -------- flop_select --------
  if (state.street === "flop_select") {
    if (action.kind !== "select_flop") throw new Error("expected select_flop");
    const flopState = selectFlopCards(state, action.board);

    // Check actionable players
    const actionable = countActionablePlayers(flopState.players);

    // If only 1 player can act, hand is over
    if (actionable === 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "flop" };
    }

    // If 0 players can act, skip betting and go to next street
    if (actionable === 0) {
      const withNullActor = { ...flopState, actorId: null };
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
      // Hand over if only one player remains (fold ending)
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "flop" };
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

    // Check actionable players
    const actionable = countActionablePlayers(turnState.players);

    // If only 1 player can act, hand is over
    if (actionable === 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "turn" };
    }

    // If 0 players can act, skip betting and go to next street
    if (actionable === 0) {
      const withNullActor = { ...turnState, actorId: null };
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
      // Hand over if only one player remains (fold ending)
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "turn" };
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

    // Check actionable players
    const actionable = countActionablePlayers(riverState.players);

    // If only 1 player can act, hand is over
    if (actionable === 1) {
      return { street: "hand_over", reason: "only_one_player_left", lastStreet: "river" };
    }

    // If 0 players can act, river betting is skipped and hand is over
    if (actionable === 0) {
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

      // River complete -> hand_over (showdown not yet implemented)
      return {
        street: "hand_over",
        reason: "street_complete_not_implemented_yet",
        lastStreet: "river",
      };
    }

    return after;
  }

  // -------- hand_over --------
  return state;
}
