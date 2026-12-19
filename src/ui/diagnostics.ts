import type { GameEvent } from '../engine/events';

// Aggregate counters only. No payloads, seeds, identifiers, timestamps, or network transport.
export const DIAGNOSTICS_KEY='runechain.diagnostics.v1';
export interface Diagnostics {version:1; commands:number; rejected:number; runsStarted:number; runsWon:number; playerDeaths:number;}
export type DiagnosticsRead = {status:'ok';data:Diagnostics} | {status:'corrupt'|'unavailable'};
const empty=():Diagnostics=>({version:1,commands:0,rejected:0,runsStarted:0,runsWon:0,playerDeaths:0});
const keys=['commands','rejected','runsStarted','runsWon','playerDeaths'] as const;
export function readDiagnostics(storage:Storage):DiagnosticsRead {
 try {
  const raw=storage.getItem(DIAGNOSTICS_KEY);if(raw===null)return {status:'ok',data:empty()};
  const value:unknown=JSON.parse(raw);
  if(!value||typeof value!=='object'||Array.isArray(value))return {status:'corrupt'};
  const item=value as Record<string,unknown>;
  if(item.version!==1 || Object.keys(item).length!==keys.length+1 || keys.some(k=>!Number.isSafeInteger(item[k])||(item[k] as number)<0))return {status:'corrupt'};
  return {status:'ok',data:{version:1,commands:item.commands as number,rejected:item.rejected as number,runsStarted:item.runsStarted as number,runsWon:item.runsWon as number,playerDeaths:item.playerDeaths as number}};
 } catch(error) { return error instanceof SyntaxError?{status:'corrupt'}:{status:'unavailable'}; }
}
const inc=(n:number)=>Math.min(Number.MAX_SAFE_INTEGER,n+1);
/** Called only after opt-in. Unreadable records are preserved, never overwritten. */
export function recordDiagnostics(storage:Storage,events:readonly GameEvent[]):boolean {
 const result=readDiagnostics(storage);if(result.status!=='ok')return false;
 const data=result.data;data.commands=inc(data.commands);
 if(events.some(e=>e.type==='COMMAND_REJECTED'))data.rejected=inc(data.rejected);
 if(events.some(e=>e.type==='RUN_STARTED'))data.runsStarted=inc(data.runsStarted);
 if(events.some(e=>e.type==='RUN_WON'))data.runsWon=inc(data.runsWon);
 if(events.some(e=>e.type==='PLAYER_DIED'))data.playerDeaths=inc(data.playerDeaths);
 try {storage.setItem(DIAGNOSTICS_KEY,JSON.stringify(data));return true;}catch{return false;}
}
export function clearDiagnostics(storage:Storage):boolean {try{storage.removeItem(DIAGNOSTICS_KEY);return true;}catch{return false;}}
