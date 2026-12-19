import type { AnimationSpeed } from '../presentation/queue';
export const SETTINGS_KEY='runechain.settings.v3';
export const V2_SETTINGS_KEY='runechain.settings.v2';
export const LEGACY_SETTINGS_KEY='runechain.settings.v1';
export const HISTORY_KEY='runechain.history.v1';
export const SESSION_KEY='runechain.session.v1';
export interface Settings { unlockedDifficulty:number; keyboardShortcuts:boolean; reducedMotion:boolean; largeText:boolean; bestFloors:number; bestKills:number; musicVolume:number; sfxVolume:number; muted:boolean; animationSpeed:AnimationSpeed; tutorialComplete:boolean; hintsSeen:string[]; }
export interface RunRecord { id:string; seed:string; difficulty:number; floorsCleared:number; enemiesKilled:number; goldEarned:number; relicsCollected:number; outcome:'victory'|'defeat'; date:string; duration:number; }
export const defaultSettings:Settings={unlockedDifficulty:0,keyboardShortcuts:true,reducedMotion:false,largeText:false,bestFloors:0,bestKills:0,musicVolume:.25,sfxVolume:.6,muted:false,animationSpeed:'1x',tutorialComplete:false,hintsSeen:[]};
function volume(value:unknown, fallback:number){return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;}
export interface SettingsLoadResult { settings: Settings; notice: string; canPersist: boolean; }
/** Never overwrite an unreadable current record; old records survive migration. */
export function loadSettings(storage:Storage):SettingsLoadResult {
  let key=SETTINGS_KEY, raw:string|null=null;
  try {
    for(const candidate of [SETTINGS_KEY,V2_SETTINGS_KEY,LEGACY_SETTINGS_KEY]) {
      const value=storage.getItem(candidate);
      if(value!==null){key=candidate;raw=value;break;}
    }
  } catch { return {settings:{...defaultSettings},notice:'Settings storage is unavailable; changes will not be saved.',canPersist:false}; }
  if(raw===null)return {settings:{...defaultSettings},notice:'',canPersist:true};
  let v:Record<string,unknown>;
  try {
    const parsed:unknown=JSON.parse(raw);
    if(!parsed || typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Invalid settings');
    v=parsed as Record<string,unknown>;
  } catch {
    return {settings:{...defaultSettings},notice:'Settings could not be read; the original was retained and settings changes will not be saved.',canPersist:false};
  }
  const count=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:0;
  const result:Settings={unlockedDifficulty:Math.min(10,count(v.unlockedDifficulty)),keyboardShortcuts:v.keyboardShortcuts!==false,reducedMotion:v.reducedMotion===true,largeText:v.largeText===true,bestFloors:count(v.bestFloors),bestKills:count(v.bestKills),musicVolume:volume(v.musicVolume,defaultSettings.musicVolume),sfxVolume:volume(v.sfxVolume,defaultSettings.sfxVolume),muted:v.muted===true,animationSpeed:v.animationSpeed==='2x'||v.animationSpeed==='instant'?v.animationSpeed:'1x',tutorialComplete:v.tutorialComplete===true,hintsSeen:Array.isArray(v.hintsSeen)?v.hintsSeen.filter((x:unknown):x is string=>typeof x==='string'):[]};
  if(key!==SETTINGS_KEY){
    try { storage.setItem(SETTINGS_KEY,JSON.stringify(result)); }
    catch { return {settings:result,notice:'Settings migrated in memory, but could not be saved; the original was retained.',canPersist:false}; }
  }
  return {settings:result,notice:'',canPersist:true};
}
export function readSettings(storage:Storage):Settings {return loadSettings(storage).settings;}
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
/** Do not overwrite unreadable or partly invalid history when recording a new run. */
export function appendHistory(storage:Storage, record:RunRecord):RunRecord[] {
  const raw=storage.getItem(HISTORY_KEY);
  let history:RunRecord[]=[];
  if(raw!==null){
    const parsed:unknown=JSON.parse(raw);
    if(!Array.isArray(parsed)||!parsed.every(isRecord))throw new Error('Run history is invalid');
    history=parsed;
  }
  if(!history.some(r=>r.id===record.id))history.push(record);
  const result=history.slice(-50);storage.setItem(HISTORY_KEY,JSON.stringify(result));return result;
}
