export type BBAnteSingleInput = {
  sb: number;
  bb: number;
  ante: number; // single ante amount, paid only once by BB
};

/**
 * Your app spec:
 * - Ante is paid only once (not per player)
 * - Paid by BB only
 * POT total = SB + BB + Ante
 */
export function calculateInitialPotBBAnteSingle({
  sb,
  bb,
  ante,
}: BBAnteSingleInput): number {
  return sb + bb + ante;
}

/**
 * Returns amounts to subtract from stacks (planned payments).
 * - SB pays SB
 * - BB pays BB + Ante (single)
 */
export function calculateForcedBetsBBAnteSingle({
  sb,
  bb,
  ante,
}: BBAnteSingleInput): { sbPay: number; bbPay: number; antePaidByBb: number } {
  return {
    sbPay: sb,
    bbPay: bb + ante,
    antePaidByBb: ante,
  };
}

export type PlayerStack = {
  id: string;
  stack: number;
};

export type ApplyForcedBetsInput = BBAnteSingleInput & {
  players: PlayerStack[];
  sbId: string;
  bbId: string;
};

/**
 * Applies forced bets to stacks using your BB-ante-single spec.
 * - If a player can't cover the required amount, they pay only what they have (all-in style).
 * Returns updated players, per-player actual payments, and potDelta (= sum of actual payments).
 */
export function applyForcedBetsBBAnteSingle({
  players,
  sbId,
  bbId,
  sb,
  bb,
  ante,
}: ApplyForcedBetsInput): {
  players: PlayerStack[];
  payments: Record<string, number>;
  potDelta: number;
} {
  const plan = calculateForcedBetsBBAnteSingle({ sb, bb, ante });

  const payments: Record<string, number> = {};
  const updated = players.map((p) => {
    let due = 0;
    if (p.id === sbId) due = plan.sbPay;
    else if (p.id === bbId) due = plan.bbPay;

    const paid = Math.max(0, Math.min(p.stack, due));
    payments[p.id] = paid;

    return {
      ...p,
      stack: p.stack - paid,
    };
  });

  // ensure ids not in list don't explode (optional safety)
  for (const p of players) {
    if (payments[p.id] === undefined) payments[p.id] = 0;
  }

  const potDelta = Object.values(payments).reduce((a, b) => a + b, 0);

  return { players: updated, payments, potDelta };
}
