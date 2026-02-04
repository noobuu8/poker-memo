import { describe, it, expect } from "vitest";
import { buildPotsFromCommitted, Pot } from "../sidepot";

describe("buildPotsFromCommitted", () => {
  it("builds single pot when all players commit equally", () => {
    const players = [
      { id: "A", committed: 100 },
      { id: "B", committed: 100 },
      { id: "C", committed: 100 },
    ];

    const pots = buildPotsFromCommitted(players);

    expect(pots).toHaveLength(1);
    expect(pots[0].amount).toBe(300);
    expect(pots[0].eligiblePlayerIds.sort()).toEqual(["A", "B", "C"]);
    expect(pots[0].contributorPlayerIds.sort()).toEqual(["A", "B", "C"]);
  });

  it("builds multiple pots with different committed amounts", () => {
    const players = [
      { id: "A", committed: 100, status: "allin" as const },
      { id: "B", committed: 300, status: "active" as const },
      { id: "C", committed: 200, status: "active" as const },
    ];

    const pots = buildPotsFromCommitted(players);

    expect(pots).toHaveLength(3);
    expect(pots[0]).toEqual({
      amount: 300,
      eligiblePlayerIds: expect.arrayContaining(["A", "B", "C"]),
      contributorPlayerIds: expect.arrayContaining(["A", "B", "C"]),
    });
    expect(pots[1]).toEqual({
      amount: 200,
      eligiblePlayerIds: expect.arrayContaining(["B", "C"]),
      contributorPlayerIds: expect.arrayContaining(["B", "C"]),
    });
    expect(pots[2]).toEqual({
      amount: 100,
      eligiblePlayerIds: ["B"],
      contributorPlayerIds: ["B"],
    });
  });

  it("folded players: in contributor but NOT in eligible", () => {
    const players = [
      { id: "A", committed: 100, status: "folded" as const },
      { id: "B", committed: 200, status: "active" as const },
    ];

    const pots = buildPotsFromCommitted(players);

    // Pot 1: A+B contribute 100 each
    expect(pots[0].amount).toBe(200);
    expect(pots[0].contributorPlayerIds.sort()).toEqual(["A", "B"]);
    expect(pots[0].eligiblePlayerIds).toEqual(["B"]); // A is folded, not eligible

    // Pot 2: B contributes remaining 100
    expect(pots[1].amount).toBe(100);
    expect(pots[1].contributorPlayerIds).toEqual(["B"]);
    expect(pots[1].eligiblePlayerIds).toEqual(["B"]);
  });

  it("returns empty array for empty input", () => {
    expect(buildPotsFromCommitted([])).toEqual([]);
  });

  it("excludes players with 0 committed", () => {
    const players = [
      { id: "A", committed: 0 },
      { id: "B", committed: 100 },
    ];

    const pots = buildPotsFromCommitted(players);

    expect(pots).toHaveLength(1);
    expect(pots[0].amount).toBe(100);
    expect(pots[0].eligiblePlayerIds).toEqual(["B"]);
    expect(pots[0].contributorPlayerIds).toEqual(["B"]);
  });

  it("all folded: contributor has all, eligible is empty", () => {
    const players = [
      { id: "A", committed: 100, status: "folded" as const },
      { id: "B", committed: 100, status: "folded" as const },
    ];

    const pots = buildPotsFromCommitted(players);

    expect(pots).toHaveLength(1);
    expect(pots[0].amount).toBe(200);
    expect(pots[0].contributorPlayerIds.sort()).toEqual(["A", "B"]);
    expect(pots[0].eligiblePlayerIds).toEqual([]); // All folded
  });
});
