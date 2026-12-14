// @vitest-environment jsdom
import { it, expect, beforeEach } from 'vitest';
import { appendHistory, readHistory, readSettings, SETTINGS_KEY } from './storage';
import { SAVE_KEY } from '../engine/save';
beforeEach(()=>localStorage.clear());
it('caps history at 50 and settings writes leave run save alone',()=>{
  localStorage.setItem(SAVE_KEY,'run');localStorage.setItem(SETTINGS_KEY,JSON.stringify({unlockedDifficulty:3,largeText:true}));
  for(let i=0;i<55;i++) appendHistory(localStorage,{id:String(i),seed:String(i),difficulty:0,floorsCleared:0,enemiesKilled:0,goldEarned:0,relicsCollected:0,outcome:'defeat',date:'2026-01-01',duration:100});
  expect(readHistory(localStorage)).toHaveLength(50);expect(readHistory(localStorage)[0].seed).toBe('5');
  expect(readSettings(localStorage).unlockedDifficulty).toBe(3);expect(localStorage.getItem(SAVE_KEY)).toBe('run');
});
it('migrates v1 settings without touching the run save',async()=>{
  const {LEGACY_SETTINGS_KEY}=await import('./storage');localStorage.setItem(LEGACY_SETTINGS_KEY,JSON.stringify({unlockedDifficulty:4,largeText:true}));localStorage.setItem(SAVE_KEY,'unchanged');
  const migrated=readSettings(localStorage);expect(migrated.unlockedDifficulty).toBe(4);expect(migrated.largeText).toBe(true);expect(migrated.animationSpeed).toBe('1x');expect(migrated.tutorialComplete).toBe(false);expect(localStorage.getItem(SETTINGS_KEY)).not.toBeNull();expect(localStorage.getItem(SAVE_KEY)).toBe('unchanged');
});
it('ignores malformed history records and corrupt session data independently',async()=>{
  const {HISTORY_KEY,SESSION_KEY,readSession}=await import('./storage');
  const valid={id:'good',seed:'seed',difficulty:1,floorsCleared:2,enemiesKilled:3,goldEarned:10,relicsCollected:1,outcome:'victory',date:'today',duration:100};
  localStorage.setItem(SAVE_KEY,'untouched');localStorage.setItem(HISTORY_KEY,JSON.stringify([valid,{id:'bad',seed:'seed',duration:'bogus'},null,[]]));
  localStorage.setItem(SESSION_KEY,JSON.stringify({id:'bad',started:'not a time'}));
  expect(readHistory(localStorage)).toEqual([valid]);expect(readSession(localStorage)).toBeNull();expect(localStorage.getItem(SAVE_KEY)).toBe('untouched');
  localStorage.setItem(SESSION_KEY,JSON.stringify({id:'ok',started:100}));expect(readSession(localStorage)).toEqual({id:'ok',started:100});
});
