import type { Pot } from "./sidepot";
import { buildPotsFromCommitted } from "./sidepot";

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
    .map((x) => Math.round(x * 10) / 10) // 0.1 unit
    .filter((x) => Number.isFinite(x) && x >= 1)
    .slice(0, 5);
}

export function normalizeBetPercents(input: number[]): number[] {
  return input
    .map((x) => Math.round(x)) // 1% unit
    .filter((x) => Number.isFinite(x) && x >= 1)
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

/* =========================
   BETTING ROUND COMPLETION
========================= */

/*
 * PREFLOP & POSTFLOP BETTING ROUND COMPLETION RULES
 *
 * A betting round is complete when ALL of the following conditions are met:
 *
 * 1. All actionable players (status !== "folded" && !== "allin") have toCall === 0
 * 2. lastActorId === lastToActId
 *
 * KEY CONCEPTS:
 *
 * - lastActorId: The player who just acted
 * - lastToActId: The target player who needs to act before the round can complete
 * - actionable players: Players with status !== "folded" && !== "allin"
 *
 * WHEN lastToActId IS UPDATED:
 *
 * 1. Street initialization (preflop/flop/turn/river start):
 *    → Set to the player BEFORE the first actor (among actionable players)
 *
 * 2. When a raise/bet occurs (including raising all-ins):
 *    → Set to the player BEFORE the raiser/bettor (among actionable players)
 *
 * 3. When lastToActId becomes non-actionable (fold/allin):
 *    → Update to the previous actionable player in circular order
 *
 * EXAMPLE (4-way preflop: BTN/SB/BB/UTG):
 *
 * Initial state:
 *   - actorId: UTG, lastToActId: BB (player before UTG among actionable)
 *
 * UTG raises:
 *   - actorId: BTN, lastToActId: BB (player before UTG among actionable)
 *   - lastAggressorId: UTG
 *
 * BTN folds:
 *   - actorId: SB, lastToActId: BB (unchanged)
 *
 * SB calls:
 *   - actorId: BB, lastToActId: BB (unchanged)
 *   - lastActorId: SB
 *
 * BB folds:
 *   - lastActorId: BB, lastToActId: BB
 *   - Condition met: lastActorId === lastToActId → round complete
 *
 * This ensures action returns to the position before the last aggressor
 * before the round completes, handling folds and all-ins correctly.
 */

/* =========================
   PREFLOP ENGINE
========================= */

export type PlayerStatus = "active" | "folded" | "allin";

export type PlayerState = {
  id: string;
  stack: number;
  status?: PlayerStatus;
};

export type HandOverReason =
  | "only_one_player_left"
  | "street_complete_not_implemented_yet";

export type HandOverState = {
  street: "hand_over";
  reason: HandOverReason;
  lastStreet: "preflop" | "flop" | "turn" | "river";
};

export type ShowdownState = {
  street: "showdown";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;
  pot: number;
  pots: Pot[];
  board?: [string, string, string] | [string, string, string, string] | [string, string, string, string, string];
  players: PlayerState[];
  participants: string[];
  lastStreet: "preflop" | "flop" | "turn" | "river";
};

export type PreflopState = {
  street: "preflop";
  btnId: string;
  sbId: string;
  bbId: string;

  chipUnit: number;

  potAtStreetStart: number;
  lastRaiseSize: number;

  posted: { sb: number; bb: number; ante: number };

  actorId: string | null;

  // lap tracking (IMPORTANT)
  lastAggressorId: string | null;
  lastActorId: string | null;
  lastToActId: string | null; // for "no raise" case -> BB

  players: PlayerState[];
  committed: Record<string, number>;
  totalCommitted: Record<string, number>; // Hand-wide cumulative committed (includes ante, SB, BB, all actions)
};

export function countActionablePlayers(players: PlayerState[]): number {
  return players.filter(p => p.status === "active" && p.stack > 0).length;
}

export function nextIdCircular(ids: string[], fromId: string): string {
  const idx = ids.indexOf(fromId);
  if (idx === -1) throw new Error("id not in list");
  return ids[(idx + 1) % ids.length];
}

function prevActiveIdCircular(state: PreflopState, fromId: string): string | null {
  const ids = state.players.map((p) => p.id);
  const idx = ids.indexOf(fromId);
  if (idx === -1) throw new Error("id not in list");

  let cur = fromId;
  for (let i = 0; i < ids.length; i++) {
    const curIdx = ids.indexOf(cur);
    const prev = ids[(curIdx - 1 + ids.length) % ids.length];
    const p = state.players.find((x) => x.id === prev)!;
    if (p.status !== "folded" && p.status !== "allin") return prev;
    cur = prev;
  }
  return null;
}

export function getFirstPreflopActorId(state: PreflopState): string {
  const ids = state.players.map((p) => p.id);
  return nextIdCircular(ids, state.bbId); // UTG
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

function isHandOverPreflop(state: PreflopState): boolean {
  const alive = state.players.filter(p => p.status !== "folded");
  return alive.length <= 1;
}

export type Action =
  | { type: "fold"; actorId: string }
  | { type: "call"; actorId: string }
  | { type: "check"; actorId: string }
  | { type: "raiseTo"; actorId: string; amount: number }
  | { type: "allin"; actorId: string };

export function initPreflopRound(input: {
  players: { id: string; stack: number }[];
  btnId: string;
  sbId: string;
  bbId: string;
  sb: number;
  bb: number;
  ante?: number;
  chipUnit?: number;
}): PreflopState {
  const ante = input.ante ?? 0;
  const chipUnit = input.chipUnit ?? 1;

  // Apply forced bets to stacks
  const players: PlayerState[] = input.players.map((p) => {
    let due = 0;
    if (p.id === input.sbId) due = input.sb;
    else if (p.id === input.bbId) due = input.bb + ante;

    const paid = Math.max(0, Math.min(p.stack, due));
    const newStack = p.stack - paid;
    const status: PlayerStatus = paid < due || newStack === 0 ? "allin" : "active";

    return {
      id: p.id,
      stack: newStack,
      status,
    };
  });

  const committed: Record<string, number> = {};
  for (const p of players) committed[p.id] = 0;

  committed[input.sbId] = input.sb;
  committed[input.bbId] = input.bb;

  // Initialize totalCommitted with SB, BB (ante is managed separately for sidepot calculation)
  const totalCommitted: Record<string, number> = {};
  for (const p of players) {
    let total = 0;
    if (p.id === input.sbId) total = input.sb;
    else if (p.id === input.bbId) total = input.bb; // ante excluded from totalCommitted
    totalCommitted[p.id] = total;
  }

  const base: PreflopState = {
    street: "preflop",
    btnId: input.btnId,
    sbId: input.sbId,
    bbId: input.bbId,
    chipUnit,
    potAtStreetStart: input.sb + input.bb + ante,
    lastRaiseSize: input.bb,
    posted: { sb: input.sb, bb: input.bb, ante },
    actorId: null,

    // Betting round completion tracking
    lastAggressorId: input.bbId,
    lastActorId: input.bbId,
    lastToActId: input.bbId,  // Will be updated below

    players,
    committed,
    totalCommitted,
  };

  const first = getFirstPreflopActorId(base);
  const lastActorId = prevActiveIdCircular(base, first) ?? base.bbId;

  // Set lastToActId to the player before first actor (among actionable players only)
  const actionableIds = base.players
    .filter((p) => p.status !== "folded" && p.status !== "allin")
    .map((p) => p.id);
  const lastToActId = actionableIds.length > 0
    ? (() => {
        const idx = actionableIds.indexOf(first);
        if (idx === -1) return base.bbId; // fallback
        return actionableIds[(idx - 1 + actionableIds.length) % actionableIds.length];
      })()
    : base.bbId;

  return { ...base, actorId: first, lastActorId, lastToActId };
}

export function applyAction(state: PreflopState, action: Action): PreflopState {
  const players = state.players.map((p) => ({ ...p }));
  const committed = { ...state.committed };
  const totalCommitted = { ...state.totalCommitted };

  const actor = players.find((p) => p.id === action.actorId);
  if (!actor) throw new Error("actor not found");
  if (actor.status === "folded") throw new Error("actor already folded");
  if (actor.status === "allin") throw new Error("actor already all-in");

  const currentMax = Math.max(...Object.values(committed));
  const actorCommitted = committed[action.actorId] ?? 0;
  const toCall = Math.max(0, currentMax - actorCommitted);

  const baseUpdate = (patch: Partial<PreflopState>): PreflopState => {
    return {
      ...state,
      players,
      committed,
      totalCommitted,
      lastActorId: action.actorId,
      ...patch,
    };
  };

  if (action.type === "fold") {
    actor.status = "folded";

    // If lastToActId points to the folded player, update to previous active player
    let lastToActId = state.lastToActId;
    if (lastToActId === action.actorId) {
      const tmp = { ...state, players, committed } as PreflopState;
      lastToActId = prevActiveIdCircular(tmp, action.actorId);
    }

    return baseUpdate({ lastToActId: lastToActId ?? state.lastToActId });
  }

  if (action.type === "check") {
    if (toCall !== 0) throw new Error("cannot check when toCall > 0");
    return baseUpdate({});
  }

  if (action.type === "call") {
    const paid = Math.max(0, Math.min(actor.stack, toCall));
    actor.stack -= paid;
    committed[action.actorId] = actorCommitted + paid;
    totalCommitted[action.actorId] += paid;
    if (paid < toCall || actor.stack === 0) actor.status = "allin";

    // If caller goes all-in and lastToActId pointed to them, update to previous active player
    let lastToActId = state.lastToActId;
    if (lastToActId === action.actorId && actor.status === "allin") {
      const tmp = { ...state, players, committed } as PreflopState;
      lastToActId = prevActiveIdCircular(tmp, action.actorId);
    }

    return baseUpdate({ lastToActId: lastToActId ?? state.lastToActId });
  }

  if (action.type === "allin") {
    const paid = Math.max(0, actor.stack);
    actor.stack = 0;
    committed[action.actorId] = actorCommitted + paid;
    totalCommitted[action.actorId] += paid;
    actor.status = "allin";

    const newMax = Math.max(...Object.values(committed));

    // If all-in raises the bet, treat as effective raise (update aggressor + lastToActId)
    if (newMax > currentMax) {
      const tmp = { ...state, players, committed } as PreflopState;
      // Set lastToActId to player before all-in among actionable players
      const actionableIds = tmp.players
        .filter((p) => p.status !== "folded" && p.status !== "allin")
        .map((p) => p.id);
      const lastToActId = actionableIds.length > 0
        ? (() => {
            const idx = actionableIds.indexOf(action.actorId);
            if (idx === -1) return prevActiveIdCircular(tmp, action.actorId); // fallback
            return actionableIds[(idx - 1 + actionableIds.length) % actionableIds.length];
          })()
        : prevActiveIdCircular(tmp, action.actorId);
      return baseUpdate({
        lastRaiseSize: newMax - currentMax,
        lastAggressorId: action.actorId,
        lastToActId,
      });
    }

    // Non-raising all-in is equivalent to call
    let lastToActId = state.lastToActId;
    if (lastToActId === action.actorId) {
      const tmp = { ...state, players, committed } as PreflopState;
      lastToActId = prevActiveIdCircular(tmp, action.actorId);
    }

    return baseUpdate({ lastToActId: lastToActId ?? state.lastToActId });
  }

  // raiseTo
  const target = roundToChipUnit(action.amount, state.chipUnit);
  if (!Number.isFinite(target) || target <= currentMax) {
    throw new Error("raiseTo amount must be > current max committed");
  }

  const raiseSize = target - currentMax;

  if (raiseSize < state.lastRaiseSize) {
    throw new Error("raiseTo below minimum raise");
  }

  const due = target - actorCommitted;
  if (actor.stack < due) {
    throw new Error("insufficient stack for raiseTo (use allin)");
  }

  actor.stack -= due;
  committed[action.actorId] = actorCommitted + due;
  totalCommitted[action.actorId] += due;
  if (actor.stack === 0) actor.status = "allin";

  // On raise: update lastAggressor and set lastToActId to player before raiser
  const tmp = { ...state, players, committed } as PreflopState;
  // Set lastToActId to player before raiser among actionable players
  const actionableIds = tmp.players
    .filter((p) => p.status !== "folded" && p.status !== "allin")
    .map((p) => p.id);
  const lastToActId = actionableIds.length > 0
    ? (() => {
        const idx = actionableIds.indexOf(action.actorId);
        if (idx === -1) return prevActiveIdCircular(tmp, action.actorId); // fallback
        return actionableIds[(idx - 1 + actionableIds.length) % actionableIds.length];
      })()
    : prevActiveIdCircular(tmp, action.actorId);

  return baseUpdate({
    lastRaiseSize: raiseSize,
    lastAggressorId: action.actorId,
    lastToActId,
  });
}

/**
 * IMPORTANT:
 * - completion is NOT just "everyone toCall=0".
 * - must wait until lastToActId has acted (lastActorId === lastToActId).
 * - lastToActId is updated when raise/allin occurs to point to the raiser's previous actionable player.
 *
 * This function assumes state.actorId is already set to "next actor".
 */
export function isBettingRoundComplete(state: PreflopState): boolean {
  // Already complete if actorId is null
  if (state.actorId === null) return true;

  const toCall = deriveToCallMap(state);

  // Check if all actionable players have matched the current bet
  for (const p of state.players) {
    if (p.status === "folded") continue;
    if (p.status === "allin") continue;
    if ((toCall[p.id] ?? 0) !== 0) return false;
  }

  // If last actor folded/went all-in, betting round is complete
  const lastActor = state.players.find(p => p.id === state.lastActorId);
  if (lastActor && (lastActor.status === "folded" || lastActor.status === "allin")) {
    return true;
  }

  // Unified completion condition: lastActorId === lastToActId
  const lastToAct = state.lastToActId;
  if (!lastToAct) return false;
  return state.lastActorId === lastToAct;
}

export function getNextActorId(state: PreflopState, currentActorId: string): string | null {
  const ids = state.players.map((p) => p.id);
  let next = nextIdCircular(ids, currentActorId);

  for (let i = 0; i < ids.length; i++) {
    const p = state.players.find((x) => x.id === next)!;
    if (p.status !== "folded" && p.status !== "allin") return next;
    next = nextIdCircular(ids, next);
  }
  return null;
}

export function applyActionAndAdvance(state: PreflopState, action: Action): PreflopState {
  if (state.actorId !== null && action.actorId !== state.actorId) {
    throw new Error("action actorId does not match current actorId");
  }

  const after = applyAction(state, action);

  // Determine next actor first (same pattern as postflop)
  const next = getNextActorId(after, action.actorId);
  const withNext: PreflopState = { ...after, actorId: next };

  if (isBettingRoundComplete(withNext)) {
    return { ...withNext, actorId: null };
  }

  return withNext;
}

/* =========================
   BUTTON / POSITION
========================= */

export function advanceButton(input: {
  players: { id: string }[];
  btnId: string;
}): string {
  const ids = input.players.map((p) => p.id);
  const idx = ids.indexOf(input.btnId);
  if (idx === -1) throw new Error("btnId not in players");
  return ids[(idx + 1) % ids.length];
}

export function startNextHand(input: {
  players: { id: string; stack: number }[];
  btnId: string;
  sb: number;
  bb: number;
  ante?: number;
  chipUnit?: number;
}): PreflopState {
  const ante = input.ante ?? 0;
  const chipUnit = input.chipUnit ?? 1;

  const nextBtnId = advanceButton({ players: input.players, btnId: input.btnId });
  const ids = input.players.map((p) => p.id);

  const sbId = (() => {
    const idx = ids.indexOf(nextBtnId);
    if (idx === -1) throw new Error("btnId not in players");
    return ids[(idx + 1) % ids.length];
  })();

  const bbId = (() => {
    const idx = ids.indexOf(sbId);
    return ids[(idx + 1) % ids.length];
  })();

  const players = input.players.map((p) => ({ id: p.id, stack: p.stack, status: "active" as PlayerStatus }));

  // Apply forced bets to stacks (BB pays BB + ante; ante is single)
  for (const p of players) {
    let due = 0;
    if (p.id === sbId) due = input.sb;
    else if (p.id === bbId) due = input.bb + ante;

    if (due > 0) {
      const paid = Math.max(0, Math.min(p.stack, due));
      p.stack -= paid;
      if (paid < due) p.status = "allin";
    }
  }

  const committed: Record<string, number> = {};
  for (const p of players) committed[p.id] = 0;
  committed[sbId] = input.sb;
  committed[bbId] = input.bb;

  // Initialize totalCommitted with SB, BB (ante is managed separately for sidepot calculation)
  const totalCommitted: Record<string, number> = {};
  for (const p of players) {
    let total = 0;
    if (p.id === sbId) total = input.sb;
    else if (p.id === bbId) total = input.bb; // ante excluded from totalCommitted
    totalCommitted[p.id] = total;
  }

  const base: PreflopState = {
    street: "preflop",
    btnId: nextBtnId,
    sbId,
    bbId,
    chipUnit,
    potAtStreetStart: input.sb + input.bb + ante,
    lastRaiseSize: input.bb,
    posted: { sb: input.sb, bb: input.bb, ante },
    actorId: null,
    lastAggressorId: bbId,
    lastActorId: bbId,
    lastToActId: bbId,
    players,
    committed,
    totalCommitted,
  };

  const first = getFirstPreflopActorId(base);
  const lastActorId = prevActiveIdCircular(base, first) ?? bbId;

  return { ...base, actorId: first, lastActorId };
}

/* =========================
   STREET TRANSITION (preflop -> flop_select -> flop)
========================= */

export type FlopSelectState = {
  street: "flop_select";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;
  pot: number;
  ante: number; // Carried forward for sidepot calculation
  players: PlayerState[];
  totalCommitted: Record<string, number>;
};

export type FlopState = {
  street: "flop";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;

  participants: string[];

  potAtStreetStart: number;
  pot: number;
  ante: number; // Carried forward for sidepot calculation
  board: [string, string, string];

  lastRaiseSize: number;
  actorId: string | null;

  // postflop "one-lap" tracking
  lastAggressorId: string | null;
  lastActorId: string | null;
  lastToActId: string | null;

  players: PlayerState[];
  committed: Record<string, number>;
  totalCommitted: Record<string, number>; // Hand-wide cumulative committed
};

function sumCommitted(map: Record<string, number>): number {
  return Object.values(map).reduce((a, b) => a + b, 0);
}

// committed only tracks SB/BB and action amounts; ante isn't committed, so compute pot = potAtStreetStart + extra committed beyond posted SB/BB
function computeTotalPotFromPreflop(state: PreflopState): number {
  const sumC = sumCommitted(state.committed);
  const posted = state.posted.sb + state.posted.bb;
  const extra = Math.max(0, sumC - posted);
  return state.potAtStreetStart + extra;
}

export function preflopToFlopSelect(state: PreflopState): FlopSelectState {
  if (!isBettingRoundComplete(state)) {
    throw new Error("cannot advance: preflop not complete");
  }
  const pot = computeTotalPotFromPreflop(state);

  return {
    street: "flop_select",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,
    pot,
    ante: state.posted.ante,
    players: state.players.map((p) => ({ ...p })),
    totalCommitted: { ...state.totalCommitted },
  };
}

function firstPostflopActorId(players: PlayerState[], sbId: string): string | null {
  const ids = players.map((p) => p.id);
  let cur = sbId;

  for (let i = 0; i < ids.length; i++) {
    const p = players.find((x) => x.id === cur);
    if (!p) throw new Error("sbId not in players");
    if (p.status !== "folded" && p.status !== "allin") return cur;
    cur = nextIdCircular(ids, cur);
  }
  return null;
}

export function selectFlopCards(state: FlopSelectState, board: [string, string, string]): FlopState {
  const committed: Record<string, number> = {};
  for (const p of state.players) committed[p.id] = 0;

  const actorId = firstPostflopActorId(state.players, state.sbId);

  const participants = state.players
    .filter((p) => p.status !== "folded")
    .map((p) => p.id);

  // lastToActId for "no bet" case: player just before first actor (among actionable players only)
  const actionableIds = state.players
    .filter((p) => p.status !== "folded" && p.status !== "allin")
    .map((p) => p.id);
  const lastToActId = actorId && actionableIds.length > 0
    ? (() => {
        const idx = actionableIds.indexOf(actorId);
        return actionableIds[(idx - 1 + actionableIds.length) % actionableIds.length];
      })()
    : null;

  return {
    street: "flop",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,
    participants,
    potAtStreetStart: state.pot,
    pot: state.pot,
    ante: state.ante,
    board,
    lastRaiseSize: 0,
    actorId,
    lastAggressorId: null,
    lastActorId: lastToActId,
    lastToActId,
    players: state.players.map((p) => ({ ...p })),
    committed,
    totalCommitted: { ...state.totalCommitted },
  };
}

/* =========================
   TURN / RIVER SELECT + STATES
========================= */

export type TurnSelectState = {
  street: "turn_select";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;
  pot: number;
  ante: number; // Carried forward for sidepot calculation
  players: PlayerState[];
  board: [string, string, string];
  participants: string[];
  totalCommitted: Record<string, number>;
};

export type TurnState = {
  street: "turn";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;

  participants: string[];

  potAtStreetStart: number;
  pot: number;
  ante: number; // Carried forward for sidepot calculation
  board: [string, string, string, string];

  lastRaiseSize: number;
  actorId: string | null;

  lastAggressorId: string | null;
  lastActorId: string | null;
  lastToActId: string | null;

  players: PlayerState[];
  committed: Record<string, number>;
  totalCommitted: Record<string, number>;
};

export type RiverSelectState = {
  street: "river_select";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;
  pot: number;
  ante: number; // Carried forward for sidepot calculation
  players: PlayerState[];
  board: [string, string, string, string];
  participants: string[];
  totalCommitted: Record<string, number>;
};

export type RiverState = {
  street: "river";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;

  participants: string[];

  potAtStreetStart: number;
  pot: number;
  ante: number; // Carried forward for sidepot calculation
  board: [string, string, string, string, string];

  lastRaiseSize: number;
  actorId: string | null;

  lastAggressorId: string | null;
  lastActorId: string | null;
  lastToActId: string | null;

  players: PlayerState[];
  committed: Record<string, number>;
  totalCommitted: Record<string, number>; // Hand-wide cumulative committed
};

export function flopToTurnSelect(state: FlopState): TurnSelectState {
  if (state.actorId !== null) throw new Error("cannot advance: flop betting not complete");
  return {
    street: "turn_select",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,
    pot: state.pot,
    ante: state.ante,
    players: state.players.map((p) => ({ ...p })),
    board: state.board,
    participants: [...state.participants],
    totalCommitted: { ...state.totalCommitted },
  };
}

export function selectTurnCard(state: TurnSelectState, card: string): TurnState {
  const committed: Record<string, number> = {};
  for (const p of state.players) committed[p.id] = 0;

  const actorId = firstPostflopActorId(state.players, state.sbId);

  // lastToActId for "no bet" case: player just before first actor (among actionable players only)
  const actionableIds = state.players
    .filter((p) => p.status !== "folded" && p.status !== "allin")
    .map((p) => p.id);
  const lastToActId = actorId && actionableIds.length > 0
    ? (() => {
        const idx = actionableIds.indexOf(actorId);
        return actionableIds[(idx - 1 + actionableIds.length) % actionableIds.length];
      })()
    : null;

  return {
    street: "turn",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,

    participants: [...state.participants],

    potAtStreetStart: state.pot,
    pot: state.pot,
    ante: state.ante,
    board: [state.board[0], state.board[1], state.board[2], card],

    lastRaiseSize: 0,
    actorId,

    lastAggressorId: null,
    lastActorId: lastToActId,
    lastToActId,

    players: state.players.map((p) => ({ ...p })),
    committed,
    totalCommitted: { ...state.totalCommitted },
  };
}

export function turnToRiverSelect(state: TurnState): RiverSelectState {
  if (state.actorId !== null) throw new Error("cannot advance: turn betting not complete");
  return {
    street: "river_select",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,
    pot: state.pot,
    ante: state.ante,
    players: state.players.map((p) => ({ ...p })),
    board: state.board,
    participants: [...state.participants],
    totalCommitted: { ...state.totalCommitted },
  };
}

export function selectRiverCard(state: RiverSelectState, card: string): RiverState {
  const committed: Record<string, number> = {};
  for (const p of state.players) committed[p.id] = 0;

  const actorId = firstPostflopActorId(state.players, state.sbId);

  // lastToActId for "no bet" case: player just before first actor (among actionable players only)
  const actionableIds = state.players
    .filter((p) => p.status !== "folded" && p.status !== "allin")
    .map((p) => p.id);
  const lastToActId = actorId && actionableIds.length > 0
    ? (() => {
        const idx = actionableIds.indexOf(actorId);
        return actionableIds[(idx - 1 + actionableIds.length) % actionableIds.length];
      })()
    : null;

  return {
    street: "river",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,

    participants: [...state.participants],

    potAtStreetStart: state.pot,
    pot: state.pot,
    ante: state.ante,
    board: [state.board[0], state.board[1], state.board[2], state.board[3], card],

    lastRaiseSize: 0,
    actorId,

    lastAggressorId: null,
    lastActorId: lastToActId,
    lastToActId,

    players: state.players.map((p) => ({ ...p })),
    committed,
    totalCommitted: { ...state.totalCommitted },
  };
}

/* =========================
   POSTFLOP BETTING (shared for flop/turn/river)
========================= */

export type PostflopState = FlopState | TurnState | RiverState;

export type PostflopAction =
  | { type: "fold"; actorId: string }
  | { type: "check"; actorId: string }
  | { type: "call"; actorId: string }
  | { type: "betTo"; actorId: string; amount: number }
  | { type: "raiseTo"; actorId: string; amount: number }
  | { type: "allin"; actorId: string };

function currentMaxCommittedPostflop(state: PostflopState): number {
  return Math.max(...state.participants.map((id) => state.committed[id] ?? 0));
}

function deriveToCallMapPostflop(state: PostflopState): Record<string, number> {
  const maxC = currentMaxCommittedPostflop(state);
  const toCall: Record<string, number> = {};
  for (const id of state.participants) {
    const p = state.players.find((x) => x.id === id)!;
    if (p.status === "folded") {
      toCall[id] = 0;
      continue;
    }
    toCall[id] = Math.max(0, maxC - (state.committed[id] ?? 0));
  }
  return toCall;
}

function isHandOverPostflop(state: PostflopState): boolean {
  const alive = state.participants.filter((id) => {
    const p = state.players.find((x) => x.id === id);
    return p && p.status !== "folded";
  });
  return alive.length <= 1;
}

function isBettingRoundCompletePostflop(state: PostflopState): boolean {
  if (isHandOverPostflop(state)) return true;

  const maxC = currentMaxCommittedPostflop(state);

  // No bet yet: one-lap completion
  if (maxC === 0) {
    // Use lastToActId (set at street start) for both HU and multiway
    // lastToActId is now computed from actionable players only, so it handles fold/allin correctly
    return !!state.lastToActId && state.lastActorId === state.lastToActId;
  }

  // Bet exists: check if all actionable players have matched the bet
  const toCall = deriveToCallMapPostflop(state);
  const allMatched = state.players.every((p) => {
    if (p.status === "folded" || p.status === "allin") return true;
    return (toCall[p.id] ?? 0) === 0;
  });

  if (!allMatched) return false;

  // All actionable players have matched. Now check completion conditions:
  if (state.lastAggressorId) {
    const aggressor = state.players.find((p) => p.id === state.lastAggressorId);
    // If aggressor is allin, betting is complete (no one can raise against them)
    if (aggressor?.status === "allin") {
      return true;
    }
    // If aggressor is still active, complete when action returns to them
    if (state.actorId === state.lastAggressorId) {
      return true;
    }
  }

  return false;
}

function getNextActorIdPostflop(state: PostflopState, currentActorId: string): string | null {
  const ids = state.players.map((p) => p.id);
  let next = nextIdCircular(ids, currentActorId);

  for (let i = 0; i < ids.length; i++) {
    const p = state.players.find((x) => x.id === next)!;
    const isParticipant = state.participants.includes(next);
    if (isParticipant && p.status !== "folded" && p.status !== "allin") return next;
    next = nextIdCircular(ids, next);
  }
  return null;
}

// Generic keeps the concrete street type (FlopState/TurnState/RiverState)
export function applyPostflopAction<S extends PostflopState>(state: S, action: PostflopAction): S {
  const players = state.players.map((p) => ({ ...p }));
  const committed = { ...state.committed };
  const totalCommitted = { ...state.totalCommitted };

  const actor = players.find((p) => p.id === action.actorId);
  if (!actor) throw new Error("actor not found");
  if (actor.status === "folded") throw new Error("actor already folded");
  if (actor.status === "allin") throw new Error("actor already all-in");

  const currentMax = Math.max(...Object.values(committed));
  const actorCommitted = committed[action.actorId] ?? 0;
  const toCall = Math.max(0, currentMax - actorCommitted);

  if (action.type === "fold") {
    actor.status = "folded";
    return { ...state, players, committed, totalCommitted, lastActorId: action.actorId } as S;
  }

  if (action.type === "check") {
    if (toCall !== 0) throw new Error("cannot check when toCall > 0");
    return { ...state, players, committed, totalCommitted, lastActorId: action.actorId } as S;
  }

  if (action.type === "call") {
    const paid = Math.max(0, Math.min(actor.stack, toCall));
    actor.stack -= paid;
    committed[action.actorId] = actorCommitted + paid;
    totalCommitted[action.actorId] += paid;
    if (paid < toCall || actor.stack === 0) actor.status = "allin";
    return {
      ...state,
      players,
      committed,
      totalCommitted,
      pot: state.pot + paid,
      lastActorId: action.actorId,
    } as S;
  }

  if (action.type === "allin") {
    const paid = Math.max(0, actor.stack);
    actor.stack = 0;
    committed[action.actorId] = actorCommitted + paid;
    totalCommitted[action.actorId] += paid;
    actor.status = "allin";

    const newMax = Math.max(...Object.values(committed));
    const lastRaiseSize =
      newMax > currentMax ? Math.max(0, newMax - currentMax) : state.lastRaiseSize;

    // all-in can be aggressor if it increases max
    const lastAggressorId = newMax > currentMax ? action.actorId : state.lastAggressorId;

    return {
      ...state,
      players,
      committed,
      totalCommitted,
      pot: state.pot + paid,
      lastRaiseSize,
      lastAggressorId,
      lastActorId: action.actorId,
    } as S;
  }

  if (action.type === "betTo") {
    if (currentMax !== 0) throw new Error("betTo only allowed when no bet yet (maxCommitted=0)");
    const target = roundToChipUnit(action.amount, state.chipUnit);
    if (!Number.isFinite(target) || target <= 0) throw new Error("invalid betTo amount");
    if (actor.stack < target) throw new Error("insufficient stack for betTo (use allin)");

    actor.stack -= target;
    committed[action.actorId] = target;
    totalCommitted[action.actorId] += target;
    if (actor.stack === 0) actor.status = "allin";

    return {
      ...state,
      players,
      committed,
      totalCommitted,
      pot: state.pot + target,
      lastRaiseSize: target,
      lastAggressorId: action.actorId,
      lastActorId: action.actorId,
    } as S;
  }

  // raiseTo
  const target = roundToChipUnit(action.amount, state.chipUnit);
  if (!Number.isFinite(target) || target <= currentMax) throw new Error("raiseTo must be > current max committed");

  const raiseSize = target - currentMax;
  if (state.lastRaiseSize > 0 && raiseSize < state.lastRaiseSize) {
    throw new Error("raiseTo below minimum raise");
  }

  const due = target - actorCommitted;
  if (actor.stack < due) throw new Error("insufficient stack for raiseTo (use allin)");

  actor.stack -= due;
  committed[action.actorId] = actorCommitted + due;
  totalCommitted[action.actorId] += due;
  if (actor.stack === 0) actor.status = "allin";

  return {
    ...state,
    players,
    committed,
    totalCommitted,
    pot: state.pot + due,
    lastRaiseSize: raiseSize,
    lastAggressorId: action.actorId,
    lastActorId: action.actorId,
  } as S;
}

export function applyPostflopActionAndAdvance<S extends PostflopState>(state: S, action: PostflopAction): S {
  if (state.actorId !== null && action.actorId !== state.actorId) {
    throw new Error("action actorId does not match current actorId");
  }

  const after = applyPostflopAction(state, action);

  if (isHandOverPostflop(after)) {
    return { ...after, actorId: null } as S;
  }

  // compute next actor first (so completion can use actorId if needed)
  const next = getNextActorIdPostflop(after, action.actorId);

  // If no next actor (all remaining players are folded/allin), betting round is complete
  if (next === null) {
    return { ...after, actorId: null } as S;
  }

  const withNext = { ...after, actorId: next } as S;

  if (isBettingRoundCompletePostflop(withNext)) {
    return { ...withNext, actorId: null } as S;
  }

  return withNext;
}

/* =========================
   SHOWDOWN TRANSITIONS
========================= */

export function toShowdown(
  state: PreflopState | FlopState | TurnState | RiverState
): ShowdownState {
  const lastStreet = state.street as "preflop" | "flop" | "turn" | "river";

  let pot: number;
  let board: ShowdownState["board"];
  let participants: string[];

  if (state.street === "preflop") {
    // Compute total pot from preflop
    const sumC = Object.values(state.committed).reduce((a, b) => a + b, 0);
    const posted = state.posted.sb + state.posted.bb;
    const extra = Math.max(0, sumC - posted);
    pot = state.potAtStreetStart + extra;
    board = undefined;
    participants = state.players
      .filter((p) => p.status !== "folded")
      .map((p) => p.id);
  } else {
    // Postflop states (flop/turn/river)
    pot = state.pot;
    board = state.board;
    // Filter out folded players from participants
    participants = state.participants.filter((id) => {
      const p = state.players.find((x) => x.id === id);
      return p && p.status !== "folded";
    });
  }

  // Generate pots from totalCommitted
  const potsInput = state.players.map((p) => ({
    id: p.id,
    committed: state.totalCommitted[p.id] ?? 0,
    status: p.status,
  }));
  const rawPots = buildPotsFromCommitted(potsInput);

  // Merge pots with the same eligiblePlayerIds (e.g., when a player folds, their contribution
  // should not create a separate pot if the remaining eligible players are the same)
  const mergedPots: Pot[] = [];
  for (const pot of rawPots) {
    const eligibleKey = [...pot.eligiblePlayerIds].sort().join(",");
    const existing = mergedPots.find(
      (p) => [...p.eligiblePlayerIds].sort().join(",") === eligibleKey
    );
    if (existing) {
      existing.amount += pot.amount;
      // Merge contributorPlayerIds (union)
      for (const id of pot.contributorPlayerIds) {
        if (!existing.contributorPlayerIds.includes(id)) {
          existing.contributorPlayerIds.push(id);
        }
      }
    } else {
      mergedPots.push({ ...pot, contributorPlayerIds: [...pot.contributorPlayerIds] });
    }
  }

  // Copy players for potential stack adjustments
  const adjustedPlayers = state.players.map((p) => ({ ...p }));

  // Return uncalled bets: if a pot has only 1 eligible player, return it to their stack
  // This happens when one player bet/raised more than others could match
  const finalPots: Pot[] = [];
  for (const pot of mergedPots) {
    if (pot.eligiblePlayerIds.length === 1) {
      // Only one player is eligible for this pot, return it to their stack
      const playerId = pot.eligiblePlayerIds[0];
      const player = adjustedPlayers.find((p) => p.id === playerId);
      if (player) {
        player.stack += pot.amount;
      }
      // Don't add this pot to finalPots
    } else {
      finalPots.push(pot);
    }
  }
  const pots = finalPots;

  // Add ante to main pot (ante is managed separately from totalCommitted)
  const ante = state.street === "preflop" ? state.posted.ante : state.ante;
  if (ante > 0 && pots.length > 0) {
    pots[0].amount += ante;
  }

  return {
    street: "showdown",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,
    pot,
    pots,
    board,
    players: adjustedPlayers,
    participants,
    lastStreet,
  };
}


