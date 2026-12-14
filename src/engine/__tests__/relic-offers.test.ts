import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { createRngState } from '../rng';
import { RELIC_DEFS } from '../relics';
import { drawRelicOffers, RELIC_RARITIES } from '../relic-offers';

describe('seeded relic rarity offers',()=>{
 it('is deterministic, avoids owned and duplicate relics, and never mutates inputs',()=>{
  const owned=['guard-stone'];const before=JSON.stringify(RELIC_DEFS);const seed=createRngState('rarity');
  const a=drawRelicOffers(seed,2,'reward',owned,30),b=drawRelicOffers(seed,2,'reward',owned,30);
  expect(a).toEqual(b);expect(new Set(a.relics).size).toBe(a.relics.length);expect(a.relics).not.toContain('guard-stone');
  expect(a.relics.every(id=>RELIC_DEFS.find(r=>r.id===id)?.rarity!=='boss')).toBe(true);
  expect(JSON.stringify(RELIC_DEFS)).toBe(before);expect(owned).toEqual(['guard-stone']);
 });
 it('returns no result and preserves RNG when every allowed relic is unavailable',()=>{
  const seed=123;expect(drawRelicOffers(seed,1,'shop',RELIC_DEFS.map(r=>r.id),2)).toEqual({relics:[],rngState:seed});
 });
 it('rejects invalid arguments instead of selecting from an empty table',()=>{
  expect(()=>drawRelicOffers(0,0,'reward',[],1)).toThrow();expect(()=>drawRelicOffers(0,1,'reward',[],-1)).toThrow();
 });
 it('matches each floor and pool rarity table over 10,000 seeded draws',()=>{
  for(const pool of ['reward','shop','boss'] as const)for(let floor=1;floor<=3;floor++){
   let state=createRngState(`rarity-statistical-${pool}-${floor}`);const counts={common:0,uncommon:0,rare:0,boss:0};
   for(let i=0;i<10000;i++){const result=drawRelicOffers(state,floor,pool,[],1);state=result.rngState;counts[RELIC_DEFS.find(r=>r.id===result.relics[0])!.rarity]++;}
   for(const rarity of RELIC_RARITIES){const probability=CONFIG.relicRarityWeights[pool][floor-1][rarity]/100;const expected=10000*probability;const tolerance=Math.max(1,6*Math.sqrt(10000*probability*(1-probability)));expect(Math.abs(counts[rarity]-expected)).toBeLessThanOrEqual(tolerance);}
  }
 });
});
it('applies rarity restrictions in live combat rewards, shops, and treasure',async()=>{
 const {createRun,executeCommand}=await import('../engine');
 for(let i=0;i<75;i++){
  for(const type of ['shop','treasure'] as const){const s=createRun(`pool-${i}-${type}`);s.map[0].type=type;const out=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;const ids=type==='shop'?out.shopOffers.filter(o=>o.relicId).map(o=>o.relicId!):out.relicChoices;expect(ids.every(id=>RELIC_DEFS.find(r=>r.id===id)?.rarity!=='boss')).toBe(true);}
  const s=createRun(`reward-${i}`);s.phase='combat';s.enemy.hp=1;const out=executeCommand(s,{type:'PLAY_TILE',tileId:s.hand[0].id,end:'right'}).state;const id=out.rewardChoices.find(r=>r.kind==='relic')?.relicId;if(id)expect(RELIC_DEFS.find(r=>r.id===id)?.rarity).not.toBe('boss');
 }
});
it('handles exhausted pools without a treasure or elite-reward softlock',async()=>{
 const {createRun,executeCommand}=await import('../engine');
 const nonBoss=RELIC_DEFS.filter(r=>r.rarity!=='boss').map(r=>r.id);
 const treasure=createRun('no-relic-treasure');treasure.relics=nonBoss;treasure.map[0].type='treasure';
 const resolved=executeCommand(treasure,{type:'CHOOSE_MAP_NODE',nodeId:treasure.map[0].id});
 expect(resolved.state.phase).toBe('map');expect(resolved.events).toContainEqual(expect.objectContaining({type:'NODE_COMPLETED',nodeType:'treasure'}));
 const combat=createRun('no-relic-elite');combat.phase='combat';combat.enemy.hp=1;combat.enemy.kind='elite';combat.relics=nonBoss;
 const won=executeCommand(combat,{type:'PLAY_TILE',tileId:combat.hand[0].id,end:'right'}).state;
 expect(won.phase).toBe('reward');expect(won.rewardChoices.find(c=>c.kind==='relic')?.relicId).toBeUndefined();
 const after=executeCommand(won,{type:'CHOOSE_REWARD',rewardId:'reward-heal'});
 expect(after.state.phase).toBe('map');
});
