type ActionButtonsProps = {
  street: string;
  actorId: string | null;
  toCall: number;
  minRaiseTo: number;
  minBetTo: number;
  actorStack: number;
  actorCommitted: number;
  onAction: (action: any) => void;
};

export function ActionButtons({
  street,
  actorId,
  toCall,
  minRaiseTo,
  minBetTo,
  actorStack,
  actorCommitted,
  onAction,
}: ActionButtonsProps) {
  // Guard: No actions allowed if actorId is null (except select states)
  if (!actorId) {
    // No actor, check for select states
    if (street === "flop_select") {
      return (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Select Flop Cards</h3>
          <button
            onClick={() =>
              onAction({ kind: "select_flop", board: ["As", "Kd", "2c"] })
            }
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Select As Kd 2c
          </button>
        </div>
      );
    }
    if (street === "turn_select") {
      return (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Select Turn Card</h3>
          <button
            onClick={() => onAction({ kind: "select_turn", card: "7h" })}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Select 7h
          </button>
        </div>
      );
    }
    if (street === "river_select") {
      return (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Select River Card</h3>
          <button
            onClick={() => onAction({ kind: "select_river", card: "Qc" })}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Select Qc
          </button>
        </div>
      );
    }
    if (street === "hand_over") {
      return <p className="text-gray-600">Hand is over</p>;
    }
    return null;
  }

  // Preflop actions
  if (street === "preflop") {
    const allInAmount = actorStack + actorCommitted;
    const callAmount = Math.min(toCall, actorStack);
    return (
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">Preflop Actions</h3>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() =>
              onAction({ kind: "preflop", type: "fold", actorId })
            }
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Fold
          </button>
          <button
            onClick={() =>
              onAction({
                kind: "preflop",
                type: toCall > 0 ? "call" : "check",
                actorId,
              })
            }
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
          >
            {toCall > 0 ? `Call ${callAmount}` : "Check"}
          </button>
          {actorStack + actorCommitted >= minRaiseTo && (
            <button
              onClick={() =>
                onAction({
                  kind: "preflop",
                  type: "raiseTo",
                  actorId,
                  amount: minRaiseTo,
                })
              }
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
            >
              Raise to {minRaiseTo}
            </button>
          )}
          <button
            onClick={() =>
              onAction({
                kind: "preflop",
                type: "allin",
                actorId,
              })
            }
            className="px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700"
          >
            All-in ({allInAmount})
          </button>
        </div>
      </div>
    );
  }

  // Postflop actions (flop/turn/river)
  if (street === "flop" || street === "turn" || street === "river") {
    const allInAmount = actorStack + actorCommitted;
    const callAmount = Math.min(toCall, actorStack);

    return (
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">
          {street.charAt(0).toUpperCase() + street.slice(1)} Actions
        </h3>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() =>
              onAction({ kind: "postflop", type: "fold", actorId })
            }
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Fold
          </button>
          <button
            onClick={() =>
              onAction({
                kind: "postflop",
                type: toCall > 0 ? "call" : "check",
                actorId,
              })
            }
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
          >
            {toCall > 0 ? `Call ${callAmount}` : "Check"}
          </button>
          {toCall === 0 && actorStack + actorCommitted >= minBetTo && (
            <button
              onClick={() =>
                onAction({
                  kind: "postflop",
                  type: "betTo",
                  actorId,
                  amount: minBetTo,
                })
              }
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
            >
              Bet {minBetTo}
            </button>
          )}
          {toCall > 0 && actorStack + actorCommitted >= minRaiseTo && (
            <button
              onClick={() =>
                onAction({
                  kind: "postflop",
                  type: "raiseTo",
                  actorId,
                  amount: minRaiseTo,
                })
              }
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
            >
              Raise to {minRaiseTo}
            </button>
          )}
          <button
            onClick={() =>
              onAction({
                kind: "postflop",
                type: "allin",
                actorId,
              })
            }
            className="px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700"
          >
            All-in ({allInAmount})
          </button>
        </div>
      </div>
    );
  }

  return null;
}
