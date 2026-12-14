import { describe,expect,it } from 'vitest';
import { createHash } from 'node:crypto';
import { executeCommand } from '../engine';
import { deserializeState,serializeState } from '../save';
import type { EnemyState,RunState } from '../types';
import { makeState,makeTile } from './helpers';

function combat():RunState {
 const enemies:EnemyState[]=[{instanceId:'a',name:'A',hp:20,maxHp:20,attack:3,burnStacks:0},{instanceId:'b',name:'B',hp:20,maxHp:20,attack:5,burnStacks:0},{instanceId:'c',name:'C',hp:20,maxHp:20,attack:7,burnStacks:0}];
 return makeState({enemy:enemies[0],enemies,hand:[makeTile('tile',2,'neutral',3,'neutral')]});
}
describe('multi-enemy engine',()=>{
 it('requires an existing living target and damages only that enemy',()=>{
  const s=combat();const before=JSON.stringify(s);
  for(const targetId of [undefined,'missing']){const r=executeCommand(s,{type:'PLAY_TILE',tileId:'tile',end:'right',targetId});expect(r.state).toBe(s);expect(r.events[0].type).toBe('COMMAND_REJECTED');}
  expect(JSON.stringify(s)).toBe(before);
  const r=executeCommand(s,{type:'PLAY_TILE',tileId:'tile',end:'right',targetId:'b'});
  expect(r.state.enemies?.map(e=>e.hp)).toEqual([20,14,20]);expect(r.events).toContainEqual(expect.objectContaining({type:'ENEMY_DAMAGED',amount:6,enemyId:'b'}));
 });
 it('resolves each death once, keeps combat running, and rewards only after the last death',()=>{
  const s=combat();s.enemies![1].hp=1;const r=executeCommand(s,{type:'PLAY_TILE',tileId:'tile',end:'right',targetId:'b'});
  expect(r.state.phase).toBe('combat');expect(r.state.enemies?.map(e=>e.instanceId)).toEqual(['a','c']);expect(r.state.enemiesKilled).toBe(1);expect(r.state.gold).toBe(0);
  expect(r.events).toContainEqual(expect.objectContaining({type:'ENEMY_DIED',enemyId:'b'}));expect(r.events.some(e=>e.type==='REWARD_OFFERED')).toBe(false);
  r.state.enemies![0].hp=1;r.state.enemies![1].hp=1;r.state.hand=[makeTile('next',3,'neutral',2,'neutral')];
  const second=executeCommand(r.state,{type:'PLAY_TILE',tileId:'next',end:'right',targetId:'a'});expect(second.state.phase).toBe('combat');
  second.state.hand=[makeTile('last',2,'neutral',1,'neutral')];
  const final=executeCommand(second.state,{type:'PLAY_TILE',tileId:'last',end:'right',targetId:'c'});
  expect(final.state.phase).toBe('reward');expect(final.state.enemies).toEqual([]);expect(final.state.enemiesKilled).toBe(3);expect(final.state.gold).toBeGreaterThan(0);
 });
 it('processes each burn and attack in fixed order; a burn death skips only that attack',()=>{
  const s=combat();s.enemies![1].hp=2;s.enemies![1].burnStacks=1;
  const r=executeCommand(s,{type:'END_TURN'});
  expect(r.events.filter(e=>e.type==='ENEMY_ATTACKED').map(e=>e.enemyId)).toEqual(['a','c']);
  expect(r.events).toContainEqual(expect.objectContaining({type:'BURN_TICKED',enemyId:'b'}));expect(r.events).toContainEqual(expect.objectContaining({type:'ENEMY_DIED',enemyId:'b'}));
  expect(r.state.player.hp).toBe(40);expect(r.state.turn).toBe(2);expect(r.state.enemies?.map(e=>e.instanceId)).toEqual(['a','c']);
 });
 it('stops remaining enemies after a lethal attack and applies block to the first attack',()=>{
  const s=combat();s.player.hp=4;s.player.block=2;
  const r=executeCommand(s,{type:'END_TURN'});
  expect(r.state.phase).toBe('defeat');expect(r.events.filter(e=>e.type==='ENEMY_ATTACKED').map(e=>e.enemyId)).toEqual(['a','b']);expect(r.state.player.hp).toBe(0);
 });
 it('preserves deterministic results through serialization and rejects malformed encounters',()=>{
  const s=combat();const loaded=deserializeState(serializeState(s));expect(loaded).toEqual(s);
  const command={type:'PLAY_TILE',tileId:'tile',end:'right',targetId:'c'} as const;
  const a=executeCommand(s,command),b=executeCommand(loaded!,command);expect(a).toEqual(b);
  expect(createHash('sha256').update(JSON.stringify(a.state)).digest('hex')).toBe('637b72bc21ddfbc17146c37d1f66c0559033ab50449bb5a4e6199841071998a1');
  const bad=JSON.parse(serializeState(s));bad.enemies[1].instanceId='a';expect(deserializeState(JSON.stringify(bad))).toBeNull();
  bad.enemies=[];expect(deserializeState(JSON.stringify(bad))).toBeNull();
 });
 it('applies elemental reactions to the selected enemy and reports its identity',()=>{
  const s=combat();s.chain=[{tileId:'previous',left:{pips:1,element:'neutral'},right:{pips:3,element:'fire'}}];s.hand=[makeTile('fire',3,'fire',2,'neutral')];
  const result=executeCommand(s,{type:'PLAY_TILE',tileId:'fire',end:'right',targetId:'b'});
  expect(result.state.enemies?.map(e=>e.hp)).toEqual([20,10,20]);expect(result.state.enemies?.map(e=>e.burnStacks)).toEqual([0,1,0]);
  expect(result.events).toContainEqual(expect.objectContaining({type:'REACTION',element:'fire',enemyId:'b'}));
 });
 it('preserves boss rewards when the boss dies before another encounter member',()=>{
  const s=combat();s.enemies![0].kind='boss';s.enemies![0].hp=1;s.enemies![1].hp=1;s.enemies!.pop();
  const boss=executeCommand(s,{type:'PLAY_TILE',tileId:'tile',end:'right',targetId:'a'});expect(boss.state.encounterKind).toBe('boss');
  boss.state.hand=[makeTile('next',3,'neutral',2,'neutral')];const final=executeCommand(boss.state,{type:'PLAY_TILE',tileId:'next',end:'right',targetId:'b'});
  expect(final.state.phase).toBe('reward');expect(final.state.gold).toBe(120);
  const reward=executeCommand(final.state,{type:'CHOOSE_REWARD',rewardId:'reward-heal'});expect(reward.state.phase).toBe('relic_choice');
 });
 it('rejects invalid encounter states without consuming a turn',()=>{
  const s=combat();s.enemies![1].instanceId='a';const result=executeCommand(s,{type:'END_TURN'});expect(result.state).toBe(s);expect(result.events[0]).toEqual(expect.objectContaining({type:'COMMAND_REJECTED',reason:'Invalid encounter state.'}));
 });
});
it('generates deterministic, fully identified encounters of one to three enemies',()=>{
 const sizes=new Set<number>();
 for(let i=0;i<100;i++){
  const s=makeState();s.phase='map';s.currentNodeId=null;s.seed=`multi-map-${i}`;s.rngState=i;s.map[0].type='battle';
  const command={type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id} as const;
  const a=executeCommand(s,command),b=executeCommand(s,command);expect(a).toEqual(b);
  const enemies=a.state.enemies!;sizes.add(enemies.length);expect(enemies.length).toBeGreaterThanOrEqual(1);expect(enemies.length).toBeLessThanOrEqual(3);expect(new Set(enemies.map(e=>e.instanceId)).size).toBe(enemies.length);
  expect(a.events).toContainEqual(expect.objectContaining({type:'COMBAT_STARTED',enemies:expect.arrayContaining([expect.objectContaining({id:enemies[0].instanceId})])}));
 }
 expect(sizes.has(1)).toBe(true);expect(sizes.has(2)).toBe(true);
});
it('generates and reloads three-enemy floor-three encounters deterministically',async()=>{
 const {createRun}=await import('../engine');const {generateMap}=await import('../map');const {createRngState}=await import('../rng');
 let found=false;
 for(let i=0;i<250&&!found;i++){
  const s=createRun(`group-three-${i}`);s.floor=3;s.map=generateMap(s.rngState,3).map;s.currentNodeId=null;s.map[0].type='battle';s.rngState=createRngState(`group-roll-${i}`);
  const started=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id});
  if(started.state.enemies?.length!==3)continue;
  found=true;const restored=deserializeState(serializeState(started.state));expect(restored).toEqual(started.state);
  expect(started.events).toContainEqual(expect.objectContaining({type:'COMBAT_STARTED',enemies:expect.arrayContaining(started.state.enemies.map(e=>expect.objectContaining({id:e.instanceId,hp:e.hp,attack:e.attack})))}));
  expect(executeCommand(restored!,{type:'END_TURN'})).toEqual(executeCommand(started.state,{type:'END_TURN'}));
 }
 expect(found).toBe(true);
});
it('recycles a fully blocked chain only when no unplayed tile can connect',()=>{
 const s=combat();const chained=makeTile('placed',6,'neutral',6,'neutral');const blocked=makeTile('blocked',1,'neutral',1,'neutral');
 s.collection=[chained,blocked];s.hand=[blocked];s.deck=[];s.discard=[];s.chain=[{tileId:chained.id,left:chained.a,right:chained.b}];
 const r=executeCommand(s,{type:'END_TURN'});expect(r.events).toContainEqual({type:'CHAIN_RESET',count:1});expect(r.state.chain).toEqual([]);
 expect([...r.state.hand,...r.state.deck,...r.state.discard].map(t=>t.id).sort()).toEqual(['blocked','placed']);
 const match=makeTile('match',6,'neutral',2,'neutral');s.collection.push(match);s.deck=[match];
 const notStuck=executeCommand(s,{type:'END_TURN'});expect(notStuck.events.some(e=>e.type==='CHAIN_RESET')).toBe(false);expect(notStuck.state.chain).toHaveLength(1);
});
