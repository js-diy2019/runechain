import { CONFIG } from "./config";
import type { Tile } from "./types";

/**
 * Relics are data-driven: each definition exposes optional trigger hooks that
 * modify a base value. The engine calls the apply* helpers at the relevant
 * moments instead of scattering `if (hasRelic(...))` checks through combat code.
 */
export interface RelicDef {
  id: string;
  name: string;
  description: string;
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
