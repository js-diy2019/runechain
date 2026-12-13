import { CONFIG } from "./config";
import { nextInt, pickWeighted } from "./rng";
import type { Element, Tile, TileHalf } from "./types";

const ELEMENTS: Element[] = ["neutral", "fire", "frost", "arcane", "void"];

export function generateHalf(state: number): { half: TileHalf; state: number } {
  // Pips are uniform 0–6 (see DECISIONS.md).
  const pipRoll = nextInt(state, CONFIG.minPips, CONFIG.maxPips);
  const entries = ELEMENTS.map((element) => ({
    item: element,
    weight: CONFIG.elementWeights[element],
  }));
  const elementRoll = pickWeighted(pipRoll.state, entries);
  return {
    half: { pips: pipRoll.value, element: elementRoll.value },
    state: elementRoll.state,
  };
}

export function generateTile(state: number, id: string): { tile: Tile; state: number } {
  const a = generateHalf(state);
  const b = generateHalf(a.state);
  return { tile: { id, a: a.half, b: b.half }, state: b.state };
}
