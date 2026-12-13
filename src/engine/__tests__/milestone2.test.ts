import { describe, it, expect } from 'vitest';
import { createRun, executeCommand } from '../engine';
import { generateMap, legalMapNodes } from '../map';
import { createRngState } from '../rng';
import { CONFIG } from '../config';
import { makeState, makeTile } from './helpers';
import { ENEMY_DEFS, makeEnemy } from '../enemies';
import { RELIC_DEFS } from '../relics';
import { deserializeState, migrateV1, serializeState } from '../save';
import type { NodeType, RunState } from '../types';

function openNode(type: NodeType): RunState {
  const s = createRun('node-tests'); s.map[0].type=type;
  return executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;
}
describe('map',()=>{
  it('generates deterministic adjacent, connected columns and fixed bosses',()=>{
    const a=generateMap(createRngState('map'),2); expect(a).toEqual(generateMap(createRngState('map'),2));
    expect(a.map).toHaveLength(16);
    for (const node of a.map.filter(n=>n.type!=='boss')) {
      expect(node.next.length).toBeGreaterThan(0);
      for (const id of node.next) { const next=a.map.find(n=>n.id===id)!; expect(next.column).toBe(node.column+1); if(next.type!=='boss') expect(Math.abs(next.row-node.row)).toBeLessThanOrEqual(1); }
    }
    expect(generateMap(createRngState('map'),1).map.some(n=>n.type==='elite')).toBe(false);
  });
  it('rejects unknown, wrong-column and nonadjacent nodes',()=>{
    const s=createRun('nodes');
    expect(executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:'missing'}).state).toBe(s);
    expect(executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[3].id}).state).toBe(s);
    s.currentNodeId=s.map[0].id;
    expect(executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[5].id}).state).toBe(s);
    expect(legalMapNodes(s).map(n=>n.id)).toEqual(s.map[0].next);
  });
});
describe('economy and encounters',()=>{
  it('enforces affordability, single use and exact costs',()=>{
    const s=openNode('shop'); const offer=s.shopOffers[0];
    expect(executeCommand(s,{type:'BUY_SHOP_ITEM',offerId:offer.id}).state).toBe(s);
    s.gold=200;
    const a=executeCommand(s,{type:'BUY_SHOP_ITEM',offerId:offer.id}).state;
    expect(a.gold).toBe(200-offer.price); expect(a.collection.length).toBe(s.collection.length+1);
    expect(executeCommand(a,{type:'BUY_SHOP_ITEM',offerId:offer.id}).state).toBe(a);
    expect(executeCommand(a,{type:'LEAVE_SHOP'}).state.phase).toBe('map');
  });
  it('rest heals or removes exactly one tile, and refuses removal below five',()=>{
    const s=openNode('rest'); s.player.hp=1;
    const heal=executeCommand(s,{type:'REST_ACTION',action:'heal'}).state;
    expect(heal.player.hp).toBe(16); expect(heal.phase).toBe('map');
    expect(executeCommand(heal,{type:'REST_ACTION',action:'heal'}).state).toBe(heal);
    const id=s.collection[0].id;
    const removed=executeCommand(s,{type:'REST_ACTION',action:'remove_tile',tileId:id}).state;
    expect(removed.collection.some(t=>t.id===id)).toBe(false);
    s.collection=s.collection.slice(0,5);
    expect(executeCommand(s,{type:'REST_ACTION',action:'remove_tile',tileId:s.collection[0].id}).state).toBe(s);
    const shop=openNode('shop'); shop.gold=100; shop.collection=shop.collection.slice(0,5);
    expect(executeCommand(shop,{type:'BUY_SHOP_ITEM',offerId:'shop-remove',tileId:shop.collection[0].id}).state).toBe(shop);
  });
  it('treasure and elite/boss bonus relics are unowned and validate choices',()=>{
    const s=openNode('treasure'); expect(s.relicChoices).toHaveLength(2);
    expect(executeCommand(s,{type:'CHOOSE_TREASURE',relicId:'not-offered'}).state).toBe(s);
    const a=executeCommand(s,{type:'CHOOSE_TREASURE',relicId:s.relicChoices[0]}).state;
    expect(a.relics).toContain(s.relicChoices[0]); expect(a.phase).toBe('map');
    for(const kind of ['elite','boss'] as const) {
      const combat=makeState(); combat.enemy.kind=kind; combat.enemy.hp=1; combat.relics=['cinder-crown'];
      const win=executeCommand(combat,{type:'PLAY_TILE',tileId:combat.hand[0].id,end:'left'}).state;
      const reward=executeCommand(win,{type:'CHOOSE_REWARD',rewardId:'reward-heal'}).state;
      expect(reward.phase).toBe('relic_choice'); expect(reward.relicChoices).toHaveLength(2);
      expect(reward.relicChoices.every(id=>!reward.relics.includes(id))).toBe(true);
    }
  });
  it('strength adds to engine tile damage and boss changes visible intent at half health',()=>{
    const s=makeState(); s.enemy=makeEnemy(ENEMY_DEFS.find(d=>d.id==='boss-1')!,1); s.enemy.hp=45; s.hand=[makeTile('hit',3,'neutral',3,'neutral')]; s.player.strength=2;
    const r=executeCommand(s,{type:'PLAY_TILE',tileId:'hit',end:'left'});
    expect(r.state.enemy.hp).toBe(36); expect(r.events.some(e=>e.type==='PHASE_CHANGE')).toBe(true);
    expect(r.state.enemy.phaseIndex).toBe(1); expect(r.state.enemy.attack).toBe(Math.round(8*CONFIG.bossPatterns[0][1][0]));
  });
  it('migrates an M1 combat with all combat fields and v2 roundtrips',()=>{
    const s=makeState(); s.player.hp=23; s.enemy.hp=13; s.relics=['heavy-pips'];
    const old={version:1, seed:s.seed, rngState:s.rngState, nextTileId:s.nextTileId, phase:s.phase, player:{hp:23,maxHp:50,block:2}, enemy:s.enemy, combatIndex:s.combatIndex, turn:s.turn, collection:s.collection, deck:s.deck, hand:s.hand, discard:s.discard, chain:s.chain, relics:s.relics, rewardChoices:s.rewardChoices, discardedThisTurn:s.discardedThisTurn, log:s.log};
    const migrated=migrateV1(JSON.stringify(old));
    expect(migrated.player.hp).toBe(23); expect(migrated.enemy.hp).toBe(13); expect(migrated.hand).toEqual(s.hand);
    expect(migrated.phase).toBe('combat'); expect(migrated.currentNodeId).toBe(migrated.map[0].id);
    expect(executeCommand(migrated,{type:'PLAY_TILE',tileId:migrated.hand[0].id,end:'left'}).events.some(e=>e.type==='TILE_PLAYED')).toBe(true);
    expect(deserializeState(serializeState(migrated))).toEqual(migrated);
    expect(()=>migrateV1('{')).toThrow();
  });
  it('declares all content and unique relics',()=>{
    expect(ENEMY_DEFS.filter(e=>e.kind==='battle')).toHaveLength(12);
    expect(ENEMY_DEFS.filter(e=>e.kind==='elite')).toHaveLength(5);
    expect(ENEMY_DEFS.filter(e=>e.kind==='boss')).toHaveLength(4);
    expect(new Set(RELIC_DEFS.map(r=>r.id)).size).toBe(18);
  });
});

