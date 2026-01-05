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
   BET / RAISE OPTIONS
========================= */

export type RaiseMode = "OPEN" | "RERAISE";

export function roundToChipUnit(amount: number, chipUnit: number): number {
  if (!Number.isFinite(amount)) return 0;
  if (!Number.isFinite(chipUnit) || chipUnit <= 0) return 0;
  return Math.round(amount / chipUnit) * chipUnit;
}

export function normalizeRaiseMultipliers(input: number[]): number[] {
  return input
    .map((x) => Math.round(x * 10) / 10) // 0.1 step
    .filter((x) => Number.isFinite(x) && x >= 1)
    .slice(0, 5);
}

export function normalizeBetPercents(input: number[]): number[] {
  return input
    .map((x) => Math.round(x)) // 1% step
    .filter((x) => Number.isFinite(x) && x >= 1)
    .slice(0, 5);
}

export function buildRaiseOptions(params: {
  mode: RaiseMode;        // OPEN or RERAISE (engine decides base outside)
  base: number;           // OPEN: bb, RERAISE: current max bet (maxCommitted)
  multipliers: number[];  // 5 user-configurable
  chipUnit: number;
}): { fixed: number[]; hasManual: true } {
  const ms = normalizeRaiseMultipliers(params.multipliers);
  const fixed = ms.map((m) => roundToChipUnit(params.base * m, params.chipUnit));
  return { fixed, hasManual: true };
}

export function buildBetOptions(params: {
  base: number;        // A: potAtStreetStart
  percents: number[];  // 5 user-configurable
  chipUnit: number;
}): { fixed: number[]; hasManual: true } {
  const ps = normalizeBetPercents(params.percents);
  const fixed = ps.map((p) =>
    roundToChipUnit((params.base * p) / 100, params.chipUnit)
  );
  return { fixed, hasManual: true };
}

/* =========================
   PREFLOP ENGINE (A: ante not in committed)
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
  chipUnit: number;

  // A: used for bet% base (fixed at street start)
  potAtStreetStart: number;

  // min-raise tracking
  lastRaiseSize: number;

  players: PlayerState[];
  committed: Record<string, number>;
};

export function initPreflopRound(input: {
  players: { id: string; stack: number }[];
  sbId: string;
  bbId: string;
  sb: number;
  bb: number;
  ante?: number;      // A: affects potAtStreetStart only
  chipUnit?: number;  // rounding unit
}): PreflopState {
  const committed: Record<string, number> = {};
  for (const p of input.players) committed[p.id] = 0;

  committed[input.sbId] = input.sb;
  committed[input.bbId] = input.bb;

  const ante = input.ante ?? 0;
  const chipUnit = input.chipUnit ?? 1;

  return {
    street: "preflop",
    sbId: input.sbId,
    bbId: input.bbId,
    chipUnit,
    potAtStreetStart: input.sb + input.bb + ante,
    lastRaiseSize: input.bb, // simple + stable: initial min-raise = BB
    players: input.players.map((p) => ({ ...p, status: "active" })),
    committed,
  };
}

function maxCommitted(state: PreflopState): number {
  return Math.max(...Object.values(state.committed));
}

export function deriveToCallMap(state: PreflopState): Record<string, number> {
  const maxC = maxCommitted(state);
  const toCall: Record<string, number> = {};
  for (const p of state.players) {
    if (p.status === "folded") {
      toCall[p.id] = 0;
      continue;
    }
    toCall[p.id] = Math.max(0, maxC - (state.committed[p.id] ?? 0));
  }
  return toCall;
}

export type Action =
  | { type: "fold"; actorId: string }
  | { type: "call"; actorId: string }
  | { type: "check"; actorId: string }
  | { type: "raiseTo"; actorId: string; amount: number } // amount = target max committed
  | { type: "allin"; actorId: string };

export function applyAction(state: PreflopState, action: Action): PreflopState {
  const players = state.players.map((p) => ({ ...p }));
  const committed = { ...state.committed };

  const actor = players.find((p) => p.id === action.actorId);
  if (!actor) throw new Error("actor not found");
  if (actor.status === "folded") throw new Error("actor already folded");
  if (actor.status === "allin") throw new Error("actor already all-in");

  const currentMax = Math.max(...Object.values(committed));
  const actorCommitted = committed[action.actorId] ?? 0;
  const toCall = Math.max(0, currentMax - actorCommitted);

  if (action.type === "fold") {
    actor.status = "folded";
    return { ...state, players, committed };
  }

  if (action.type === "check") {
    if (toCall !== 0) throw new Error("cannot check when toCall > 0");
    return { ...state, players, committed };
  }

  if (action.type === "call") {
    const due = toCall;
    const paid = Math.max(0, Math.min(actor.stack, due));
    actor.stack -= paid;
    committed[action.actorId] = actorCommitted + paid;
    if (paid < due) actor.status = "allin";
    return { ...state, players, committed };
  }

  if (action.type === "allin") {
    const paid = Math.max(0, actor.stack);
    actor.stack = 0;
    committed[action.actorId] = actorCommitted + paid;
    actor.status = "allin";

    // If this all-in increases max, decide whether it updates lastRaiseSize:
    // minimal rule: treat it as a raise and update lastRaiseSize by the increase.
    const newMax = Math.max(...Object.values(committed));
    if (newMax > currentMax) {
      state = { ...state, lastRaiseSize: newMax - currentMax };
    }
    return { ...state, players, committed };
  }

  // raiseTo
  const target = action.amount;

  if (!Number.isFinite(target) || target <= currentMax) {
    throw new Error("raiseTo amount must be > current max committed");
  }

  // enforce rounding to chipUnit (UI should already do this, but engine enforces safety)
  const roundedTarget = roundToChipUnit(target, state.chipUnit);

  const raiseSize = roundedTarget - currentMax;

  // min-raise enforcement (simple, stable)
  // If player cannot cover full raiseTo, they should use allin instead.
  if (raiseSize < state.lastRaiseSize) {
    throw new Error("raiseTo below minimum raise");
  }

  const due = roundedTarget - actorCommitted;
  if (actor.stack < due) {
    throw new Error("insufficient stack for raiseTo (use allin)");
  }

  actor.stack -= due;
  committed[action.actorId] = actorCommitted + due;

  // update lastRaiseSize
  return { ...state, players, committed, lastRaiseSize: raiseSize };
}

export function isBettingRoundComplete(state: PreflopState): boolean {
  const toCall = deriveToCallMap(state);
  for (const p of state.players) {
    if (p.status === "folded") continue;
    if (p.status === "allin") continue; // important: all-in is treated as satisfied
    if (toCall[p.id] !== 0) return false;
  }
  return true;
}
