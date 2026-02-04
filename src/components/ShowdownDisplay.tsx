import type { ShowdownState } from "@/src/engine/rules";

type ShowdownDisplayProps = {
  state: ShowdownState;
};

export function ShowdownDisplay({ state }: ShowdownDisplayProps) {
  return (
    <div className="space-y-4">
      <div className="p-4 bg-purple-100 border border-purple-300 rounded-lg">
        <h2 className="text-xl font-bold text-purple-800 mb-2">🎴 ショーダウン</h2>
        <div className="text-sm text-purple-700">
          <p>最終ストリート: {state.lastStreet}</p>
          <p>参加者: {state.participants.join(", ")}</p>
        </div>
      </div>

      {/* Board Display */}
      {state.board && (
        <div className="p-4 bg-green-100 border border-green-300 rounded-lg">
          <h3 className="text-lg font-semibold text-green-800 mb-2">ボード</h3>
          <div className="flex gap-2">
            {state.board.map((card, idx) => (
              <div
                key={idx}
                className="bg-white border-2 border-gray-400 rounded px-3 py-2 font-mono text-lg"
              >
                {card}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pots Display */}
      <div className="p-4 bg-yellow-100 border border-yellow-300 rounded-lg">
        <h3 className="text-lg font-semibold text-yellow-800 mb-3">ポット配分</h3>
        <div className="space-y-2">
          {state.pots.map((pot, idx) => (
            <div key={idx} className="bg-white rounded p-3 border border-yellow-300">
              <div className="flex justify-between items-center mb-1">
                <span className="font-semibold text-gray-800">
                  {idx === 0 ? "メインポット" : `サイドポット ${idx}`}
                </span>
                <span className="font-bold text-lg text-yellow-700">{pot.amount} チップ</span>
              </div>
              <div className="text-sm text-gray-600">
                <p>
                  <strong>勝利対象:</strong>{" "}
                  {pot.eligiblePlayerIds.length > 0
                    ? pot.eligiblePlayerIds.join(", ")
                    : "なし"}
                </p>
                <p>
                  <strong>拠出者:</strong> {pot.contributorPlayerIds.join(", ")}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Players Display */}
      <div className="p-4 bg-blue-100 border border-blue-300 rounded-lg">
        <h3 className="text-lg font-semibold text-blue-800 mb-3">プレイヤー状態</h3>
        <div className="space-y-2">
          {state.players.map((player) => (
            <div key={player.id} className="bg-white rounded p-3 border border-blue-300">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-gray-800">{player.id}</span>
                <div className="flex gap-4 text-sm">
                  <span className="text-gray-600">
                    スタック: <strong>{player.stack}</strong>
                  </span>
                  <span
                    className={`font-semibold ${
                      player.status === "active"
                        ? "text-green-600"
                        : player.status === "allin"
                        ? "text-red-600"
                        : "text-gray-400"
                    }`}
                  >
                    {player.status === "active"
                      ? "アクティブ"
                      : player.status === "allin"
                      ? "オールイン"
                      : "フォールド"}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
