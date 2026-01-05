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
    .map((x) => Math.round(x * 10) / 10)
    .filter((x) => Number.isFinite(x) && x >= 1)
    .slice(0, 5);
}

export function normalizeBetPercents(input: number[]): number[] {
  return input
    .map((x) => Math.round(x))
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
  btnId: string;
  sbId: string;
  bbId: string;

  chipUnit: number;

  potAtStreetStart: number;
  lastRaiseSize: number;

  posted: { sb: number; bb: number; ante: number };

  actorId: string | null;

  players: PlayerState[];
  committed: Record<string, number>;
};

export function nextIdCircular(ids: string[], fromId: string): string {
  const idx = ids.indexOf(fromId);
  if (idx === -1) throw new Error("id not in list");
  return ids[(idx + 1) % ids.length];
}

export function getFirstPreflopActorId(state: PreflopState): string {
  const ids = state.players.map((p) => p.id);
  return nextIdCircular(ids, state.bbId);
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
  const committed: Record<string, number> = {};
  for (const p of input.players) committed[p.id] = 0;

  committed[input.sbId] = input.sb;
  committed[input.bbId] = input.bb;

  const ante = input.ante ?? 0;
  const chipUnit = input.chipUnit ?? 1;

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
    players: input.players.map((p) => ({ ...p, status: "active" })),
    committed,
  };

  return { ...base, actorId: getFirstPreflopActorId(base) };
}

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
    const paid = Math.max(0, Math.min(actor.stack, toCall));
    actor.stack -= paid;
    committed[action.actorId] = actorCommitted + paid;
    if (paid < toCall) actor.status = "allin";
    return { ...state, players, committed };
  }

  if (action.type === "allin") {
    const paid = Math.max(0, actor.stack);
    actor.stack = 0;
    committed[action.actorId] = actorCommitted + paid;
    actor.status = "allin";

    const newMax = Math.max(...Object.values(committed));
    if (newMax > currentMax) {
      return { ...state, players, committed, lastRaiseSize: newMax - currentMax };
    }
    return { ...state, players, committed };
  }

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

  return { ...state, players, committed, lastRaiseSize: raiseSize };
}

export function isBettingRoundComplete(state: PreflopState): boolean {
  const toCall = deriveToCallMap(state);
  for (const p of state.players) {
    if (p.status === "folded") continue;
    if (p.status === "allin") continue;
    if (toCall[p.id] !== 0) return false;
  }
  return true;
}

export function getNextActorId(state: PreflopState, currentActorId: string): string | null {
  if (isBettingRoundComplete(state)) return null;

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

  if (isBettingRoundComplete(after)) {
    return { ...after, actorId: null };
  }

  const next = getNextActorId(after, action.actorId);
  return { ...after, actorId: next };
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

  const players = input.players.map((p) => ({ ...p, status: "active" as const }));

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
    players,
    committed,
  };

  return { ...base, actorId: getFirstPreflopActorId(base) };
}

/* =========================
   STREET TRANSITION (preflop -> flop)
========================= */

export type FlopSelectState = {
  street: "flop_select";
  btnId: string;
  sbId: string;
  bbId: string;
  chipUnit: number;
  pot: number;
  players: PlayerState[];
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
  board: [string, string, string];

  lastRaiseSize: number;
  actorId: string | null;

  // postflop "one-lap" tracking
  lastAggressorId: string | null;
  lastActorId: string | null;
  lastToActId: string | null;

  players: PlayerState[];
  committed: Record<string, number>;
};

function sumCommitted(map: Record<string, number>): number {
  return Object.values(map).reduce((a, b) => a + b, 0);
}

function computeTotalPotFromPreflop(state: PreflopState): number {
  const sumC = sumCommitted(state.committed);
  const posted = state.posted.sb + state.posted.bb; // ante not in committed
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
    players: state.players.map((p) => ({ ...p })),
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

  // lastToActId for "no bet" case: player just before first actor in seat order
  const ids = state.players.map(p => p.id);
  const lastToActId = actorId ? (() => {
    const idx = ids.indexOf(actorId);
    return ids[(idx - 1 + ids.length) % ids.length];
  })() : null;

  return {
    street: "flop",
    btnId: state.btnId,
    sbId: state.sbId,
    bbId: state.bbId,
    chipUnit: state.chipUnit,
    participants,
    potAtStreetStart: state.pot,
    pot: state.pot,
    board,
    lastRaiseSize: 0,
    actorId,
    lastAggressorId: null,
    lastActorId: lastToActId,
    lastToActId: lastToActId,
    // important: enables check/check lap completion
    players: state.players.map((p) => ({ ...p })),
    committed,
  };
}

