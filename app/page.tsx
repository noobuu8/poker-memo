"use client";

import { useState } from "react";
import {
  initPreflopRound,
  deriveToCallMap,
  type PreflopState,
  type FlopState,
  type TurnState,
  type RiverState,
} from "@/src/engine/rules";
import { applyHandAction, type HandState, type HandAction } from "@/src/engine/hand";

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

export default function Home() {
  const [state, setState] = useState<HandState | null>(null);
  const [history, setHistory] = useState<HandState[]>([]);
  const [error, setError] = useState<string | null>(null);

  const startNewHand = () => {
    const initial = initPreflopRound({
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
    setState(initial);
    setHistory([]);
    setError(null);
  };

  const applyAction = (action: HandAction) => {
    if (!state) return;
    try {
      const next = applyHandAction(state, action);
      // Only push to history if action succeeded
      setHistory((prev) => [...prev, state]);
      setState(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setState(prev);
    setHistory(history.slice(0, -1));
    setError(null);
  };

  const getCurrentActorId = (): string | null => {
    if (!state) return null;
    if (state.street === "hand_over") return null;
    return state.actorId;
  };

  const getToCall = (actorId: string): number => {
    if (!state) return 0;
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

  const getCurrentPot = (): number => {
    if (!state) return 0;
    if (state.street === "preflop") return (state as PreflopState).potAtStreetStart;
    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      return (state as FlopState | TurnState | RiverState).pot;
    }
    if (state.street === "flop_select" || state.street === "turn_select" || state.street === "river_select") {
      return state.pot;
    }
    return 0;
  };

  const getLastRaiseSize = (): number => {
    if (!state) return 0;
    if (state.street === "preflop") return (state as PreflopState).lastRaiseSize;
    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      return (state as FlopState | TurnState | RiverState).lastRaiseSize;
    }
    return 0;
  };

  const getBoard = (): string[] => {
    if (!state) return [];
    if (state.street === "flop" || state.street === "flop_select") {
      return [...(state as FlopState).board];
    }
    if (state.street === "turn" || state.street === "turn_select") {
      return [...(state as TurnState).board];
    }
    if (state.street === "river" || state.street === "river_select") {
      return [...(state as RiverState).board];
    }
    return [];
  };

  const renderBoard = () => {
    const board = getBoard();
    if (board.length === 0) return null;

    return (
      <div className="mb-4 p-4 bg-green-50 border border-green-300 rounded">
        <h3 className="font-semibold mb-2">Board</h3>
        <div className="flex gap-2">
          {board.map((card, i) => (
            <div key={i} className="px-3 py-2 bg-white border border-gray-300 rounded font-mono">
              {card}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderParticipants = () => {
    if (!state) return null;
    if (state.street === "preflop") {
      const s = state as PreflopState;
      return (
        <div className="mb-4 p-4 bg-blue-50 border border-blue-300 rounded">
          <h3 className="font-semibold mb-2">Players</h3>
          <div className="grid grid-cols-3 gap-4">
            {s.players.map((p) => (
              <div key={p.id} className="p-2 bg-white border rounded">
                <div className="font-semibold">{p.id}</div>
                <div className="text-sm">Stack: {p.stack}</div>
                <div className="text-sm">Committed: {s.committed[p.id] ?? 0}</div>
                <div className="text-sm">Status: {p.status}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }
    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      const s = state as FlopState | TurnState | RiverState;
      return (
        <div className="mb-4 p-4 bg-blue-50 border border-blue-300 rounded">
          <h3 className="font-semibold mb-2">Players</h3>
          <div className="grid grid-cols-3 gap-4">
            {s.players.map((p) => (
              <div key={p.id} className="p-2 bg-white border rounded">
                <div className="font-semibold">{p.id}</div>
                <div className="text-sm">Stack: {p.stack}</div>
                <div className="text-sm">Committed: {s.committed[p.id] ?? 0}</div>
                <div className="text-sm">Status: {p.status}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }
    // For select states, show only participants (no board here)
    if (state.street === "flop_select" || state.street === "turn_select" || state.street === "river_select") {
      return (
        <div className="mb-4 p-4 bg-blue-50 border border-blue-300 rounded">
          <h3 className="font-semibold mb-2">Players</h3>
          <div className="grid grid-cols-3 gap-4">
            {state.players.map((p) => (
              <div key={p.id} className="p-2 bg-white border rounded">
                <div className="font-semibold">{p.id}</div>
                <div className="text-sm">Stack: {p.stack}</div>
                <div className="text-sm">Status: {p.status}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  const renderStatusLine = () => {
    if (!state) return null;
    const actorId = getCurrentActorId();
    const pot = getCurrentPot();
    const lastRaiseSize = getLastRaiseSize();
    const toCall = actorId ? getToCall(actorId) : 0;

    return (
      <div className="mb-4 p-3 bg-gray-100 border border-gray-300 rounded font-mono text-sm">
        Street: <strong>{state.street}</strong> | Actor: <strong>{actorId ?? "none"}</strong> |
        ToCall: <strong>{toCall}</strong> | Pot: <strong>{pot}</strong> |
        LastRaiseSize: <strong>{lastRaiseSize}</strong>
      </div>
    );
  };

  const renderActions = () => {
    if (!state) return null;

    const actorId = getCurrentActorId();
    if (!actorId) {
      // No actor, check for select states
      if (state.street === "flop_select") {
        return (
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Select Flop Cards</h3>
            <button
              onClick={() =>
                applyAction({ kind: "select_flop", board: ["As", "Kd", "2c"] })
              }
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Select As Kd 2c
            </button>
          </div>
        );
      }
      if (state.street === "turn_select") {
        return (
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Select Turn Card</h3>
            <button
              onClick={() => applyAction({ kind: "select_turn", card: "7h" })}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Select 7h
            </button>
          </div>
        );
      }
      if (state.street === "river_select") {
        return (
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">Select River Card</h3>
            <button
              onClick={() => applyAction({ kind: "select_river", card: "Qc" })}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Select Qc
            </button>
          </div>
        );
      }
      if (state.street === "hand_over") {
        return <p className="text-gray-600">Hand is over</p>;
      }
      return null;
    }

    const toCall = getToCall(actorId);

    // Preflop actions
    if (state.street === "preflop") {
      return (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Preflop Actions</h3>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() =>
                applyAction({ kind: "preflop", type: "fold", actorId })
              }
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Fold
            </button>
            {toCall > 0 && (
              <button
                onClick={() =>
                  applyAction({ kind: "preflop", type: "call", actorId })
                }
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Call {toCall}
              </button>
            )}
            <button
              onClick={() =>
                applyAction({ kind: "preflop", type: "check", actorId })
              }
              disabled={toCall > 0}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Check
            </button>
            <button
              onClick={() =>
                applyAction({
                  kind: "preflop",
                  type: "raiseTo",
                  actorId,
                  amount: 400,
                })
              }
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
            >
              Raise to 400
            </button>
          </div>
        </div>
      );
    }

    // Postflop actions (flop/turn/river)
    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      return (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">
            {state.street.charAt(0).toUpperCase() + state.street.slice(1)} Actions
          </h3>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() =>
                applyAction({ kind: "postflop", type: "fold", actorId })
              }
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Fold
            </button>
            {toCall > 0 && (
              <button
                onClick={() =>
                  applyAction({ kind: "postflop", type: "call", actorId })
                }
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Call {toCall}
              </button>
            )}
            <button
              onClick={() =>
                applyAction({ kind: "postflop", type: "check", actorId })
              }
              disabled={toCall > 0}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Check
            </button>
            <button
              onClick={() =>
                applyAction({
                  kind: "postflop",
                  type: "betTo",
                  actorId,
                  amount: 500,
                })
              }
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
            >
              Bet 500
            </button>
            <button
              onClick={() =>
                applyAction({
                  kind: "postflop",
                  type: "raiseTo",
                  actorId,
                  amount: 1000,
                })
              }
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
            >
              Raise to 1000
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <main className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-6">
        <h1 className="text-3xl font-bold mb-6 text-gray-800">Poker Engine Demo</h1>

        <div className="flex gap-4 mb-6">
          <button
            onClick={startNewHand}
            className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-semibold"
          >
            Start New Hand
          </button>
          <button
            onClick={undo}
            disabled={history.length === 0}
            className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Undo ({history.length})
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
            <strong>Error:</strong> {error}
          </div>
        )}

        {state && (
          <div className="space-y-6">
            {renderStatusLine()}
            {renderBoard()}
            {renderParticipants()}

            <div className="border-t pt-6">
              {renderActions()}
            </div>

            <div className="border-t pt-6">
              <h2 className="text-xl font-semibold mb-3 text-gray-700">
                Current State (JSON)
              </h2>
              <pre className="bg-gray-50 p-4 rounded overflow-auto text-xs max-h-96">
                {JSON.stringify(state, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {!state && (
          <p className="text-gray-600">Click "Start New Hand" to begin</p>
        )}
      </main>
    </div>
  );
}
