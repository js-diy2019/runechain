import type { Element, End, RewardChoice } from "./types";

export type GameEvent =
  | { type: "RUN_STARTED"; seed: string }
  | {
      type: "COMBAT_STARTED";
      enemyName: string;
      enemyHp: number;
      enemyAttack: number;
      combatIndex: number;
    }
  | { type: "TILE_PLAYED"; tileId: string; end: End; damage: number; chainLength: number; element?: Element }
  | { type: "REACTION"; element: Exclude<Element, "neutral">; damage?: number; burnApplied?: number; block?: number; drawn?: number; selfDamage?: number; totalDamage?: number; echoed?: boolean }
  | { type: "ENEMY_DAMAGED"; amount: number; source: string }
  | { type: "PLAYER_DAMAGED"; amount: number; source: string }
  | { type: "BLOCK_GAINED"; amount: number }
  | { type: "BURN_APPLIED"; stacks: number }
  | { type: "BURN_TICKED"; damage: number; remainingStacks: number }
  | { type: "TILE_DRAWN"; count: number }
  | { type: "TILE_DISCARDED"; tileId: string }
  | { type: "ENEMY_ATTACKED"; attack: number; blocked: number; damage: number }
  | { type: "TURN_ENDED"; turn: number }
  | { type: "ENEMY_DIED"; enemyName: string }
  | { type: "REWARD_OFFERED"; choices: RewardChoice[] }
  | { type: "REWARD_CHOSEN"; rewardId: string; kind: RewardChoice["kind"] }
  | { type: "PLAYER_DIED" }
  | { type: "TILE_ENGRAVED"; tileId: string; engravingId: string }
  | { type: "ENEMY_HEALED"; amount: number }
  | { type: "PLAYER_WEAKENED"; amount: number }
  | { type: "PHASE_CHANGE"; phase: number; intent: number }
  | { type: "MAP_NODE_CHOSEN"; nodeId: string; nodeType: string }
  | { type: "GOLD_GAINED"; amount: number }
  | { type: "RELIC_GAINED"; relicId: string }
  | { type: "STRENGTH_GAINED"; amount: number }
  | { type: "SHOP_PURCHASE"; offerId: string; price: number }
  | { type: "NODE_COMPLETED"; nodeType: string }
  | { type: "RUN_WON" }
  | { type: "COMMAND_REJECTED"; command: string; reason: string };
