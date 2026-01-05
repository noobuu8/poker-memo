/* =========================
   BB ANTE (SINGLE) BASICS
========================= */

export type BBAnteSingleInput = {
  sb: number;
  bb: number;
  ante: number;
};

export function calculateInitialPotBBAnteSingle({
  sb,
  bb,
  ante,
}: BBAnteSingleInput): number {
  return sb + bb + ante;
}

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

  for (const p of players) {
    if (payments[p.id] === undefined) payments[p.id] = 0;
  }

  const potDelta = Object.values(payments).reduce((a, b) => a + b, 0);
  return { players: updated, payments, potDelta };
}

/* =========================
   PREFLOP ENGINE
========================= */

export type PlayerStatus = "active" | "folded" | "allin";

export type PlayerState = {
  id: string;
  stack: number;
  status?: PlayerStatus;
};

export type PreflopState = {
  street: "preflop";
  sbId: string;
  bbId: string;
  players: PlayerState[];
  committed: Record<string, number>;
};

export function initPreflopRound(input: {
  players: { id: string; stack: number }[];
  sbId: string;
  bbId: string;
  sb: number;
  bb: number;
}): PreflopState {
  const committed: Record<string, number> = {};
  for (const p of input.players) committed[p.id] = 0;

  committed[input.sbId] = input.sb;
  committed[input.bbId] = input.bb;

  return {
    street: "preflop",
    sbId: input.sbId,
    bbId: input.bbId,
    players: input.players.map((p) => ({ ...p, status: "active" })),
    committed,
  };
}

export function deriveToCallMap(state: PreflopState): Record<string, number> {
  const maxCommitted = Math.max(...Object.values(state.committed));
  const toCall: Record<string, number> = {};
  for (const p of state.players) {
    if (p.status === "folded") {
      toCall[p.id] = 0;
      continue;
    }
    toCall[p.id] = Math.max(0, maxCommitted - (state.committed[p.id] ?? 0));
  }
  return toCall;
}

export type Action =
  | { type: "fold"; actorId: string }
  | { type: "call"; actorId: string }
  | { type: "check"; actorId: string };

export function applyAction(state: PreflopState, action: Action): PreflopState {
  const players = state.players.map((p) => ({ ...p }));
  const committed = { ...state.committed };

  const actor = players.find((p) => p.id === action.actorId);
  if (!actor) throw new Error("actor not found");
  if (actor.status === "folded") throw new Error("actor already folded");
  if (actor.status === "allin") throw new Error("actor already all-in");

  const toCallMap = deriveToCallMap({ ...state, players, committed });
  const toCall = toCallMap[action.actorId] ?? 0;

  if (action.type === "fold") {
    actor.status = "folded";
    return { ...state, players, committed };
  }

  if (action.type === "check") {
    if (toCall !== 0) throw new Error("cannot check when toCall > 0");
    return { ...state, players, committed };
  }

  const paid = Math.max(0, Math.min(actor.stack, toCall));
  actor.stack -= paid;
  committed[action.actorId] += paid;

  if (paid < toCall) actor.status = "allin";

  return { ...state, players, committed };
}

export function isBettingRoundComplete(state: PreflopState): boolean {
  const toCall = deriveToCallMap(state);
  for (const p of state.players) {
    if (p.status === "folded") continue;
    if (toCall[p.id] !== 0) return false;
  }
  return true;
}

/* =========================
   BET / RAISE OPTIONS
========================= */

export type RaiseMode = "OPEN" | "RERAISE";
export type RoundingMode = "HALF_UP";

export function roundToChipUnit(amount: number, chipUnit: number): number {
  return Math.round(amount / chipUnit) * chipUnit;
}

export function normalizeRaiseMultipliers(input: number[]): number[] {
  return input
    .map((x) => Math.round(x * 10) / 10)
    .filter((x) => x >= 1)
    .slice(0, 5);
}

export function normalizeBetPercents(input: number[]): number[] {
  return input
    .map((x) => Math.round(x))
    .filter((x) => x >= 1)
    .slice(0, 5);
}

export function buildRaiseOptions(params: {
  mode: RaiseMode;
  base: number;
  multipliers: number[];
  chipUnit: number;
}): { fixed: number[]; hasManual: true } {
  const ms = normalizeRaiseMultipliers(params.multipliers);
  const fixed = ms.map((m) => roundToChipUnit(params.base * m, params.chipUnit));
  return { fixed, hasManual: true };
}

export function buildBetOptions(params: {
  base: number;
  percents: number[];
  chipUnit: number;
}): { fixed: number[]; hasManual: true } {
  const ps = normalizeBetPercents(params.percents);
  const fixed = ps.map((p) =>
    roundToChipUnit((params.base * p) / 100, params.chipUnit)
  );
  return { fixed, hasManual: true };
}
