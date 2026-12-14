import type { CurseId } from "./curses";
import type { Element, End, RewardChoice } from "./types";

export type GameEvent =
  | { type: "RUN_STARTED"; seed: string }
  | {
      type: "COMBAT_STARTED";
      enemyName: string;
      enemyHp: number;
      enemyAttack: number;
      combatIndex: number;
      enemies?: Array<{id:string;name:string;hp:number;attack:number}>;
    }
  | { type: "TILE_PLAYED"; tileId: string; end: End; damage: number; chainLength: number; element?: Element; enemyId?: string }
  | { type: "REACTION"; element: Exclude<Element, "neutral">; damage?: number; burnApplied?: number; block?: number; drawn?: number; selfDamage?: number; totalDamage?: number; echoed?: boolean; enemyId?: string }
  | { type: "ENEMY_DAMAGED"; amount: number; source: string; enemyId?: string }
  | { type: "PLAYER_DAMAGED"; amount: number; source: string }
  | { type: "PLAYER_HEALED"; amount: number }
  | { type: "GOLD_SPENT"; amount: number }
  | { type: "BLOCK_GAINED"; amount: number }
  | { type: "BURN_APPLIED"; stacks: number; enemyId?: string }
  | { type: "BURN_TICKED"; damage: number; remainingStacks: number; enemyId?: string }
  | { type: "TILE_DRAWN"; count: number }
  | { type: "CURSE_GAINED"; tileId: string; curseId: CurseId; enemyId?: string }
  | { type: "CURSE_TRIGGERED"; tileId: string; curseId: CurseId; hpCost: number; chainPenalty: number }
  | { type: "CHAIN_RESET"; count: number }
  | { type: "TILE_DISCARDED"; tileId: string }
  | { type: "ENEMY_ATTACKED"; attack: number; blocked: number; damage: number; enemyId?: string }
  | { type: "TURN_ENDED"; turn: number }
  | { type: "ENEMY_DIED"; enemyName: string; enemyId?: string }
  | { type: "REWARD_OFFERED"; choices: RewardChoice[] }
  | { type: "REWARD_CHOSEN"; rewardId: string; kind: RewardChoice["kind"] }
  | { type: "PLAYER_DIED" }
  | { type: "TILE_ENGRAVED"; tileId: string; engravingId: string }
  | { type: "ENEMY_HEALED"; amount: number; enemyId?: string }
  | { type: "PLAYER_WEAKENED"; amount: number }
  | { type: "PHASE_CHANGE"; phase: number; intent: number; enemyId?: string }
  | { type: "EVENT_OPENED"; eventId: string; name: string }
  | { type: "EVENT_CHOSEN"; eventId: string; choiceId: string }
  | { type: "CURSE_REMOVED"; tileId: string; curseId: CurseId }
  | { type: "MAP_NODE_CHOSEN"; nodeId: string; nodeType: string }
  | { type: "GOLD_GAINED"; amount: number }
  | { type: "RELIC_GAINED"; relicId: string }
  | { type: "STRENGTH_GAINED"; amount: number }
  | { type: "SHOP_PURCHASE"; offerId: string; price: number }
  | { type: "NODE_COMPLETED"; nodeType: string }
  | { type: "RUN_WON" }
  | { type: "COMMAND_REJECTED"; command: string; reason: string };
