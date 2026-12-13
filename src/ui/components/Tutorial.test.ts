import { expect, it } from 'vitest';
import { tutorialRun } from './Tutorial';
import { executeCommand } from '../../engine/engine';
it('scripted practice actions generate the documented reaction and engraving effects',()=>{
 let s=tutorialRun();
 for(let i=1;i<=3;i++){const r=executeCommand(s,{type:'PLAY_TILE',tileId:`lesson-${i}`,end:'right'});expect(r.events.some(e=>e.type==='COMMAND_REJECTED')).toBe(false);if(i===2)expect(r.events).toContainEqual(expect.objectContaining({type:'REACTION',element:'fire'}));if(i===3){expect(r.events).toContainEqual(expect.objectContaining({type:'REACTION',element:'frost'}));expect(r.events).toContainEqual(expect.objectContaining({type:'TILE_PLAYED',damage:11}));}s=r.state;}
 const discard=executeCommand(s,{type:'DISCARD_TILE',tileId:'lesson-4'});expect(discard.events.some(e=>e.type==='TILE_DISCARDED')).toBe(true);
 const end=executeCommand(discard.state,{type:'END_TURN'});expect(end.events.some(e=>e.type==='ENEMY_ATTACKED')).toBe(true);
});
