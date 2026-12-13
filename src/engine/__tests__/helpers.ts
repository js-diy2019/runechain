import { createRun } from "../engine";
import type { Element, RunState, Tile } from "../types";

export function makeTile(
  id: string,
  aPips: number,
  aElement: Element,
  bPips: number,
  bElement: Element,
): Tile {
  return {
    id,
    a: { pips: aPips, element: aElement },
    b: { pips: bPips, element: bElement },
  };
}

/** A deterministic base run with selected fields overridden. */
export function makeState(overrides: Partial<RunState> = {}): RunState {
  const base = createRun("test-seed");
  return { ...base, phase: "combat", currentNodeId: base.map[0].id, ...overrides };
}
