import { expect, it } from 'vitest';
import { createRun, executeCommand } from '../engine/engine';
import { deserializeState, serializeState } from '../engine/save';
import type { GameCommand } from '../engine/types';
import replay from '../engine/__tests__/golden-replay.json';

it('round-trips every golden replay checkpoint and preserves the next command and events',()=>{
 let state=createRun(replay.seed);const phases=new Set<string>();
 for(const [index,command] of (replay.commands as GameCommand[]).entries()){
  phases.add(state.phase);const restored=deserializeState(serializeState(state));
  expect(restored,`checkpoint ${index} (${state.phase})`).toEqual(state);
  const originalResult=executeCommand(state,command,10),restoredResult=executeCommand(restored!,command,10);
  expect(originalResult.events.some(e=>e.type==='COMMAND_REJECTED'),`command ${index}`).toBe(false);
  expect(restoredResult,`command ${index} (${state.phase})`).toEqual(originalResult);
  state=originalResult.state;
 }
 expect(state.phase).toBe('victory');expect([...phases].sort()).toEqual(['combat','event','map','relic_choice','rest','reward','treasure']);
 expect(deserializeState(serializeState(state))).toEqual(state);
});

it('preserves deterministic shop and engraving actions across save/load',async()=>{
 const {legalMapNodes}=await import('../engine/map');let shop:ReturnType<typeof createRun>|undefined;
 for(let i=0;i<200&&!shop;i++){const initial=createRun(`save-shop-${i}`);const node=legalMapNodes(initial).find(n=>n.type==='shop');if(node)shop=executeCommand(initial,{type:'CHOOSE_MAP_NODE',nodeId:node.id},10).state;}
 expect(shop?.phase).toBe('shop');const restoredShop=deserializeState(serializeState(shop!));expect(restoredShop).toEqual(shop);
 expect(executeCommand(restoredShop!,{type:'LEAVE_SHOP'},10)).toEqual(executeCommand(shop!,{type:'LEAVE_SHOP'},10));
 let reward=createRun(replay.seed);for(const command of replay.commands as GameCommand[]){if(reward.phase==='reward')break;reward=executeCommand(reward,command,10).state;}
 expect(reward.phase).toBe('reward');const start={type:'CHOOSE_REWARD',rewardId:'reward-engrave'} as const;
 const engraving=executeCommand(reward,start,10);expect(engraving.state.phase).toBe('engrave');expect(engraving).toEqual(executeCommand(deserializeState(serializeState(reward))!,start,10));
 const state=engraving.state;const tile=state.collection.find(t=>!t.engraving)!;const apply={type:'ENGRAVE_TILE',tileId:tile.id,engravingId:state.engravingChoices[0]} as const;
 expect(executeCommand(deserializeState(serializeState(state))!,apply,10)).toEqual(executeCommand(state,apply,10));
});
