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
 * Returns amounts to subtract from stacks (payments).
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
