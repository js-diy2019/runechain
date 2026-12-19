import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRun, executeCommand } from '../engine/engine';
import { deserializeState, serializeState } from '../engine/save';
import type { GameCommand, RunState } from '../engine/types';
import { ARCHETYPES, simulateRun } from './simulate';
import type { Archetype } from './simulate';
import { rulesFingerprint } from './simulate-v2';

export interface TraceCheck {checkpoints:number; phases:Record<string,number>; errors:string[];}
/** Re-run the same commands with and without a save/load before each command. */
export function verifyTrace(seed:string,difficulty:number,commands:readonly GameCommand[],expected:RunState,restore:(json:string)=>RunState|null=deserializeState):TraceCheck {
 let state=createRun(seed,difficulty);const phases:Record<string,number>={};let checkpoints=0;const errors:string[]=[];
 for(const [index,command] of commands.entries()){
  const serialized=serializeState(state);const loaded=restore(serialized);checkpoints++;phases[state.phase]=(phases[state.phase]??0)+1;
  if(!loaded || serializeState(loaded)!==serialized){errors.push(`checkpoint ${index} (${state.phase}): save round-trip mismatch`);break;}
  const original=executeCommand(state,command,10),resumed=executeCommand(loaded,command,10);
  if(original.events.some(e=>e.type==='COMMAND_REJECTED')){errors.push(`checkpoint ${index}: rejected ${command.type}`);break;}
  if(JSON.stringify(original)!==JSON.stringify(resumed)){errors.push(`checkpoint ${index} (${state.phase}): command or events differ after reload`);break;}
  state=original.state;
 }
 if(!errors.length && serializeState(state)!==serializeState(expected))errors.push('final state differs from simulated run');
 if(!errors.length){const serialized=serializeState(state);const loaded=restore(serialized);checkpoints++;phases[state.phase]=(phases[state.phase]??0)+1;if(!loaded||serializeState(loaded)!==serialized)errors.push(`final checkpoint (${state.phase}): save round-trip mismatch`);}
 return {checkpoints,phases,errors};
}
export interface ContinuityOptions {runsPerCell:number;seed:string;difficulties:number[];archetypes:Archetype[];}
export function verifyMatrix(options:ContinuityOptions,onGroup?:(archetype:Archetype,difficulty:number)=>void){
 if(!Number.isSafeInteger(options.runsPerCell)||options.runsPerCell<1||options.runsPerCell>100000||!options.seed.trim()||!options.difficulties.length||new Set(options.difficulties).size!==options.difficulties.length||options.difficulties.some(d=>!Number.isInteger(d)||d<0||d>10)||!options.archetypes.length||new Set(options.archetypes).size!==options.archetypes.length||options.archetypes.some(a=>!ARCHETYPES.includes(a)))throw Error('Invalid continuity matrix options');
 const phases:Record<string,number>={},samples:string[]=[];let runs=0,checkpoints=0,violations=0;
 for(const archetype of options.archetypes)for(const difficulty of options.difficulties){
  for(let i=0;i<options.runsPerCell;i++){
   const seed=`${options.seed}-${difficulty}-${archetype}-${i}`;const simulation=simulateRun(seed,difficulty,archetype);const trace=verifyTrace(seed,difficulty,simulation.commands,simulation.state);runs++;checkpoints+=trace.checkpoints;
   for(const [phase,count] of Object.entries(trace.phases))phases[phase]=(phases[phase]??0)+count;
   for(const error of [...simulation.violations,...trace.errors]){violations++;if(samples.length<25)samples.push(`${seed}: ${error}`);}
  }
  onGroup?.(archetype,difficulty);
 }
 return {version:1,seedScheme:'<seed>-<difficulty>-<archetype>-<index>',options,rulesFingerprint:rulesFingerprint(),verifierFingerprint:createHash('sha256').update(readFileSync(new URL('./verify-save-continuity.ts',import.meta.url))).digest('hex'),runs,checkpoints,phases,violations,samples};
}
function main(){
 try{
  const options:ContinuityOptions={runsPerCell:3,seed:'m6-save-continuity',difficulties:Array.from({length:11},(_,i)=>i),archetypes:[...ARCHETYPES]};let output:string|undefined;
  for(let i=0;i<process.argv.slice(2).length;i++){
   const args=process.argv.slice(2),flag=args[i];if(flag==='--help'){console.log('Usage: npm run verify:saves -- [--runs-per-cell N] [--seed PREFIX] [--json FILE]');return;}
   const value=args[++i];if(!value)throw Error(`Missing value for ${flag}`);
   if(flag==='--runs-per-cell')options.runsPerCell=Number(value);else if(flag==='--seed')options.seed=value;else if(flag==='--json')output=value;else throw Error(`Unknown flag ${flag}`);
  }
  const report=verifyMatrix(options,(archetype,difficulty)=>console.error(`Completed ${archetype} difficulty ${difficulty}`));
  if(output)writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(report.violations)process.exitCode=1;
 }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
