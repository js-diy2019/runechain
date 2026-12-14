import { CONFIG } from "./config";
import type { Tile } from "./types";

/**
 * Relics are data-driven: each definition exposes optional trigger hooks that
 * modify a base value. The engine calls the apply* helpers at the relevant
 * moments instead of scattering `if (hasRelic(...))` checks through combat code.
 */
export type RelicTrigger = "turn_start" | "enemy_kill" | "tile_play" | "chain_length" | "gold_gain" | "strength_gain" | "combat_start" | "reaction" | "relic_gain" | "engraved_play" | "first_tile";
export type RelicAction = "block" | "heal" | "strength" | "gold";
export type RelicRarity = 'common' | 'uncommon' | 'rare' | 'boss';
export interface RelicDef {
  id: string;
  name: string;
  description: string;
  rarity: RelicRarity;
  triggers?: Array<{ on: RelicTrigger; action: RelicAction; amount: number; threshold?: number; min?: number }>;
  modifyFireReactionDamage?: (baseDamage: number) => number;
  modifyFrostBlock?: (baseBlock: number) => number;
  modifyTileDamage?: (tile: Tile, baseDamage: number) => number;
}

export const RELIC_DEFS: RelicDef[] = [
  {
    id: "cinder-crown", rarity: "rare",
    name: "Cinder Crown",
    description: "Fire reactions deal +3 damage.",
    modifyFireReactionDamage: (baseDamage) => baseDamage + CONFIG.cinderCrownDamage,
  },
  {
    id: "frost-heart", rarity: "rare",
    name: "Frost Heart",
    description: "Frost reactions grant +2 extra Block.",
    modifyFrostBlock: (baseBlock) => baseBlock + CONFIG.frostHeartBlock,
  },
  {
    id: "heavy-pips", rarity: "uncommon",
    name: "Heavy Pips",
    description: "Tiles containing a 6 deal +2 damage.",
    modifyTileDamage: (tile, baseDamage) =>
      tile.a.pips === CONFIG.heavyPipsThreshold || tile.b.pips === CONFIG.heavyPipsThreshold ? baseDamage + CONFIG.heavyPipsDamage : baseDamage,
  },
  {id:'guard-stone',rarity:'common',name:'Guard Stone',description:'Gain 2 Block at the start of each turn.',triggers:[{on:'turn_start',action:'block',amount:CONFIG.relicValues.turnBlock}]},
  {id:'hunters-salve',rarity:'common',name:"Hunter’s Salve",description:'Heal 3 HP after each enemy kill.',triggers:[{on:'enemy_kill',action:'heal',amount:CONFIG.relicValues.killHeal}]},
  {id:'tile-ward',rarity:'uncommon',name:'Tile Ward',description:'Gain 1 Block when playing a tile.',triggers:[{on:'tile_play',action:'block',amount:CONFIG.relicValues.tileBlock}]},
  {id:'chain-forge',rarity:'rare',name:'Chain Forge',description:'Gain 1 Strength when a chain reaches 4 tiles.',triggers:[{on:'chain_length',action:'strength',amount:CONFIG.relicValues.chainStrength,threshold:CONFIG.relicValues.chainThreshold}]},
  {id:'gilded-purse',rarity:'uncommon',name:'Gilded Purse',description:'Gain 5 extra gold whenever you gain gold.',triggers:[{on:'gold_gain',action:'gold',amount:CONFIG.relicValues.goldBonus}]},
  {id:'strength-ring',rarity:'rare',name:'Strength Ring',description:'Gain 1 additional Strength whenever you gain Strength.',triggers:[{on:'strength_gain',action:'strength',amount:CONFIG.relicValues.strengthBonus}]},
  {id:'battle-banner',rarity:'rare',name:'Battle Banner',description:'Gain 1 Strength at the start of each combat.',triggers:[{on:'combat_start',action:'strength',amount:CONFIG.relicValues.startStrength}]},
  {id:'reaction-mint',rarity:'common',name:'Reaction Mint',description:'Gain 2 gold on each elemental reaction.',triggers:[{on:'reaction',action:'gold',amount:CONFIG.relicValues.reactionGold}]},
  {id:'relic-chalice',rarity:'uncommon',name:'Relic Chalice',description:'Heal 4 HP whenever you gain a relic.',triggers:[{on:'relic_gain',action:'heal',amount:CONFIG.relicValues.healOnGain}]},
  {id:'opening-shield',rarity:'common',name:'Opening Shield',description:'First tile each combat grants 3 Block.',triggers:[{on:'first_tile',action:'block',amount:CONFIG.newRelic.firstBlock}]},
  {id:'engravers-coin',rarity:'common',name:'Engraver’s Coin',description:'Gain 3 gold per engraved tile played.',triggers:[{on:'engraved_play',action:'gold',amount:CONFIG.newRelic.engravedGold}]},
  {id:'wealth-ward',rarity:'uncommon',name:'Wealth Ward',description:'Gain 2 Block on gold gains while holding at least 100 gold.',triggers:[{on:'gold_gain',action:'block',amount:CONFIG.newRelic.richBlock,min:CONFIG.newRelic.richThreshold}]},
  {id:'long-chain',rarity:'common',name:'Long Chain',description:'Gain 1 Block when playing a tile at chain length 5 or more.',triggers:[{on:'chain_length',action:'block',amount:CONFIG.newRelic.longBlock,min:CONFIG.newRelic.longChain}]},
  {id:'victors-mark',rarity:'boss',name:'Victor’s Mark',description:'Gain 1 Strength on each enemy kill.',triggers:[{on:'enemy_kill',action:'strength',amount:CONFIG.newRelic.killStrength}]},
  {id:'morning-coin',rarity:'common',name:'Morning Coin',description:'Gain 1 gold at the start of each turn.',triggers:[{on:'turn_start',action:'gold',amount:CONFIG.newRelic.turnGold}]},
  {id:'wayfarer-ring',rarity:'common',name:'Wayfarer Ring',description:'Gain 1 Block at combat start.',triggers:[{on:'combat_start',action:'block',amount:CONFIG.extraRelic.small}]},
  {id:'ember-seal',rarity:'common',name:'Ember Seal',description:'Gain 1 Block when triggering a reaction.',triggers:[{on:'reaction',action:'block',amount:CONFIG.extraRelic.small}]},
  {id:'merchants-knot',rarity:'common',name:'Merchant’s Knot',description:'Gain 1 extra gold when gaining gold.',triggers:[{on:'gold_gain',action:'gold',amount:CONFIG.extraRelic.small}]},
  {id:'hearth-token',rarity:'common',name:'Hearth Token',description:'Heal 1 HP at combat start.',triggers:[{on:'combat_start',action:'heal',amount:CONFIG.extraRelic.small}]},
  {id:'rune-thread',rarity:'common',name:'Rune Thread',description:'Gain 1 Block when playing an engraved tile.',triggers:[{on:'engraved_play',action:'block',amount:CONFIG.extraRelic.small}]},
  {id:'bronze-buckle',rarity:'common',name:'Bronze Buckle',description:'Gain 2 Block on the first tile each combat.',triggers:[{on:'first_tile',action:'block',amount:CONFIG.extraRelic.medium}]},
  {id:'travel-ration',rarity:'common',name:'Travel Ration',description:'Heal 2 HP after each enemy kill.',triggers:[{on:'enemy_kill',action:'heal',amount:CONFIG.extraRelic.heal}]},
  {id:'copper-rune',rarity:'common',name:'Copper Rune',description:'Gain 1 gold on each reaction.',triggers:[{on:'reaction',action:'gold',amount:CONFIG.extraRelic.small}]},
  {id:'warding-lantern',rarity:'uncommon',name:'Warding Lantern',description:'Gain 2 Block at combat start and 1 Block on the first tile.',triggers:[{on:'combat_start',action:'block',amount:CONFIG.extraRelic.medium},{on:'first_tile',action:'block',amount:CONFIG.extraRelic.small}]},
  {id:'menders-needle',rarity:'uncommon',name:'Mender’s Needle',description:'Heal 1 HP when gaining a relic and after each enemy kill.',triggers:[{on:'relic_gain',action:'heal',amount:CONFIG.extraRelic.small},{on:'enemy_kill',action:'heal',amount:CONFIG.extraRelic.small}]},
  {id:'rune-satchel',rarity:'uncommon',name:'Rune Satchel',description:'Gain 2 gold and 1 Block on each engraved tile.',triggers:[{on:'engraved_play',action:'gold',amount:CONFIG.extraRelic.medium},{on:'engraved_play',action:'block',amount:CONFIG.extraRelic.small}]},
  {id:'soldiers-emblem',rarity:'uncommon',name:'Soldier’s Emblem',description:'Gain 1 Strength at combat start and 1 Block on the first tile.',triggers:[{on:'combat_start',action:'strength',amount:CONFIG.extraRelic.small},{on:'first_tile',action:'block',amount:CONFIG.extraRelic.small}]},
  {id:'flameglass',rarity:'uncommon',name:'Flameglass',description:'Fire reactions deal 2 extra damage.',modifyFireReactionDamage:base=>base+CONFIG.extraRelic.medium},
  {id:'iceglass',rarity:'uncommon',name:'Iceglass',description:'Frost reactions grant 1 extra Block.',modifyFrostBlock:base=>base+CONFIG.extraRelic.small},
  {id:'pilgrims-purse',rarity:'uncommon',name:'Pilgrim’s Purse',description:'Gain 2 gold at combat start and heal 1 HP on a kill.',triggers:[{on:'combat_start',action:'gold',amount:CONFIG.extraRelic.medium},{on:'enemy_kill',action:'heal',amount:CONFIG.extraRelic.small}]},
  {id:'chain-buckle',rarity:'uncommon',name:'Chain Buckle',description:'Gain 2 Block when a chain reaches 3 tiles.',triggers:[{on:'chain_length',action:'block',amount:CONFIG.extraRelic.medium,threshold:CONFIG.extraRelic.threshold}]},
  {id:'arcane-battery',rarity:'rare',name:'Arcane Battery',description:'Gain 2 Block and 1 gold on each reaction.',triggers:[{on:'reaction',action:'block',amount:CONFIG.extraRelic.medium},{on:'reaction',action:'gold',amount:CONFIG.extraRelic.small}]},
  {id:'rune-anvil',rarity:'rare',name:'Rune Anvil',description:'Gain 1 Strength when a chain reaches 3 tiles.',triggers:[{on:'chain_length',action:'strength',amount:CONFIG.extraRelic.small,threshold:CONFIG.extraRelic.threshold}]},
  {id:'bloodstone',rarity:'rare',name:'Bloodstone',description:'Heal 2 HP and gain 1 gold after each enemy kill.',triggers:[{on:'enemy_kill',action:'heal',amount:CONFIG.extraRelic.heal},{on:'enemy_kill',action:'gold',amount:CONFIG.extraRelic.small}]},
  {id:'treasury-aegis',rarity:'rare',name:'Treasury Aegis',description:'Gain 2 Block and 1 extra gold on gold gains.',triggers:[{on:'gold_gain',action:'block',amount:CONFIG.extraRelic.medium},{on:'gold_gain',action:'gold',amount:CONFIG.extraRelic.small}]},
  {id:'sovereign-shield',rarity:'boss',name:'Sovereign Shield',description:'Gain 3 Block at turn start and 2 Block on the first tile.',triggers:[{on:'turn_start',action:'block',amount:CONFIG.extraRelic.large},{on:'first_tile',action:'block',amount:CONFIG.extraRelic.medium}]},
  {id:'royal-signet',rarity:'boss',name:'Royal Signet',description:'Gain 1 Strength and 3 gold at combat start.',triggers:[{on:'combat_start',action:'strength',amount:CONFIG.extraRelic.small},{on:'combat_start',action:'gold',amount:CONFIG.extraRelic.gold}]},
  {id:'kings-remedy',rarity:'boss',name:'King’s Remedy',description:'Heal 2 HP at combat start and after each enemy kill.',triggers:[{on:'combat_start',action:'heal',amount:CONFIG.extraRelic.heal},{on:'enemy_kill',action:'heal',amount:CONFIG.extraRelic.heal}]},
  {id:'endless-coffer',rarity:'boss',name:'Endless Coffer',description:'Gain 3 gold at turn start and 2 extra gold on gold gains.',triggers:[{on:'turn_start',action:'gold',amount:CONFIG.extraRelic.gold},{on:'gold_gain',action:'gold',amount:CONFIG.extraRelic.medium}]},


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
  return ownedDefs(ids).flatMap(def => (def.triggers ?? []).filter(t => t.on === on && (t.threshold === undefined || t.threshold === threshold) && (t.min === undefined || (threshold !== undefined && threshold >= t.min))));
}
