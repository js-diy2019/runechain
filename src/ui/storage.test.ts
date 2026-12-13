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
