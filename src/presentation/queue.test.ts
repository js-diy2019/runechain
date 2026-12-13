import { describe,expect,it,vi } from 'vitest';
import { PresentationQueue } from './queue';
import { animationFor } from './registry';
import { createHash } from 'node:crypto';
import { createRun,executeCommand } from '../engine/engine';
import type { GameEvent } from '../engine/events';
import replay from '../engine/__tests__/golden-replay.json';
import type { GameCommand } from '../engine/types';

describe('presentation queue',()=>{
 it('handles each event type and flushes pending effects',()=>{
   const types:GameEvent['type'][]=['RUN_STARTED','COMBAT_STARTED','TILE_PLAYED','REACTION','ENEMY_DAMAGED','PLAYER_DAMAGED','BLOCK_GAINED','BURN_APPLIED','BURN_TICKED','TILE_DRAWN','CURSE_GAINED','CURSE_TRIGGERED','TILE_DISCARDED','ENEMY_ATTACKED','TURN_ENDED','ENEMY_DIED','REWARD_OFFERED','REWARD_CHOSEN','PLAYER_DIED','TILE_ENGRAVED','ENEMY_HEALED','PLAYER_WEAKENED','PHASE_CHANGE','MAP_NODE_CHOSEN','GOLD_GAINED','RELIC_GAINED','STRENGTH_GAINED','SHOP_PURCHASE','NODE_COMPLETED','RUN_WON','COMMAND_REJECTED'];
   for(const type of types)expect(animationFor({type,element:'fire'} as GameEvent).kind).toBeTruthy();
   vi.useFakeTimers();const q=new PresentationQueue();const spy=vi.fn();q.subscribe(spy);q.enqueue([{type:'RUN_WON'},{type:'PLAYER_DIED'}]);expect(spy).toHaveBeenCalledWith(expect.objectContaining({kind:'victory'}));q.skip();vi.runAllTimers();expect(spy).toHaveBeenLastCalledWith(null);q.dispose();vi.useRealTimers();
 });
 it('does not affect replay hashes at any speed or reduced-motion setting',()=>{
   const hashes:string[]=[];
   for(const [speed,reduced] of [['1x',false],['2x',false],['instant',false],['1x',true]] as const){let s=createRun(replay.seed);const q=new PresentationQueue();q.configure(speed,reduced);for(const c of replay.commands as GameCommand[]){const r=executeCommand(s,c);s=r.state;q.enqueue(r.events);}q.skip();q.dispose();hashes.push(createHash('sha256').update(JSON.stringify(s)).digest('hex'));}
   expect(new Set(hashes).size).toBe(1);expect(hashes[0]).toBe('44c981e807b3734b4111510a1cd57c42dbae73b9a08345a56d39452e6c591de5');
 });
});

describe('audio fallback',()=>{
 it('works silently when Web Audio is unavailable',async()=>{
   const {AudioManager}=await import('./audio');const audio=new AudioManager();
   audio.configure({musicVolume:.3,sfxVolume:.7,muted:true});await audio.unlock();expect(()=>audio.play('victory')).not.toThrow();audio.dispose();
 });
});
