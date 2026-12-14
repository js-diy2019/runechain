import type { AnimationSpeed } from '../presentation/queue';
export const SETTINGS_KEY='runechain.settings.v2';
export const LEGACY_SETTINGS_KEY='runechain.settings.v1';
export const HISTORY_KEY='runechain.history.v1';
export const SESSION_KEY='runechain.session.v1';
export interface Settings { unlockedDifficulty:number; reducedMotion:boolean; largeText:boolean; bestFloors:number; bestKills:number; musicVolume:number; sfxVolume:number; muted:boolean; animationSpeed:AnimationSpeed; tutorialComplete:boolean; hintsSeen:string[]; }
export interface RunRecord { id:string; seed:string; difficulty:number; floorsCleared:number; enemiesKilled:number; goldEarned:number; relicsCollected:number; outcome:'victory'|'defeat'; date:string; duration:number; }
export const defaultSettings:Settings={unlockedDifficulty:0,reducedMotion:false,largeText:false,bestFloors:0,bestKills:0,musicVolume:.25,sfxVolume:.6,muted:false,animationSpeed:'1x',tutorialComplete:false,hintsSeen:[]};
function volume(value:unknown, fallback:number){return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;}
export function readSettings(storage:Storage):Settings {
  try {
    const current=storage.getItem(SETTINGS_KEY);const legacy=current===null?storage.getItem(LEGACY_SETTINGS_KEY):null;
    const v=JSON.parse(current ?? legacy ?? '{}');
    const result:Settings={unlockedDifficulty:Number.isInteger(v.unlockedDifficulty)?Math.max(0,Math.min(10,v.unlockedDifficulty)):0,reducedMotion:v.reducedMotion===true,largeText:v.largeText===true,bestFloors:Number.isFinite(v.bestFloors)?v.bestFloors:0,bestKills:Number.isFinite(v.bestKills)?v.bestKills:0,musicVolume:volume(v.musicVolume,defaultSettings.musicVolume),sfxVolume:volume(v.sfxVolume,defaultSettings.sfxVolume),muted:v.muted===true,animationSpeed:['1x','2x','instant'].includes(v.animationSpeed)?v.animationSpeed:'1x',tutorialComplete:v.tutorialComplete===true,hintsSeen:Array.isArray(v.hintsSeen)?v.hintsSeen.filter((x:unknown)=>typeof x==='string'):[]};
    if(legacy!==null) { try {storage.setItem(SETTINGS_KEY,JSON.stringify(result));storage.removeItem(LEGACY_SETTINGS_KEY);} catch { /* keep legacy if migration cannot be written */ } }
    return result;
  } catch {return {...defaultSettings};}
}
function isRecord(value:unknown):value is RunRecord {
  if(!value || typeof value!=='object' || Array.isArray(value))return false;
  const v=value as Record<string,unknown>;
  const nonnegative=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  return typeof v.id==='string' && typeof v.seed==='string' && typeof v.date==='string' &&
    (v.outcome==='victory'||v.outcome==='defeat') && nonnegative(v.difficulty) &&
    nonnegative(v.floorsCleared) && nonnegative(v.enemiesKilled) && nonnegative(v.goldEarned) &&
    nonnegative(v.relicsCollected) && nonnegative(v.duration);
}
export function readHistory(storage:Storage):RunRecord[] { try {const v:unknown=JSON.parse(storage.getItem(HISTORY_KEY)??'[]');return Array.isArray(v)?v.filter(isRecord).slice(-50):[];}catch{return [];} }
export function readSession(storage:Storage):{id:string;started:number}|null {
  try {const value:unknown=JSON.parse(storage.getItem(SESSION_KEY)??'null');if(!value||typeof value!=='object'||Array.isArray(value))return null;const v=value as Record<string,unknown>;return typeof v.id==='string'&&typeof v.started==='number'&&Number.isFinite(v.started)&&v.started>=0?{id:v.id,started:v.started}:null;}catch{return null;}
}
export function appendHistory(storage:Storage, record:RunRecord):RunRecord[] {const history=readHistory(storage);if(!history.some(r=>r.id===record.id)) history.push(record);const result=history.slice(-50);storage.setItem(HISTORY_KEY,JSON.stringify(result));return result;}
