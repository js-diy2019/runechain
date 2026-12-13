import { CONFIG } from "./config";
import type { Tile } from "./types";

/**
 * Relics are data-driven: each definition exposes optional trigger hooks that
 * modify a base value. The engine calls the apply* helpers at the relevant
 * moments instead of scattering `if (hasRelic(...))` checks through combat code.
 */
export type RelicTrigger = "turn_start" | "enemy_kill" | "tile_play" | "chain_length" | "gold_gain" | "strength_gain" | "combat_start" | "reaction" | "relic_gain";
export type RelicAction = "block" | "heal" | "strength" | "gold";
export interface RelicDef {
  id: string;
  name: string;
  description: string;
  triggers?: Array<{ on: RelicTrigger; action: RelicAction; amount: number; threshold?: number }>;
  modifyFireReactionDamage?: (baseDamage: number) => number;
  modifyFrostBlock?: (baseBlock: number) => number;
  modifyTileDamage?: (tile: Tile, baseDamage: number) => number;
}

export const RELIC_DEFS: RelicDef[] = [
  {
    id: "cinder-crown",
    name: "Cinder Crown",
    description: "Fire reactions deal +3 damage.",
    modifyFireReactionDamage: (baseDamage) => baseDamage + CONFIG.cinderCrownDamage,
  },
  {
    id: "frost-heart",
    name: "Frost Heart",
    description: "Frost reactions grant +2 extra Block.",
    modifyFrostBlock: (baseBlock) => baseBlock + CONFIG.frostHeartBlock,
  },
  {
    id: "heavy-pips",
    name: "Heavy Pips",
    description: "Tiles containing a 6 deal +2 damage.",
    modifyTileDamage: (tile, baseDamage) =>
      tile.a.pips === CONFIG.heavyPipsThreshold || tile.b.pips === CONFIG.heavyPipsThreshold ? baseDamage + CONFIG.heavyPipsDamage : baseDamage,
  },
  {id:'guard-stone',name:'Guard Stone',description:'Gain 2 Block at the start of each turn.',triggers:[{on:'turn_start',action:'block',amount:CONFIG.relicValues.turnBlock}]},
  {id:'hunters-salve',name:"Hunter’s Salve",description:'Heal 3 HP after each enemy kill.',triggers:[{on:'enemy_kill',action:'heal',amount:CONFIG.relicValues.killHeal}]},
  {id:'tile-ward',name:'Tile Ward',description:'Gain 1 Block when playing a tile.',triggers:[{on:'tile_play',action:'block',amount:CONFIG.relicValues.tileBlock}]},
  {id:'chain-forge',name:'Chain Forge',description:'Gain 1 Strength when a chain reaches 4 tiles.',triggers:[{on:'chain_length',action:'strength',amount:CONFIG.relicValues.chainStrength,threshold:CONFIG.relicValues.chainThreshold}]},
  {id:'gilded-purse',name:'Gilded Purse',description:'Gain 5 extra gold whenever you gain gold.',triggers:[{on:'gold_gain',action:'gold',amount:CONFIG.relicValues.goldBonus}]},
  {id:'strength-ring',name:'Strength Ring',description:'Gain 1 additional Strength whenever you gain Strength.',triggers:[{on:'strength_gain',action:'strength',amount:CONFIG.relicValues.strengthBonus}]},
  {id:'battle-banner',name:'Battle Banner',description:'Gain 1 Strength at the start of each combat.',triggers:[{on:'combat_start',action:'strength',amount:CONFIG.relicValues.startStrength}]},
  {id:'reaction-mint',name:'Reaction Mint',description:'Gain 2 gold on each elemental reaction.',triggers:[{on:'reaction',action:'gold',amount:CONFIG.relicValues.reactionGold}]},
  {id:'relic-chalice',name:'Relic Chalice',description:'Heal 4 HP whenever you gain a relic.',triggers:[{on:'relic_gain',action:'heal',amount:CONFIG.relicValues.healOnGain}]}

];

export function getRelicDef(id: string): RelicDef | undefined {
  return RELIC_DEFS.find((def) => def.id === id);
}

function ownedDefs(ownedRelicIds: string[]): RelicDef[] {
  return ownedRelicIds
    .map(getRelicDef)
    .filter((def): def is RelicDef => def !== undefined);
}

export function applyFireReactionBonus(ownedRelicIds: string[], baseDamage: number): number {
  return ownedDefs(ownedRelicIds).reduce(
    (damage, def) => def.modifyFireReactionDamage?.(damage) ?? damage,
    baseDamage,
  );
}

export function applyFrostBlockBonus(ownedRelicIds: string[], baseBlock: number): number {
  return ownedDefs(ownedRelicIds).reduce(
    (block, def) => def.modifyFrostBlock?.(block) ?? block,
    baseBlock,
  );
}

export function applyTileDamageBonus(ownedRelicIds: string[], tile: Tile, baseDamage: number): number {
  return ownedDefs(ownedRelicIds).reduce(
    (damage, def) => def.modifyTileDamage?.(tile, damage) ?? damage,
    baseDamage,
  );
}

export function getTriggers(ids: string[], on: RelicTrigger, threshold?: number) {
  return ownedDefs(ids).flatMap(def => (def.triggers ?? []).filter(t => t.on === on && (t.threshold === undefined || t.threshold === threshold)));
}
