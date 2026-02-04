import { useMemo } from "react";
import {
  deriveToCallMap,
  type PreflopState,
  type FlopState,
  type TurnState,
  type RiverState,
} from "@/src/engine/rules";
import type { HandState } from "@/src/engine/hand";

// Helper to get toCall for postflop states
function deriveToCallMapPostflop(state: FlopState | TurnState | RiverState): Record<string, number> {
  const maxC = Math.max(...state.participants.map((id) => state.committed[id] ?? 0));
  const toCall: Record<string, number> = {};
  for (const id of state.participants) {
    const p = state.players.find((x) => x.id === id);
    if (!p) continue;
    if (p.status === "folded" || p.status === "allin") {
      toCall[id] = 0;
      continue;
    }
    const committed = state.committed[id] ?? 0;
    toCall[id] = Math.max(0, maxC - committed);
  }
  return toCall;
}

type PlayerVM = {
  id: string;
  stack: number;
  status: "active" | "folded" | "allin";
  committed?: number;
};

export function usePokerHand(state: HandState | null) {
  // Get current actor ID
  const currentActorId = useMemo((): string | null => {
    if (!state) return null;
    if (state.street === "hand_over" || state.street === "showdown") return null;
    if (state.street === "flop_select" || state.street === "turn_select" || state.street === "river_select") {
      return null;
    }
    return state.actorId;
  }, [state]);

  // Get toCall for a specific actor
  const getToCall = useMemo(() => {
    return (actorId: string | null): number => {
      if (!state || !actorId) return 0;
      if (state.street === "preflop") {
        const toCallMap = deriveToCallMap(state as PreflopState);
        return toCallMap[actorId] ?? 0;
      }
      if (state.street === "flop" || state.street === "turn" || state.street === "river") {
        const toCallMap = deriveToCallMapPostflop(state as FlopState | TurnState | RiverState);
        return toCallMap[actorId] ?? 0;
      }
      return 0;
    };
  }, [state]);

  // Get current pot
  const currentPot = useMemo((): number => {
    if (!state) return 0;
    if (state.street === "preflop") return (state as PreflopState).potAtStreetStart;
    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      return (state as FlopState | TurnState | RiverState).pot;
    }
    if (state.street === "flop_select" || state.street === "turn_select" || state.street === "river_select") {
      return state.pot;
    }
    return 0;
  }, [state]);

  // Get last raise size
  const lastRaiseSize = useMemo((): number => {
    if (!state) return 0;
    if (state.street === "preflop") return (state as PreflopState).lastRaiseSize;
    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      return (state as FlopState | TurnState | RiverState).lastRaiseSize;
    }
    return 0;
  }, [state]);

  // Get minimum raise amount
  const getMinRaiseTo = useMemo(() => {
    return (actorId: string | null): number => {
      if (!state || !actorId) return 0;
      if (state.street === "preflop") {
        const s = state as PreflopState;
        const maxCommitted = Math.max(...s.players.map((p) => s.committed[p.id] ?? 0));
        return maxCommitted + s.lastRaiseSize;
      }
      if (state.street === "flop" || state.street === "turn" || state.street === "river") {
        const s = state as FlopState | TurnState | RiverState;
        const maxCommitted = Math.max(...s.players.map((p) => s.committed[p.id] ?? 0));
        return maxCommitted + s.lastRaiseSize;
      }
      return 0;
    };
  }, [state]);

  // Get minimum bet amount for postflop
  const minBetToPostflop = useMemo((): number => {
    if (!state) return 0;
    if (state.street !== "flop" && state.street !== "turn" && state.street !== "river") return 0;
    const postedBb = (state as any).posted?.bb;
    if (typeof postedBb === "number") return postedBb;
    return state.chipUnit * 2; // fallback BB
  }, [state]);

  // Get actor stack
  const getActorStack = useMemo(() => {
    return (actorId: string | null): number => {
      if (!state || !actorId) return 0;
      if (state.street === "hand_over") return 0;
      const player = state.players.find((p) => p.id === actorId);
      return player?.stack ?? 0;
    };
  }, [state]);

  // Get board cards
  const board = useMemo((): string[] => {
    if (!state) return [];
    if (state.street === "flop" || state.street === "flop_select") {
      const boardCards = (state as FlopState).board;
      return Array.isArray(boardCards) ? [...boardCards] : [];
    }
    if (state.street === "turn" || state.street === "turn_select") {
      const boardCards = (state as TurnState).board;
      return Array.isArray(boardCards) ? [...boardCards] : [];
    }
    if (state.street === "river" || state.street === "river_select") {
      const boardCards = (state as RiverState).board;
      return Array.isArray(boardCards) ? [...boardCards] : [];
    }
    return [];
  }, [state]);

  // Get players view model
  const playersVM = useMemo((): PlayerVM[] => {
    if (!state) return [];
    if (state.street === "hand_over" || state.street === "showdown") return [];

    if (state.street === "preflop") {
      const s = state as PreflopState;
      return s.players.map((p) => ({
        id: p.id,
        stack: p.stack,
        status: p.status ?? "active",
        committed: s.committed[p.id] ?? 0,
      }));
    }

    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      const s = state as FlopState | TurnState | RiverState;
      return s.players.map((p) => ({
        id: p.id,
        stack: p.stack,
        status: p.status ?? "active",
        committed: s.committed[p.id] ?? 0,
      }));
    }

    // For select states, no committed
    if (state.street === "flop_select" || state.street === "turn_select" || state.street === "river_select") {
      return state.players.map((p) => ({
        id: p.id,
        stack: p.stack,
        status: p.status ?? "active",
        committed: 0,
      }));
    }

    return [];
  }, [state]);

  // Get actor committed amount
  const getActorCommitted = useMemo(() => {
    return (actorId: string | null): number => {
      if (!state || !actorId) return 0;
      if (state.street === "preflop") {
        return (state as PreflopState).committed[actorId] ?? 0;
      }
      if (state.street === "flop" || state.street === "turn" || state.street === "river") {
        return (state as FlopState | TurnState | RiverState).committed[actorId] ?? 0;
      }
      return 0;
    };
  }, [state]);

  return {
    currentActorId,
    getToCall,
    currentPot,
    lastRaiseSize,
    getMinRaiseTo,
    minBetToPostflop,
    getActorStack,
    board,
    playersVM,
    getActorCommitted,
  };
}