/* =========================
   POSTFLOP BETTING (shared)
========================= */

export type PostflopAction =
  | { type: "fold"; actorId: string }
  | { type: "check"; actorId: string }
  | { type: "call"; actorId: string }
  | { type: "betTo"; actorId: string; amount: number }
  | { type: "raiseTo"; actorId: string; amount: number }
  | { type: "allin"; actorId: string };

function getLastToActId(state: FlopState): string | null { return state.lastToActId; }

function currentMaxCommittedPostflop(state: FlopState): number {
  return Math.max(...state.participants.map((id) => state.committed[id] ?? 0));
}

function deriveToCallMapPostflop(state: FlopState): Record<string, number> {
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

function isHandOverPostflop(state: FlopState): boolean {
  const alive = state.participants.filter((id) => {
    const p = state.players.find((x) => x.id === id);
    return p && p.status !== "folded";
  });
  return alive.length <= 1;
}


function isBettingRoundCompletePostflop(state: FlopState): boolean {
  if (isHandOverPostflop(state)) return true;

  const maxC = currentMaxCommittedPostflop(state);

    // No bet yet: HU shortcut
  if (maxC === 0) {
    // Heads-up: SB checks -> BB acts; BB checks ends the round.
    if (state.participants.length === 2) {
      return state.lastActorId === state.bbId;
    }
    // Multiway: fallback to lastToActId (set at street start)
    const lastToAct = state.lastToActId;
    return !!lastToAct && state.lastActorId === lastToAct;
  }

  // Bet exists: complete when action returns to last aggressor (and everyone has responded)
  if (state.lastAggressorId && state.actorId === state.lastAggressorId) return true;

  const toCall = deriveToCallMapPostflop(state);
  for (const id of state.participants) {
    const p = state.players.find((x) => x.id === id)!;
    if (p.status === "folded") continue;
    if (p.status === "allin") continue;
    if ((toCall[id] ?? 0) !== 0) return false;
  }
  return false;
}

function getNextActorIdPostflop(state: FlopState, currentActorId: string): string | null {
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

export function applyPostflopAction(state: FlopState, action: PostflopAction): FlopState {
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
    return { ...state, players, committed, lastActorId: action.actorId };
  }

  if (action.type === "check") {
    if (toCall !== 0) throw new Error("cannot check when toCall > 0");
    return { ...state, players, committed, lastActorId: action.actorId };
  }

  if (action.type === "call") {
    const paid = Math.max(0, Math.min(actor.stack, toCall));
    actor.stack -= paid;
    committed[action.actorId] = actorCommitted + paid;
    if (paid < toCall) actor.status = "allin";
    return { ...state, players, committed, pot: state.pot + paid, lastActorId: action.actorId };
  }

  if (action.type === "allin") {
    const paid = Math.max(0, actor.stack);
    actor.stack = 0;
    committed[action.actorId] = actorCommitted + paid;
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
      pot: state.pot + paid,
      lastRaiseSize,
      lastAggressorId,
      lastActorId: action.actorId,
    };
  }

  if (action.type === "betTo") {
    if (currentMax !== 0) throw new Error("betTo only allowed when no bet yet (maxCommitted=0)");
    const target = roundToChipUnit(action.amount, state.chipUnit);
    if (!Number.isFinite(target) || target <= 0) throw new Error("invalid betTo amount");
    if (actor.stack < target) throw new Error("insufficient stack for betTo (use allin)");

    actor.stack -= target;
    committed[action.actorId] = target;

    return {
      ...state,
      players,
      committed,
      pot: state.pot + target,
      lastRaiseSize: target,
      lastAggressorId: action.actorId,
      lastActorId: action.actorId,
    };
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

  return {
    ...state,
    players,
    committed,
    pot: state.pot + due,
    lastRaiseSize: raiseSize,
    lastAggressorId: action.actorId,
    lastActorId: action.actorId,
  };
}

export function applyPostflopActionAndAdvance(state: FlopState, action: PostflopAction): FlopState {
  if (state.actorId !== null && action.actorId !== state.actorId) {
    throw new Error("action actorId does not match current actorId");
  }

  const after = applyPostflopAction(state, action);

  if (isHandOverPostflop(after)) {
    return { ...after, actorId: null };
  }

  // compute next actor first (so completion can use actorId if needed)
  const next = getNextActorIdPostflop(after, action.actorId);
  const withNext = { ...after, actorId: next };

  if (isBettingRoundCompletePostflop(withNext)) {
    return { ...withNext, actorId: null };
  }

  return withNext;
}




