"use client";

import { useState } from "react";
import { initPreflopRound } from "@/src/engine/rules";
import { applyHandAction, type HandState, type HandAction } from "@/src/engine/hand";
import { BoardDisplay } from "@/src/components/BoardDisplay";
import { PlayersDisplay } from "@/src/components/PlayersDisplay";
import { StatusLine } from "@/src/components/StatusLine";
import { ActionButtons } from "@/src/components/ActionButtons";
import { ShowdownDisplay } from "@/src/components/ShowdownDisplay";
import { usePokerHand } from "@/src/hooks/usePokerHand";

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

      // Update both state and history together to avoid double-update in StrictMode
      setHistory((prevHistory) => [...prevHistory, state]);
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

  // Use custom hook for all derived values
  const {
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
  } = usePokerHand(state);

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
            {state.street === "showdown" ? (
              <ShowdownDisplay state={state} />
            ) : (
              <>
                <StatusLine
                  street={state.street}
                  actorId={currentActorId}
                  actorToCall={currentActorId ? getToCall(currentActorId) : 0}
                  pot={currentPot}
                  lastRaiseSize={lastRaiseSize}
                />
                <BoardDisplay board={board} />
                <PlayersDisplay players={playersVM} />

                <div className="border-t pt-6">
                  <ActionButtons
                    street={state.street}
                    actorId={currentActorId}
                    toCall={currentActorId ? getToCall(currentActorId) : 0}
                    minRaiseTo={currentActorId ? getMinRaiseTo(currentActorId) : 0}
                    minBetTo={minBetToPostflop}
                    actorStack={currentActorId ? getActorStack(currentActorId) : 0}
                    actorCommitted={getActorCommitted(currentActorId)}
                    onAction={applyAction}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {!state && (
          <p className="text-gray-600">Click "Start New Hand" to begin</p>
        )}
      </main>
    </div>
  );
}
