import { CONFIG } from './config';
import { RELIC_DEFS } from './relics';
import type { RelicDef, RelicRarity } from './relics';
import { nextInt, pickWeighted } from './rng';

export type RelicPool = 'reward' | 'shop' | 'boss';
export const RELIC_RARITIES: readonly RelicRarity[] = ['common','uncommon','rare','boss'];

/**
 * Draw without replacement, first weighting eligible rarities, then selecting
 * uniformly within each rarity. Empty tiers are removed and remaining weights
 * renormalized; disallowed tiers remain disallowed even when others are empty.
 * Does not mutate definitions, the caller's owned IDs, or PRNG state.
 */
export function drawRelicOffers(rngState:number, floor:number, pool:RelicPool, owned:readonly string[], count:number, definitions:readonly RelicDef[]=RELIC_DEFS):{relics:string[];rngState:number} {
  if(!Number.isInteger(floor) || floor<1 || floor>CONFIG.floors || !Number.isInteger(count) || count<0 || !Number.isInteger(rngState) || rngState<0 || rngState>0xffffffff) throw new RangeError('Invalid relic offer request');
  const table=CONFIG.relicRarityWeights[pool]?.[floor-1];
  if(!table) throw new RangeError('Unknown relic offer pool');
  const excluded=new Set(owned);const relics:string[]=[];let rng=rngState;
  while(relics.length<count){
    const groups=RELIC_RARITIES.map(rarity=>({item:rarity,weight:table[rarity],items:definitions.filter(def=>def.rarity===rarity&&!excluded.has(def.id))})).filter(group=>group.weight>0&&group.items.length>0);
    if(!groups.length)break;
    const rarity=pickWeighted(rng,groups);rng=rarity.state;
    const group=groups.find(entry=>entry.item===rarity.value)!;
    const roll=nextInt(rng,0,group.items.length-1);rng=roll.state;
    const id=group.items[roll.value].id;excluded.add(id);relics.push(id);
  }
  return {relics,rngState:rng};
}
