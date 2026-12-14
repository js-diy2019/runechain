import type { CurseId } from "./curses";
import type { EngravingId } from "./engravings";
import type { GameEvent } from "./events";

export type Element = "fire" | "frost" | "arcane" | "void" | "neutral";
export type End = "left" | "right";
export type Phase = "engrave" | "map" | "combat" | "reward" | "relic_choice" | "shop" | "rest" | "treasure" | "event" | "victory" | "defeat";

export interface TileHalf {
  pips: number; // 0–6
  element: Element;
}

export interface Tile {
  id: string;
  a: TileHalf;
  b: TileHalf;
  engraving?: EngravingId;
  curseId?: CurseId;
}

/** A tile as placed in the chain, after the engine's auto-orientation. */
export interface PlacedTile {
  tileId: string;
  left: TileHalf;
  right: TileHalf;
  engraving?: EngravingId;
  curseId?: CurseId;
}

export interface RewardChoice {
  id: string;
  kind: "tile" | "heal" | "relic" | "engrave";
  label: string;
  description: string;
  relicId?: string;
}

export interface PlayerState {
  hp: number;
  maxHp: number;
  block: number;
  strength: number;
  weakness?: number;
}

export interface EnemyState {
  /** Stable encounter-local identifier, required in multi-enemy encounters. */
  instanceId?: string;
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  burnStacks: number;
  definitionId?: string;
  kind?: "battle" | "elite" | "boss";
  phaseIndex?: number;
  intentIndex?: number;
  playerStrengthOnAttack?: number;
  debuffOnAttack?: number;
  healOnAttack?: number;
}

/**
 * The complete, JSON-serializable state of a run. Everything needed to resume
 * (including the PRNG state) lives here, so a save is just JSON.stringify(state).
 */
export interface RunState {
  version: 4;
  contentVersion: 1;
  eventState: { activeId: string | null; seenIds: string[] };
  difficulty: number;
  engravingChoices: EngravingId[];
  seed: string;
  rngState: number;
  nextTileId: number;
  phase: Phase;
  player: PlayerState;
  enemy: EnemyState;
  /** Ordered encounter-local living enemies. */
  enemies?: EnemyState[];
  encounterKind?: 'battle' | 'elite' | 'boss';
  encounterSize?: number;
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
  floor: number;
  floorsCleared: number;
  gold: number;
  goldEarned: number;
  enemiesKilled: number;
  map: MapNode[];
  currentNodeId: string | null;
  relicChoices: string[];
  shopOffers: ShopOffer[];
  log: GameEvent[]; // capped event history, so the log survives a reload
}

export type GameCommand =
  | { type: "START_RUN"; seed: string; difficulty?: number }
  | { type: "PLAY_TILE"; tileId: string; end: End; targetId?: string }
  | { type: "DISCARD_TILE"; tileId: string }
  | { type: "END_TURN" }
  | { type: "CHOOSE_REWARD"; rewardId: string }
  | { type: "RESTART_RUN"; seed: string; difficulty?: number }
  | { type: "ENGRAVE_TILE"; tileId: string; engravingId: string }
  | { type: "CHOOSE_MAP_NODE"; nodeId: string }
  | { type: "BUY_SHOP_ITEM"; offerId: string; tileId?: string }
  | { type: "LEAVE_SHOP" }
  | { type: "REST_ACTION"; action: "heal" | "remove_tile"; tileId?: string }
  | { type: "CHOOSE_TREASURE"; relicId: string }
  | { type: "CHOOSE_EVENT"; choiceId: string; tileId?: string };

export type NodeType = "battle" | "elite" | "shop" | "rest" | "treasure" | "event" | "boss";
export interface MapNode { id: string; floor: number; column: number; row: number; type: NodeType; next: string[]; }
export interface ShopOffer { id: string; kind: "tile" | "relic" | "remove" | "heal"; price: number; purchased: boolean; relicId?: string; }
