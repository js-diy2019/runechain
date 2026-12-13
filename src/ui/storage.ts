export const SETTINGS_KEY='runechain.settings.v1';
export const HISTORY_KEY='runechain.history.v1';
export const SESSION_KEY='runechain.session.v1';
export interface Settings { unlockedDifficulty:number; reducedMotion:boolean; largeText:boolean; bestFloors:number; bestKills:number; }
export interface RunRecord { id:string; seed:string; difficulty:number; floorsCleared:number; enemiesKilled:number; goldEarned:number; relicsCollected:number; outcome:'victory'|'defeat'; date:string; duration:number; }
export const defaultSettings:Settings={unlockedDifficulty:0,reducedMotion:false,largeText:false,bestFloors:0,bestKills:0};
export function readSettings(storage:Storage):Settings {
  try { const v=JSON.parse(storage.getItem(SETTINGS_KEY) ?? '{}');return {unlockedDifficulty:Number.isInteger(v.unlockedDifficulty)?Math.max(0,Math.min(10,v.unlockedDifficulty)):0,reducedMotion:v.reducedMotion===true,largeText:v.largeText===true,bestFloors:Number.isFinite(v.bestFloors)?v.bestFloors:0,bestKills:Number.isFinite(v.bestKills)?v.bestKills:0}; } catch {return {...defaultSettings};}
}
export function readHistory(storage:Storage):RunRecord[] { try {const v=JSON.parse(storage.getItem(HISTORY_KEY)??'[]');return Array.isArray(v)?v.filter(x=>x && typeof x.seed==='string' && typeof x.id==='string').slice(-50):[];}catch{return [];} }
export function appendHistory(storage:Storage, record:RunRecord):RunRecord[] {const history=readHistory(storage);if(!history.some(r=>r.id===record.id)) history.push(record);const result=history.slice(-50);storage.setItem(HISTORY_KEY,JSON.stringify(result));return result;}
