import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CONFIG } from '../engine/config';
import { pathToFileURL } from 'node:url';
import { ARCHETYPES, simulateRun } from './simulate';
import type { Archetype, SimulationResult } from './simulate';

export interface SimulationOptions {runs:number; difficulties:number[]; archetypes:Archetype[]; seed:string; seedMode?:'shared'|'independent';}
export interface GroupReport {archetype:Archetype;difficulty:number;runs:number;wins:number;winRate:number;meanFloor:number;meanGold:number;meanCommands:number;meanEnemyAttacksPerCombat:number;floorsCleared:number[];deathsByFloor:number[];rewards:Record<string,number>;relics:Record<string,number>;eventChoices:Record<string,number>;violations:number;violationSamples:string[];}
export interface SimulationReport {simulatorVersion:2;rulesFingerprint:string;balanceConfig:typeof CONFIG;seedScheme:string;options:SimulationOptions;groups:GroupReport[];totalRuns:number;totalViolations:number;}
const round=(n:number)=>Math.round(n*10000)/10000;
/** Content + engine source identity makes exported reports auditable across revisions. */
export function rulesFingerprint():string {
 const dir=new URL('../engine/',import.meta.url);const hash=createHash('sha256');
 for(const file of readdirSync(dir).filter(name=>name.endsWith('.ts')).sort())hash.update(file).update(readFileSync(new URL(file,dir)));
 for(const file of ['simulate.ts','simulate-v2.ts'])hash.update(file).update(readFileSync(new URL(file,import.meta.url)));
 return hash.update(JSON.stringify(CONFIG)).digest('hex');
}
/** Shared seeds allow paired strategy comparisons; independent mode uses distinct seed strings per cell. */
export function matrixSeed(options:SimulationOptions,archetype:Archetype,difficulty:number,index:number):string {
 return options.seedMode==='independent'?`${options.seed}-${difficulty}-${archetype}-${index}`:`${options.seed}-${difficulty}-${index}`;
}
export function simulateMatrix(options:SimulationOptions,onGroup?:(group:GroupReport)=>void):SimulationReport {
 const groups:GroupReport[]=[];
 for(const archetype of options.archetypes)for(const difficulty of options.difficulties){
  const group:GroupReport={archetype,difficulty,runs:options.runs,wins:0,winRate:0,meanFloor:0,meanGold:0,meanCommands:0,meanEnemyAttacksPerCombat:0,floorsCleared:[0,0,0,0],deathsByFloor:[0,0,0],rewards:{},relics:{},eventChoices:{},violations:0,violationSamples:[]};let attacks=0,combats=0;
  for(let i=0;i<options.runs;i++){
   const seed=matrixSeed(options,archetype,difficulty,i);const r:SimulationResult=simulateRun(seed,difficulty,archetype);
   if(r.state.phase==='victory')group.wins++;else if(r.state.phase==='defeat')group.deathsByFloor[r.state.floor-1]++;
   group.floorsCleared[r.state.floorsCleared]++;group.meanFloor+=r.state.floor;group.meanGold+=r.state.goldEarned;group.meanCommands+=r.commands.length;attacks+=r.combatTurns;combats+=r.combats;
   for(const [key,value] of Object.entries(r.rewards))group.rewards[key]=(group.rewards[key]??0)+value;
   for(const [key,value] of Object.entries(r.relics))group.relics[key]=(group.relics[key]??0)+value;
   for(const command of r.commands)if(command.type==='CHOOSE_EVENT')group.eventChoices[command.choiceId]=(group.eventChoices[command.choiceId]??0)+1;
   group.violations+=r.violations.length;
   for(const error of r.violations)if(group.violationSamples.length<10)group.violationSamples.push(`${seed}: ${error}`);
  }
  group.winRate=round(group.wins/options.runs);group.meanFloor=round(group.meanFloor/options.runs);group.meanGold=round(group.meanGold/options.runs);group.meanCommands=round(group.meanCommands/options.runs);group.meanEnemyAttacksPerCombat=round(attacks/(combats||1));groups.push(group);onGroup?.(group);
 }
 return {simulatorVersion:2,rulesFingerprint:rulesFingerprint(),balanceConfig:JSON.parse(JSON.stringify(CONFIG)) as typeof CONFIG,seedScheme:options.seedMode==='independent'?'<seed>-<difficulty>-<archetype>-<run index>; distinct across archetypes':'<seed>-<difficulty>-<run index>; shared across archetypes',options,groups,totalRuns:groups.length*options.runs,totalViolations:groups.reduce((n,g)=>n+g.violations,0)};
}
const usage='Usage: npm run simulate:v2 -- [--runs N] [--difficulties 0,1,...,10|all] [--archetypes aggressive,defensive,economy,elemental,engraver,survival|all] [--seed PREFIX] [--seed-mode shared|independent] [--json FILE] [--csv FILE]';
export function parseArgs(args:string[]):{options:SimulationOptions;json?:string;csv?:string;help:boolean} {
 const out:{options:SimulationOptions;json?:string;csv?:string;help:boolean}={options:{runs:50,difficulties:[0,5,10],archetypes:[...ARCHETYPES],seed:'m5-v2'},help:false};
 for(let i=0;i<args.length;i++){
  const flag=args[i];if(flag==='--help'){out.help=true;continue;}const value=args[++i];if(!value)throw Error(`Missing value for ${flag}`);
  switch(flag){
   case '--runs':out.options.runs=Number(value);break;
   case '--difficulties':if(value!=='all'&&value.split(',').some(part=>!/^\d+$/.test(part)))throw Error('Difficulties must be integers');out.options.difficulties=value==='all'?Array.from({length:11},(_,n)=>n):value.split(',').map(Number);break;
   case '--archetypes':out.options.archetypes=value==='all'?[...ARCHETYPES]:value.split(',') as Archetype[];break;
   case '--seed':out.options.seed=value;break;
   case '--seed-mode':if(value!=='shared'&&value!=='independent')throw Error('Seed mode must be shared or independent');out.options.seedMode=value;break;
   case '--json':out.json=value;break;
   case '--csv':out.csv=value;break;
   default:throw Error(`Unknown flag ${flag}`);
  }
 }
 const {runs,difficulties,archetypes,seed}=out.options;
 if(!Number.isSafeInteger(runs)||runs<1||runs>100000)throw Error('Runs must be an integer between 1 and 100000 per matrix cell');
 if(!difficulties.length||difficulties.some(d=>!Number.isInteger(d)||d<0||d>10)||new Set(difficulties).size!==difficulties.length)throw Error('Difficulties must be unique integers from 0 to 10');
 if(!archetypes.length||archetypes.some(a=>!ARCHETYPES.includes(a))||new Set(archetypes).size!==archetypes.length)throw Error('Unknown or duplicate archetype');
 if(!seed.trim())throw Error('Seed prefix cannot be empty');
 return out;
}
export function toCsv(report:SimulationReport):string {
 const fields=['archetype','difficulty','runs','wins','winRate','meanFloor','meanGold','meanCommands','meanEnemyAttacksPerCombat','violations'] as const;
 return [fields.join(','),...report.groups.map(group=>fields.map(field=>group[field]).join(','))].join('\n')+'\n';
}
function main(){
 try{
  const args=parseArgs(process.argv.slice(2));if(args.help){console.log(usage);return;}
  const report=simulateMatrix(args.options,group=>console.error(`Completed ${group.archetype} difficulty ${group.difficulty}: ${group.runs} runs, ${group.violations} violations`));
  console.log(toCsv(report).trimEnd());console.log(`Total: ${report.totalRuns} runs; invariant violations: ${report.totalViolations}`);
  if(args.json)writeFileSync(args.json,JSON.stringify(report,null,2)+'\n');if(args.csv)writeFileSync(args.csv,toCsv(report));
  if(report.totalViolations)process.exitCode=1;
 }catch(error){console.error(error instanceof Error?error.message:String(error));console.error(usage);process.exitCode=1;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main();
