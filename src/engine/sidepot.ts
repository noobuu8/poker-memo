export type Pot = {
  amount: number;
  eligiblePlayerIds: string[];      // 勝利対象プレイヤー（folded除外）
  contributorPlayerIds: string[];   // 賭けた全プレイヤー（folded含む）
};

export function buildPotsFromCommitted(players: {
  id: string;
  committed: number;
  status?: "active" | "folded" | "allin";
}[]): Pot[] {
  // Filter out players with 0 committed
  const contributing = players.filter(p => p.committed > 0);
  if (contributing.length === 0) return [];

  // Sort by committed amount (ascending)
  const sorted = [...contributing].sort((a, b) => a.committed - b.committed);

  const pots: Pot[] = [];
  const remaining = new Map(sorted.map(p => [p.id, p.committed]));
  const statusMap = new Map(sorted.map(p => [p.id, p.status]));

  let prevLevel = 0;
  const processedLevels = new Set<number>();

  for (const player of sorted) {
    const level = player.committed;

    // Skip if already processed this level
    if (processedLevels.has(level)) continue;
    processedLevels.add(level);

    const slice = level - prevLevel;
    if (slice === 0) continue;

    // contributor = all players who still have remaining committed (folded含む)
    const contributorIds = Array.from(remaining.entries())
      .filter(([_, amt]) => amt > 0)
      .map(([id, _]) => id)
      .sort(); // Deterministic order

    // eligible = contributor から folded を除外
    const eligibleIds = contributorIds.filter(
      id => statusMap.get(id) !== "folded"
    );

    const potAmount = slice * contributorIds.length;

    pots.push({
      amount: potAmount,
      eligiblePlayerIds: eligibleIds,
      contributorPlayerIds: contributorIds,
    });

    // Deduct slice from all contributors
    for (const id of contributorIds) {
      remaining.set(id, remaining.get(id)! - slice);
    }

    prevLevel = level;
  }

  return pots;
}
