import { getCurse } from "./curses";
import { getEngraving } from "./engravings";
import type { End, PlacedTile, Tile, TileHalf } from "./types";

export interface OpenEnds {
  left: TileHalf | null;
  right: TileHalf | null;
}

/** The two exposed halves of the chain (null when the chain is empty). */
export function getOpenEnds(chain: PlacedTile[]): OpenEnds {
  if (chain.length === 0) {
    return { left: null, right: null };
  }
  return {
    left: chain[0].left,
    right: chain[chain.length - 1].right,
  };
}

export function canPlace(chain: PlacedTile[], tile: Tile, end: End): boolean {
  return orientTile(chain, tile, end) !== null;
}

/** Which ends the tile can legally attach to (both ends on an empty chain). */
export function getLegalEnds(chain: PlacedTile[], tile: Tile): End[] {
  if (tile.curseId && !getCurse(tile.curseId)?.playable) return [];
  if (chain.length === 0) {
    return ["left", "right"];
  }
  const ends: End[] = [];
  if (canPlace(chain, tile, "left")) ends.push("left");
  if (canPlace(chain, tile, "right")) ends.push("right");
  return ends;
}

/**
 * Auto-orient a tile for placement on `end`, or return null if illegal.
 *
 * The touching half is the tile's left half for the "right" end and its right
 * half for the "left" end. The engine flips the tile so a matching half
 * touches the open end. When both halves match (e.g. a double), the tile
 * keeps its original orientation — see DECISIONS.md.
 */
export function orientTile(chain: PlacedTile[], tile: Tile, end: End): PlacedTile | null {
  if (tile.curseId && !getCurse(tile.curseId)?.playable) return null;
  const curse = tile.curseId ? {curseId:tile.curseId} : {};
  if (chain.length === 0) {
    // The first tile can always be played, in its original orientation.
    return { tileId: tile.id, engraving: tile.engraving, ...curse, left: tile.a, right: tile.b };
  }

  if (getEngraving(tile.engraving)?.wild && ![tile.a.pips,tile.b.pips].includes((end === "left" ? chain[0].left : chain[chain.length - 1].right).pips)) {
    return {tileId:tile.id,left:tile.a,right:tile.b,engraving:tile.engraving,...curse};
  }
  const openEnd = end === "left" ? chain[0].left : chain[chain.length - 1].right;

  if (end === "right") {
    if (tile.a.pips === openEnd.pips) {
      return { tileId: tile.id, engraving: tile.engraving, ...curse, left: tile.a, right: tile.b };
    }
    if (tile.b.pips === openEnd.pips) {
      return { tileId: tile.id, engraving: tile.engraving, ...curse, left: tile.b, right: tile.a };
    }
    return null;
  }

  // end === "left": the tile's right half touches the chain.
  if (tile.b.pips === openEnd.pips) {
    return { tileId: tile.id, engraving: tile.engraving, ...curse, left: tile.a, right: tile.b };
  }
  if (tile.a.pips === openEnd.pips) {
    return { tileId: tile.id, engraving: tile.engraving, ...curse, left: tile.b, right: tile.a };
  }
  return null;
}

/** Return a new chain with the placed tile added on the given end. */
export function placeTile(chain: PlacedTile[], placed: PlacedTile, end: End): PlacedTile[] {
  if (chain.length === 0) {
    return [placed];
  }
  return end === "left" ? [placed, ...chain] : [...chain, placed];
}
