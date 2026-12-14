import { describe, expect, it } from 'vitest';
import { createRun, executeCommand } from '../engine';
import { getLegalEnds } from '../chain';
import { makeState, makeTile } from './helpers';
import { CONFIG } from '../config';
import { ENEMY_DEFS, makeEnemy } from '../enemies';
import { migrateV1, migrateV2, deserializeState, serializeState } from '../save';
import type { EngravingId } from '../engravings';

function setup(id: EngravingId, element: 'fire'|'frost'|'void' = 'fire') {
  const s=makeState(); s.enemy.hp=100;s.enemy.maxHp=100;
  s.chain=[{tileId:'old',left:{pips:3,element},right:{pips:3,element}}];
  s.hand=[{...makeTile('new',3,id==='kindled'?'neutral':element,2,'neutral'),engraving:id}];
  return s;
}
describe('engravings',()=>{
  it('sharpened adds damage, gilded gains gold',()=>{
    const s=setup('sharpened'); expect(executeCommand(s,{type:'PLAY_TILE',tileId:'new',end:'right'}).state.enemy.hp).toBe(87);
    const g=setup('gilded'); expect(executeCommand(g,{type:'PLAY_TILE',tileId:'new',end:'right'}).state.gold).toBe(10);
  });
  it('kindled changes reaction elements on either side',()=>{
    const s=setup('kindled'); expect(executeCommand(s,{type:'PLAY_TILE',tileId:'new',end:'right'}).state.enemy.burnStacks).toBe(1);
    const b=setup('wild'); b.chain[0].engraving='kindled'; b.chain[0].right.element='neutral';
    expect(executeCommand(b,{type:'PLAY_TILE',tileId:'new',end:'right'}).state.enemy.burnStacks).toBe(1);
  });
  it('echo repeats at half after relic modifiers, rounding down',()=>{
    const s=setup('echo');s.relics=['cinder-crown'];const a=executeCommand(s,{type:'PLAY_TILE',tileId:'new',end:'right'}).state;
    expect(a.enemy.hp).toBe(84); expect(a.enemy.burnStacks).toBe(1);
    const b=setup('echo','frost'); expect(executeCommand(b,{type:'PLAY_TILE',tileId:'new',end:'right'}).state.player.block).toBe(4);
  });
  it('wild attaches unmatched pips without suppressing a matching element reaction',()=>{
    const s=setup('wild');s.hand[0].a.pips=1;
    expect(getLegalEnds(s.chain,s.hand[0])).toEqual(['left','right']);
    expect(executeCommand(s,{type:'PLAY_TILE',tileId:'new',end:'right'}).state.enemy.burnStacks).toBe(1);
  });
  it('only engraves an eligible tile with an offered engraving and persists across copies',()=>{
    const s=makeState();s.phase='reward';s.rewardChoices=[{id:'reward-engrave',kind:'engrave',label:'Engrave',description:''}];
    const a=executeCommand(s,{type:'CHOOSE_REWARD',rewardId:'reward-engrave'}).state;
    expect(a.phase).toBe('engrave');expect(a.engravingChoices).toHaveLength(2);
    const t=a.hand[0]; const bad=executeCommand(a,{type:'ENGRAVE_TILE',tileId:t.id,engravingId:'unknown'});expect(bad.state).toBe(a);
    const b=executeCommand(a,{type:'ENGRAVE_TILE',tileId:t.id,engravingId:a.engravingChoices[0]}).state;
    expect(b.collection.find(x=>x.id===t.id)?.engraving).toBe(a.engravingChoices[0]);expect(b.hand[0].engraving).toBe(a.engravingChoices[0]);
    expect(executeCommand(b,{type:'ENGRAVE_TILE',tileId:t.id,engravingId:a.engravingChoices[0]}).state).toBe(b);
  });
});
it('scales difficulty and enforces the supplied unlock boundary',()=>{
  const s=createRun('x'); expect(executeCommand(s,{type:'START_RUN',seed:'x',difficulty:1}).events[0].type).toBe('COMMAND_REJECTED');
  expect(executeCommand(s,{type:'START_RUN',seed:'x',difficulty:1},1).state.difficulty).toBe(1);
  const d=ENEMY_DEFS[0]; expect(makeEnemy(d,1,10).hp).toBe(Math.round(makeEnemy(d,1).hp*(1+10*CONFIG.difficultyHpPerLevel))); expect(createRun('x',1)).not.toEqual(s);
});
it('migrates v1 and v2 and round-trips v3',()=>{
  const s=createRun('save');const v2={...s,version:2};const migrated=migrateV2(JSON.stringify(v2));
  expect(migrated.difficulty).toBe(0); expect(deserializeState(serializeState(migrated))).toEqual(migrated);
  const v1={...s,version:1,phase:'combat',player:{hp:25,maxHp:50,block:0}};
  expect(migrateV1(JSON.stringify(v1)).version).toBe(4);
});
it('new enemy debuff and healing are telegraphed and applied',()=>{
  const s=makeState();s.floor=2;s.enemy=makeEnemy(ENEMY_DEFS.find(d=>d.id==='regular-8')!,2);s.hand=[makeTile('x',3,'neutral',3,'neutral')];
  expect(s.enemy.debuffOnAttack).toBe(2);let a=executeCommand(s,{type:'END_TURN'}).state; expect(a.player.weakness).toBe(2);
  const hp=a.enemy.hp;a=executeCommand(a,{type:'PLAY_TILE',tileId:'x',end:'right'}).state; expect(a.enemy.hp).toBe(hp-5);expect(a.player.weakness).toBe(0);
  const h=makeState();h.floor=2;h.enemy=makeEnemy(ENEMY_DEFS.find(d=>d.id==='regular-9')!,2);h.enemy.hp-=10;
  expect(executeCommand(h,{type:'END_TURN'}).state.enemy.hp).toBe(h.enemy.hp+4);
});
it('engraved tiles survive discard and reshuffle and leave with removal',()=>{
  const s=makeState(); const tile={...s.hand[0],engraving:'wild' as const};
  s.hand=[tile];s.collection=[tile,...s.collection.filter(t=>t.id!==tile.id)];s.deck=[];s.discard=[];
  const a=executeCommand(s,{type:'DISCARD_TILE',tileId:tile.id}).state;
  expect(a.hand[0].engraving).toBe('wild');
  a.phase='rest';
  const b=executeCommand(a,{type:'REST_ACTION',action:'remove_tile',tileId:tile.id}).state;
  expect(b.collection.find(t=>t.id===tile.id)).toBeUndefined();
});
