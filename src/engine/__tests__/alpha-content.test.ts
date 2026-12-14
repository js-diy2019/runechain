import {expect,it} from 'vitest';
import {ENGRAVINGS} from '../engravings';
import {executeCommand} from '../engine';
import {serializeState,deserializeState} from '../save';
import {makeState,makeTile} from './helpers';
import {RELIC_DEFS,getTriggers} from '../relics';
import {ENEMY_DEFS,makeEnemy,updateIntent} from '../enemies';

it('has the required unique catalogs and every enemy creates legal stats on its floors',()=>{
 expect(ENGRAVINGS).toHaveLength(10);expect(new Set(ENGRAVINGS.map(e=>e.id)).size).toBe(10);
 expect(RELIC_DEFS).toHaveLength(42);expect(new Set(RELIC_DEFS.map(e=>e.id)).size).toBe(42);
 for(const def of ENEMY_DEFS)for(const floor of def.floors){const e=makeEnemy(def,floor);expect(e.hp).toBeGreaterThan(0);expect(e.attack).toBeGreaterThan(0);updateIntent(e,floor);expect(Number.isFinite(e.attack)).toBe(true);}
});
it('new defensive engravings apply and survive save/load',()=>{
 for(const [id,key,expected] of [['warded','block',2],['mending','hp',1]] as const){
  const s=makeState();s.enemy.hp=100;s.enemy.maxHp=100;s.player.hp=20;s.hand=[{...makeTile('enchanted',2,'neutral',2,'neutral'),engraving:id}];s.collection=[...s.hand];
  const restored=deserializeState(serializeState(s));expect(restored).not.toBeNull();const r=executeCommand(restored!,{type:'PLAY_TILE',tileId:'enchanted',end:'left'});
  expect(r.state.player[key]).toBe(key==='hp'?20+expected:expected);
 }
});
it('new reaction engravings resolve the proper reaction element',()=>{
 for(const [id,element] of [['frostbound','frost'],['arcanist','arcane'],['voidbound','void']] as const){
  const s=makeState();s.enemy.hp=100;s.enemy.maxHp=100;s.chain=[{tileId:'previous',left:{pips:3,element},right:{pips:3,element}}];s.hand=[{...makeTile('magic',3,'neutral',2,'neutral'),engraving:id}];
  const r=executeCommand(s,{type:'PLAY_TILE',tileId:'magic',end:'right'});expect(r.events).toContainEqual(expect.objectContaining({type:'REACTION',element}));
 }
});
it('new relic triggers compose without recursively duplicating gold',()=>{
 const s=makeState();s.relics=['merchants-knot','treasury-aegis'];s.enemy.hp=100;s.enemy.maxHp=100;s.hand=[{...makeTile('golden',2,'neutral',2,'neutral'),engraving:'gilded'}];
 const r=executeCommand(s,{type:'PLAY_TILE',tileId:'golden',end:'left'});expect(r.state.gold).toBe(12);expect(r.state.player.block).toBe(2);
 expect(getTriggers(['arcane-battery'],'reaction')).toHaveLength(2);
});
