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
} from "./rules";

import type {
  PreflopState,
  FlopSelectState,
  FlopState,
  TurnSelectState,
  TurnState,
  RiverSelectState,
  RiverState,
  Action as PreflopAction,
  PostflopAction,
} from "./rules";

export type HandOverReason =
  | "only_one_player_left"
  | "street_complete_not_implemented_yet";

export type HandOverState = {
  street: "hand_over";
  reason: HandOverReason;
  lastStreet: "preflop" | "flop" | "turn" | "river";
};

export type HandState =
  | PreflopState
  | FlopSelectState
  | FlopState
  | TurnSelectState
  | TurnState
  | RiverSelectState
  | RiverState
  | HandOverState;

// UIから投げるアクション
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

    // preflopが完了したら自動で flop_select に進める
    if (isBettingRoundComplete(after)) {
      return preflopToFlopSelect(after);
    }
    return after;
  }

  // -------- flop_select --------
  if (state.street === "flop_select") {
    if (action.kind !== "select_flop") throw new Error("expected select_flop");
    return selectFlopCards(state, action.board);
  }

  // -------- flop (postflop betting) --------
  if (state.street === "flop") {
    if (action.kind !== "postflop") throw new Error("expected postflop action");

    const { kind, ...postflopAction } = action;
    const after = applyPostflopActionAndAdvance(state, postflopAction);

    // actorId null は「このストリート完了」
    if (after.actorId === null) {
      // 1人だけ残った（foldで終了）ケースは HandOver に
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "flop" };
      }

      // flop完了 -> turn_select に自動遷移
      return flopToTurnSelect(after);
    }

    return after;
  }

  // -------- turn_select --------
  if (state.street === "turn_select") {
    if (action.kind !== "select_turn") throw new Error("expected select_turn");
    return selectTurnCard(state, action.card);
  }

  // -------- turn (postflop betting) --------
  if (state.street === "turn") {
    if (action.kind !== "postflop") throw new Error("expected postflop action");

    const { kind, ...postflopAction } = action;
    const after = applyPostflopActionAndAdvance(state, postflopAction);

    // actorId null は「このストリート完了」
    if (after.actorId === null) {
      // 1人だけ残った（foldで終了）ケースは HandOver に
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "turn" };
      }

      // turn完了 -> river_select に自動遷移
      return turnToRiverSelect(after);
    }

    return after;
  }

  // -------- river_select --------
  if (state.street === "river_select") {
    if (action.kind !== "select_river") throw new Error("expected select_river");
    return selectRiverCard(state, action.card);
  }

  // -------- river (postflop betting) --------
  if (state.street === "river") {
    if (action.kind !== "postflop") throw new Error("expected postflop action");

    const { kind, ...postflopAction } = action;
    const after = applyPostflopActionAndAdvance(state, postflopAction);

    // actorId null は「このストリート完了」
    if (after.actorId === null) {
      // 1人だけ残った（foldで終了）ケースは HandOver に
      const alive = after.participants.filter((id) => {
        const p = after.players.find((x) => x.id === id);
        return p && p.status !== "folded";
      });
      if (alive.length <= 1) {
        return { street: "hand_over", reason: "only_one_player_left", lastStreet: "river" };
      }

      // river完了 -> hand_over（ショーダウンは未実装）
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
