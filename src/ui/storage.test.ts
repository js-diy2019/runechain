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
it('migrates v2 to v3 and retains the original and run save',async()=>{
  const {V2_SETTINGS_KEY,loadSettings}=await import('./storage');
  const legacy=JSON.stringify({unlockedDifficulty:7,largeText:true,muted:true,animationSpeed:'2x',hintsSeen:['map']});
  localStorage.setItem(V2_SETTINGS_KEY,legacy);localStorage.setItem(SAVE_KEY,'run');
  const result=loadSettings(localStorage);
  expect(result.settings).toMatchObject({unlockedDifficulty:7,largeText:true,muted:true,animationSpeed:'2x',keyboardShortcuts:true,hintsSeen:['map']});
  expect(result.canPersist).toBe(true);expect(localStorage.getItem(V2_SETTINGS_KEY)).toBe(legacy);expect(localStorage.getItem(SAVE_KEY)).toBe('run');
  expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual(result.settings);
});
it('retains malformed settings and refuses to overwrite them',async()=>{
  const {loadSettings,V2_SETTINGS_KEY}=await import('./storage');localStorage.setItem(SETTINGS_KEY,'null');localStorage.setItem(V2_SETTINGS_KEY,JSON.stringify({unlockedDifficulty:5}));
  const result=loadSettings(localStorage);expect(result.canPersist).toBe(false);expect(result.notice).toContain('original was retained');expect(localStorage.getItem(SETTINGS_KEY)).toBe('null');expect(result.settings.unlockedDifficulty).toBe(0);
});
it('uses migrated settings in memory when writing is blocked',async()=>{
  const {loadSettings,V2_SETTINGS_KEY}=await import('./storage');const raw=JSON.stringify({unlockedDifficulty:6,keyboardShortcuts:false});
  const fake={getItem:(key:string)=>key===V2_SETTINGS_KEY?raw:null,setItem:()=>{throw new Error('quota');}} as unknown as Storage;
  const result=loadSettings(fake);expect(result.settings.unlockedDifficulty).toBe(6);expect(result.settings.keyboardShortcuts).toBe(false);expect(result.canPersist).toBe(false);expect(result.notice).toContain('original was retained');
});
it('normalizes malformed individual fields without altering the run save',()=>{
  localStorage.setItem(SETTINGS_KEY,JSON.stringify({unlockedDifficulty:-3,bestFloors:Infinity,bestKills:2.5,musicVolume:2,sfxVolume:-1,hintsSeen:[1,'map'],keyboardShortcuts:false}));
  localStorage.setItem(SAVE_KEY,'untouched');expect(readSettings(localStorage)).toMatchObject({unlockedDifficulty:0,bestFloors:0,bestKills:0,musicVolume:1,sfxVolume:0,hintsSeen:['map'],keyboardShortcuts:false});expect(localStorage.getItem(SAVE_KEY)).toBe('untouched');
});
it('never overwrites unreadable or partly invalid history when appending',async()=>{
 const {HISTORY_KEY}=await import('./storage');const valid={id:'ok',seed:'a',difficulty:0,floorsCleared:0,enemiesKilled:0,goldEarned:0,relicsCollected:0,outcome:'defeat' as const,date:'today',duration:1};
 for(const raw of ['{broken','null',JSON.stringify([valid,{id:'damaged'}])]){
  localStorage.setItem(HISTORY_KEY,raw);expect(()=>appendHistory(localStorage,valid)).toThrow();expect(localStorage.getItem(HISTORY_KEY)).toBe(raw);
 }
});
it('does not write history when reading storage fails',async()=>{
 const setItem=()=>{throw Error('unexpected write')};const fake={getItem:()=>{throw Error('unavailable')},setItem} as unknown as Storage;
 const record={id:'ok',seed:'a',difficulty:0,floorsCleared:0,enemiesKilled:0,goldEarned:0,relicsCollected:0,outcome:'defeat' as const,date:'today',duration:1};
 expect(()=>appendHistory(fake,record)).toThrow('unavailable');
});
