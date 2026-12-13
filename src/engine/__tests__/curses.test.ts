import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { CURSES, createCurseTile } from '../curses';
import { getLegalEnds } from '../chain';
import { executeCommand } from '../engine';
import { deserializeState, serializeState } from '../save';
import { makeState, makeTile } from './helpers';

describe('Blight tiles',()=>{
 it('has eight unique definitions with valid neutral tiles',()=>{
  expect(CURSES).toHaveLength(8);expect(new Set(CURSES.map(c=>c.id)).size).toBe(8);
  for(const c of CURSES){const tile=createCurseTile(`test-${c.id}`,c.id);expect(tile.curseId).toBe(c.id);expect(tile.a.element).toBe('neutral');expect(tile.b.element).toBe('neutral');expect(c.description).toBeTruthy();}
 });
 it('never allows unplayable blight even on an empty chain or with Wild',()=>{
  for(const def of CURSES.filter(c=>!c.playable)){
   const tile={...createCurseTile('blight',def.id),engraving:'wild' as const};const s=makeState({hand:[tile]});const before=JSON.stringify(s);
   expect(getLegalEnds([],tile)).toEqual([]);const result=executeCommand(s,{type:'PLAY_TILE',tileId:'blight',end:'right'});
   expect(result.state).toBe(s);expect(JSON.stringify(s)).toBe(before);expect(result.events).toContainEqual(expect.objectContaining({type:'COMMAND_REJECTED',reason:'This Blight tile cannot be played.'}));
  }
 });
 it('applies configured drawbacks to the played tile only and emits presentation events',()=>{
  for(const def of CURSES.filter(c=>c.playable)){
   const tile=createCurseTile('blight',def.id);const s=makeState({hand:[tile]});s.enemy.hp=200;s.enemy.maxHp=200;
   const stats=CONFIG.curseStats[def.id];const r=executeCommand(s,{type:'PLAY_TILE',tileId:'blight',end:'right'});
   expect(r.state.enemy.hp).toBe(200-tile.a.pips-tile.b.pips-Math.max(0,1-stats.chainPenalty));
   expect(r.state.player.hp).toBe(50-stats.selfDamage);expect(r.state.chain[0].curseId).toBe(def.id);
   expect(r.events).toContainEqual({type:'CURSE_TRIGGERED',tileId:'blight',curseId:def.id,hpCost:stats.selfDamage,chainPenalty:stats.chainPenalty});
  }
 });
 it('gives player death precedence on a lethal blight play',()=>{
  const tile=createCurseTile('blight','blood-pact');const s=makeState({hand:[tile]});s.player.hp=2;s.enemy.hp=1;
  const result=executeCommand(s,{type:'PLAY_TILE',tileId:tile.id,end:'right'});expect(result.state.phase).toBe('defeat');expect(result.state.player.hp).toBe(0);expect(result.events.some(e=>e.type==='PLAYER_DIED')).toBe(true);
 });
 it('clogs a hand slot, can be discarded, and survives save/reshuffle',()=>{
  const curse=createCurseTile('blight','ash-clog');const other=makeTile('other',1,'fire',2,'frost');
  const s=makeState({hand:[curse],deck:[],discard:[other],collection:[curse,other]});const r=executeCommand(s,{type:'DISCARD_TILE',tileId:'blight'});
  expect(r.state.hand).toHaveLength(1);expect([...r.state.hand,...r.state.deck,...r.state.discard].some(t=>t.curseId==='ash-clog')).toBe(true);
  const restored=deserializeState(serializeState(r.state));expect(restored).toEqual(r.state);
  const malformed=JSON.parse(serializeState(r.state));malformed.collection[0].curseId='not-a-curse';expect(deserializeState(JSON.stringify(malformed))).toBeNull();
 });
 it('removes blight at rest and shops while enforcing the minimum deck size',()=>{
  const curse=createCurseTile('blight','ash-clog');const s=makeState();s.collection[0]=curse;s.phase='rest';
  const removed=executeCommand(s,{type:'REST_ACTION',action:'remove_tile',tileId:'blight'});expect(removed.state.collection.some(t=>t.id==='blight')).toBe(false);
  const shop=makeState();shop.collection[0]=curse;shop.phase='shop';shop.gold=100;shop.shopOffers=[{id:'shop-remove',kind:'remove',price:75,purchased:false}];
  const bought=executeCommand(shop,{type:'BUY_SHOP_ITEM',offerId:'shop-remove',tileId:'blight'});expect(bought.state.collection.some(t=>t.id==='blight')).toBe(false);expect(bought.state.gold).toBe(25);
  const min=makeState();min.collection=[curse,...min.collection.slice(1,CONFIG.minDeckSize)];min.phase='rest';expect(executeCommand(min,{type:'REST_ACTION',action:'remove_tile',tileId:'blight'}).state).toBe(min);
 });
});
it('applies data-defined enemy and elite Blight rewards once on death',async()=>{
 const {ENEMY_DEFS,makeEnemy}=await import('../enemies');
 for(const [id,curseId] of [['regular-8','ash-clog'],['elite-1','blood-pact']] as const){
  const s=makeState();s.enemy=makeEnemy(ENEMY_DEFS.find(e=>e.id===id)!,2);s.enemy.hp=1;s.hand=[makeTile('strike',3,'neutral',3,'neutral')];
  const r=executeCommand(s,{type:'PLAY_TILE',tileId:'strike',end:'left'});
  expect(r.state.collection.filter(t=>t.curseId===curseId)).toHaveLength(1);expect(r.events).toContainEqual(expect.objectContaining({type:'CURSE_GAINED',curseId}));
  expect(r.state.discard.some(t=>t.curseId===curseId)).toBe(true);
 }
});
