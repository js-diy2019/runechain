import type { GameEvent } from "./events";

export type Element = "fire" | "frost" | "arcane" | "void" | "neutral";
export type End = "left" | "right";
export type Phase = "combat" | "reward" | "defeat";

export interface TileHalf {
  pips: number; // 0–6
  element: Element;
}

export interface Tile {
  id: string;
  a: TileHalf;
  b: TileHalf;
}

/** A tile as placed in the chain, after the engine's auto-orientation. */
export interface PlacedTile {
  tileId: string;
  left: TileHalf;
  right: TileHalf;
}

export interface RewardChoice {
  id: string;
  kind: "tile" | "heal" | "relic";
  label: string;
  description: string;
  relicId?: string;
}

export interface PlayerState {
  hp: number;
  maxHp: number;
  block: number;
}

export interface EnemyState {
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  burnStacks: number;
}

/**
 * The complete, JSON-serializable state of a run. Everything needed to resume
 * (including the PRNG state) lives here, so a save is just JSON.stringify(state).
 */
export interface RunState {
  version: 1;
  seed: string;
  rngState: number;
  nextTileId: number;
  phase: Phase;
  player: PlayerState;
  enemy: EnemyState;
  combatIndex: number; // 0-based; number of combats already won
  turn: number; // 1-based turn counter within the current combat
  collection: Tile[]; // every tile owned by the run (deck for future combats)
  deck: Tile[]; // draw pile for the current combat
  hand: Tile[];
  discard: Tile[];
  chain: PlacedTile[];
  relics: string[]; // owned relic ids
  rewardChoices: RewardChoice[]; // populated while phase === "reward"
  discardedThisTurn: boolean;
  log: GameEvent[]; // capped event history, so the log survives a reload
}

export type GameCommand =
  | { type: "START_RUN"; seed: string }
  | { type: "PLAY_TILE"; tileId: string; end: End }
  | { type: "DISCARD_TILE"; tileId: string }
  | { type: "END_TURN" }
  | { type: "CHOOSE_REWARD"; rewardId: string }
  | { type: "RESTART_RUN"; seed: string };