describe('relic trigger integration', () => {
  it('applies turn start, tile play and chain threshold strength through hooks', () => {
    const s=makeState(); s.relics=['guard-stone','tile-ward','chain-forge','strength-ring'];
    s.chain=[0,1,2].map(i=>({tileId:`p${i}`,left:{pips:3,element:'neutral' as const},right:{pips:3,element:'neutral' as const}}));
    s.hand=[makeTile('next',3,'neutral',2,'neutral')];
    const r=executeCommand(s,{type:'PLAY_TILE',tileId:'next',end:'right'}).state;
    expect(r.player.block).toBe(1); expect(r.player.strength).toBe(2);
    const next=executeCommand(r,{type:'END_TURN'}).state;
    expect(next.player.block).toBe(2);
  });
  it('applies kill healing and gold gain bonuses without recursion', () => {
    const s=makeState(); s.enemy.hp=1; s.player.hp=20; s.relics=['hunters-salve','gilded-purse'];
    const r=executeCommand(s,{type:'PLAY_TILE',tileId:s.hand[0].id,end:'left'}).state;
    expect(r.player.hp).toBe(23); expect(r.gold).toBe(30); expect(r.goldEarned).toBe(30);
  });
  it('applies combat start strength, relic gain healing and reaction gold', () => {
    const s=createRun('triggers'); s.map[0].type='battle'; s.relics=['battle-banner','strength-ring'];
    const c=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;
    expect(c.player.strength).toBe(2);
    const t=openNode('treasure'); t.player.hp=20; t.relics=['relic-chalice']; t.relicChoices=['heavy-pips'];
    expect(executeCommand(t,{type:'CHOOSE_TREASURE',relicId:t.relicChoices[0]}).state.player.hp).toBe(24);
    const r=makeState(); r.relics=['reaction-mint','gilded-purse'];
    r.chain=[{tileId:'prev',left:{pips:3,element:'fire'},right:{pips:3,element:'fire'}}];
    r.hand=[makeTile('next',3,'fire',2,'neutral')];
    expect(executeCommand(r,{type:'PLAY_TILE',tileId:'next',end:'right'}).state.gold).toBe(7);
  });
  it('enemy strength gift is telegraphed and goes through strength modifiers', () => {
    const s=makeState(); s.floor=2; s.enemy=makeEnemy(ENEMY_DEFS.find(d=>d.id==='elite-2')!,2); s.relics=['strength-ring'];
    expect(s.enemy.playerStrengthOnAttack).toBe(1);
    const r=executeCommand(s,{type:'END_TURN'}).state;
    expect(r.player.strength).toBe(2);
  });
  it('all four shop offers are priced and single-use', () => {
    let s=openNode('shop'); s.gold=1000; s.player.hp=10;
    for (const kind of ['tile','relic','remove','heal'] as const) {
      const offer=s.shopOffers.find(o=>o.kind===kind)!;
      const command={type:'BUY_SHOP_ITEM' as const,offerId:offer.id,tileId:s.collection[0].id};
      const before=s.gold; const result=executeCommand(s,command);
      expect(result.state.gold).toBe(before-CONFIG.shopPrices[kind]);
      s=result.state; expect(s.gold).toBeGreaterThanOrEqual(0);
      expect(executeCommand(s,command).state).toBe(s);
    }
    expect(s.player.hp).toBeGreaterThanOrEqual(35);
  });
});
