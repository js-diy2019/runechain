import {describe,expect,it} from 'vitest';
import {createRun,executeCommand} from '../engine';
import {createCurseTile} from '../curses';
import {RUN_EVENTS} from '../run-events';
import {deserializeState,serializeState} from '../save';
import type {RunState} from '../types';

function active(id:string):RunState {
 const s=createRun(`event-${id}`);s.phase='event';s.currentNodeId=s.map[0].id;s.map[0].type='event';s.eventState={activeId:id,seenIds:[id]};return s;
}
describe('data-driven event nodes',()=>{
 it('selects event nodes deterministically and persists event state',()=>{
  const s=createRun('event-node');s.map[0].type='event';const command={type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id} as const;
  const a=executeCommand(s,command),b=executeCommand(s,command);expect(a).toEqual(b);expect(a.state.phase).toBe('event');
  expect(a.events).toContainEqual(expect.objectContaining({type:'EVENT_OPENED',eventId:a.state.eventState.activeId}));
  const restored=deserializeState(serializeState(a.state));expect(restored).toEqual(a.state);
  expect(executeCommand(restored!,{type:'CHOOSE_EVENT',choiceId:'leave'})).toEqual(executeCommand(a.state,{type:'CHOOSE_EVENT',choiceId:'leave'}));
 });
 it('provides a safe exit and completes each of the 20 definitions',()=>{
  expect(RUN_EVENTS).toHaveLength(20);
  for(const def of RUN_EVENTS){const state=active(def.id);const result=executeCommand(state,{type:'CHOOSE_EVENT',choiceId:'leave'});
   expect(result.state.phase).toBe('map');expect(result.state.eventState.activeId).toBeNull();expect(result.state.eventState.seenIds).toContain(def.id);
   expect(result.events).toContainEqual(expect.objectContaining({type:'EVENT_CHOSEN',eventId:def.id,choiceId:'leave'}));
  }
 });
 it('applies a gold/curse outcome once and rejects repeats',()=>{
  const state=active('ash-vault');const result=executeCommand(state,{type:'CHOOSE_EVENT',choiceId:'open'});
  expect(result.state.gold).toBe(45);expect(result.state.collection.filter(t=>t.curseId==='ash-clog')).toHaveLength(1);
  expect(result.events).toContainEqual(expect.objectContaining({type:'CURSE_GAINED',curseId:'ash-clog'}));
  expect(executeCommand(result.state,{type:'CHOOSE_EVENT',choiceId:'open'}).state).toBe(result.state);
 });
 it('rejects unaffordable and lethal costs without mutating anything',()=>{
  const gold=active('travelling-medic');gold.player.hp=10;const a=executeCommand(gold,{type:'CHOOSE_EVENT',choiceId:'treat'});expect(a.state).toBe(gold);expect(a.events[0].type).toBe('COMMAND_REJECTED');
  const hp=active('blood-altar');hp.player.hp=8;const b=executeCommand(hp,{type:'CHOOSE_EVENT',choiceId:'offer'});expect(b.state).toBe(hp);
  hp.player.hp=9;const c=executeCommand(hp,{type:'CHOOSE_EVENT',choiceId:'offer'});expect(c.state.player.hp).toBe(1);expect(c.state.gold).toBe(45);
 });
 it('removes only the selected owned Blight and validates before charging',()=>{
  const s=active('chain-smith');s.gold=20;s.collection.push(createCurseTile('blight-1','ash-clog'),createCurseTile('blight-2','blood-pact'));
  for(const tileId of [undefined,'missing',s.collection[0].id]){const r=executeCommand(s,{type:'CHOOSE_EVENT',choiceId:'repair',tileId});expect(r.state).toBe(s);expect(r.state.gold).toBe(20);}
  const result=executeCommand(s,{type:'CHOOSE_EVENT',choiceId:'repair',tileId:'blight-2'});
  expect(result.state.gold).toBe(0);expect(result.state.collection.some(t=>t.id==='blight-1')).toBe(true);expect(result.state.collection.some(t=>t.id==='blight-2')).toBe(false);
  expect(result.events).toContainEqual({type:'CURSE_REMOVED',tileId:'blight-2',curseId:'blood-pact'});
 });
 it('prevents removing below minimum deck size and rejects invalid saved events',()=>{
  const s=active('quiet-shrine');s.collection=s.collection.slice(0,4).concat(createCurseTile('curse','ash-clog'));
  expect(executeCommand(s,{type:'CHOOSE_EVENT',choiceId:'cleanse',tileId:'curse'}).state).toBe(s);
  expect(deserializeState(serializeState({...s,eventState:{activeId:'unknown',seenIds:[]}}))).toBeNull();
  expect(deserializeState(serializeState({...s,eventState:{activeId:null,seenIds:[]}}))).toBeNull();
 });
 it('does not repeat seen events while unseen definitions remain',()=>{
  const s=createRun('no-repeat');s.map[0].type='event';s.eventState.seenIds=RUN_EVENTS.slice(0,19).map(e=>e.id);
  const r=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id});expect(r.state.eventState.activeId).toBe(RUN_EVENTS[19].id);
 });
});
it('resolves every content choice under suitable conditions and preserves save validity',()=>{
 for(const def of RUN_EVENTS)for(const choice of def.choices){
  const s=active(def.id);s.gold=200;s.player.hp=20;s.collection.push(createCurseTile('owned-blight','ash-clog'));
  const tileId=choice.effects.some(e=>e.kind==='remove_curse')?'owned-blight':undefined;
  const result=executeCommand(s,{type:'CHOOSE_EVENT',choiceId:choice.id,tileId});
  expect(result.events.some(e=>e.type==='COMMAND_REJECTED'),`${def.id}/${choice.id}`).toBe(false);
  expect(result.state.phase).toBe('map');expect(deserializeState(serializeState(result.state))).toEqual(result.state);
 }
});
it('does not charge for removing the only playable tile',()=>{
 const s=active('chain-smith');s.gold=20;s.collection=Array.from({length:5},(_,i)=>createCurseTile(`clog-${i}`,'ash-clog')).concat(createCurseTile('only-playable','blood-pact'));
 const result=executeCommand(s,{type:'CHOOSE_EVENT',choiceId:'repair',tileId:'only-playable'});
 expect(result.state).toBe(s);expect(result.state.gold).toBe(20);expect(result.events[0].type).toBe('COMMAND_REJECTED');
});
