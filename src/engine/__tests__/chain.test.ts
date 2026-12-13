import { describe, expect, it } from "vitest";
import { canPlace, getLegalEnds, getOpenEnds, orientTile, placeTile } from "../chain";
import { makeTile } from "./helpers";
import type { PlacedTile } from "../types";

// Open ends: left = 2 neutral, right = 5 frost.
const chain: PlacedTile[] = [
  { tileId: "t1", left: { pips: 2, element: "neutral" }, right: { pips: 3, element: "fire" } },
  { tileId: "t2", left: { pips: 3, element: "fire" }, right: { pips: 5, element: "frost" } },
];

describe("chain placement", () => {
  it("allows any tile on an empty chain", () => {
    const tile = makeTile("x", 0, "neutral", 6, "void");
    expect(canPlace([], tile, "left")).toBe(true);
    expect(canPlace([], tile, "right")).toBe(true);
    expect(getLegalEnds([], tile)).toEqual(["left", "right"]);
  });

  it("allows a matching tile on the right end", () => {
    const tile = makeTile("x", 5, "neutral", 1, "neutral");
    expect(canPlace(chain, tile, "right")).toBe(true);
    expect(getLegalEnds(chain, tile)).toEqual(["right"]);
  });

  it("rejects a non-matching tile on the right end", () => {
    const tile = makeTile("x", 4, "neutral", 1, "neutral");
    expect(canPlace(chain, tile, "right")).toBe(false);
    expect(orientTile(chain, tile, "right")).toBeNull();
  });

  it("allows a matching tile on the left end", () => {
    const tile = makeTile("x", 1, "neutral", 2, "neutral");
    expect(canPlace(chain, tile, "left")).toBe(true);
    expect(getLegalEnds(chain, tile)).toEqual(["left"]);
  });

  it("rejects a non-matching tile on the left end", () => {
    const tile = makeTile("x", 1, "neutral", 4, "neutral");
    expect(canPlace(chain, tile, "left")).toBe(false);
    expect(orientTile(chain, tile, "left")).toBeNull();
  });

  it("allows a tile matching both ends", () => {
    const tile = makeTile("x", 2, "neutral", 5, "neutral");
    expect(getLegalEnds(chain, tile)).toEqual(["left", "right"]);
  });

  it("allows doubles on a matching end", () => {
    const dbl = makeTile("x", 5, "fire", 5, "frost");
    expect(canPlace(chain, dbl, "right")).toBe(true);
    const placed = orientTile(chain, dbl, "right");
    expect(placed).not.toBeNull();
    expect(placed?.left.pips).toBe(5);
    expect(placed?.right.pips).toBe(5);
  });

  it("auto-orients so the matching half touches (right end)", () => {
    // Tile [1, 5]: the b half (5) must touch the right open end (5).
    const tile = makeTile("x", 1, "neutral", 5, "arcane");
    const placed = orientTile(chain, tile, "right");
    expect(placed?.left).toEqual({ pips: 5, element: "arcane" });
    expect(placed?.right).toEqual({ pips: 1, element: "neutral" });
  });

  it("auto-orients so the matching half touches (left end)", () => {
    // Tile [2, 1]: the a half (2) must touch the left open end (2) -> flipped.
    const tile = makeTile("x", 2, "arcane", 1, "neutral");
    const placed = orientTile(chain, tile, "left");
    expect(placed?.left).toEqual({ pips: 1, element: "neutral" });
    expect(placed?.right).toEqual({ pips: 2, element: "arcane" });
  });

  it("keeps the original orientation when both halves match", () => {
    const tile = makeTile("x", 5, "fire", 5, "frost");
    const placed = orientTile(chain, tile, "right");
    expect(placed?.left.element).toBe("fire");
    expect(placed?.right.element).toBe("frost");
  });

  it("placeTile prepends on the left and appends on the right", () => {
    const placed: PlacedTile = {
      tileId: "x",
      left: { pips: 1, element: "neutral" },
      right: { pips: 2, element: "neutral" },
    };
    expect(placeTile(chain, placed, "left")[0].tileId).toBe("x");
    expect(placeTile(chain, placed, "right").at(-1)?.tileId).toBe("x");
    expect(placeTile([], placed, "right")).toHaveLength(1);
  });

  it("getOpenEnds reports both ends", () => {
    const ends = getOpenEnds(chain);
    expect(ends.left).toEqual({ pips: 2, element: "neutral" });
    expect(ends.right).toEqual({ pips: 5, element: "frost" });
    expect(getOpenEnds([])).toEqual({ left: null, right: null });
  });
});
