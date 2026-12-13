import { pathToFileURL } from 'node:url';
import { CURSES } from '../engine/curses';
import type { CurseDef } from '../engine/curses';
import { CONFIG } from '../engine/config';
import { ENEMY_DEFS } from '../engine/enemies';
import type { EnemyDef } from '../engine/enemies';
import { ENGRAVINGS } from '../engine/engravings';
import type { EngravingDef } from '../engine/engravings';
import { RELIC_RARITIES } from '../engine/relic-offers';
import { RELIC_DEFS } from '../engine/relics';
import type { RelicDef, RelicRarity } from '../engine/relics';

type Weights=Record<RelicRarity,number>;
export interface ContentSnapshot {
  enemies:readonly EnemyDef[]; relics:readonly RelicDef[]; engravings:readonly EngravingDef[]; curses:readonly CurseDef[];
  stats:{battle:readonly number[][];elite:readonly number[][];boss:readonly number[][]};
  weights:Record<'reward'|'shop'|'boss',readonly Weights[]>;
  encounterSizeWeights:readonly (readonly number[])[]; encounterHpScale:readonly number[]; encounterAttackScale:readonly number[];
}
export function currentContent():ContentSnapshot {return {enemies:ENEMY_DEFS,relics:RELIC_DEFS,engravings:ENGRAVINGS,curses:CURSES,stats:{battle:CONFIG.regularStats,elite:CONFIG.eliteStats,boss:CONFIG.bossStats},weights:CONFIG.relicRarityWeights,encounterSizeWeights:CONFIG.encounterSizeWeights,encounterHpScale:CONFIG.encounterHpScale,encounterAttackScale:CONFIG.encounterAttackScale};}
/** Validates implemented M5 content checks; unsupported systems remain explicit errors. */
export function validateContent(content:ContentSnapshot):string[] {
  const errors:string[]=[];
  function ids(kind:string,items:readonly {id:string}[]){const seen=new Set<string>();for(const item of items){if(!item.id.trim())errors.push(`${kind}: blank ID`);else if(seen.has(item.id))errors.push(`${kind}: duplicate ID ${item.id}`);seen.add(item.id);}}
  ids('enemy',content.enemies);ids('relic',content.relics);ids('engraving',content.engravings);ids('curse',content.curses);
  for(const [kind,count] of [['battle',24],['elite',8],['boss',6]] as const){const actual=content.enemies.filter(x=>x.kind===kind).length;if(actual<count)errors.push(`${kind}: ${actual}/${count} definitions`);}
  if(content.relics.length<42)errors.push(`relic: ${content.relics.length}/42 definitions`);
  if(content.engravings.length<10)errors.push(`engraving: ${content.engravings.length}/10 definitions`);
  if(content.curses.length!==8)errors.push(`curse: ${content.curses.length}/8 definitions`);
  for(const enemy of content.enemies){
    if(!enemy.name.trim())errors.push(`enemy ${enemy.id}: missing name`);
    if(!enemy.floors.length||enemy.floors.some(f=>!Number.isInteger(f)||f<1||f>3))errors.push(`enemy ${enemy.id}: invalid floor pool`);
    const stats=content.stats[enemy.kind]?.[enemy.statsIndex];
    if(!stats||stats.length!==2||stats.some(n=>!Number.isFinite(n)||n<=0)) errors.push(`enemy ${enemy.id}: broken or invalid stats reference`);
    for(const effect of enemy.onDefeat??[])if(effect.action==='gain_curse'&&!content.curses.some(c=>c.id===effect.curseId))errors.push(`enemy ${enemy.id}: unknown curse ${effect.curseId}`);
    if(enemy.phases?.some(pattern=>!pattern.length||pattern.some(n=>!Number.isFinite(n)||n<=0)))errors.push(`enemy ${enemy.id}: invalid intent pattern`);
  }
  for(let floor=1;floor<=3;floor++)for(const kind of ['battle','boss'] as const)if(!content.enemies.some(e=>e.kind===kind&&e.floors.includes(floor)))errors.push(`floor ${floor}: no ${kind} encounter`);
  if(content.enemies.filter(e=>e.kind==='boss'&&e.floors.includes(3)).length<2)errors.push('floor 3: fewer than two bosses');
  for(const relic of content.relics){
    if(!relic.name.trim()||!relic.description.trim())errors.push(`relic ${relic.id}: missing tooltip`);
    if(!RELIC_RARITIES.includes(relic.rarity))errors.push(`relic ${relic.id}: invalid rarity`);
    for(const trigger of relic.triggers??[])if(!Number.isFinite(trigger.amount)||trigger.amount<0)errors.push(`relic ${relic.id}: invalid trigger amount`);
  }
  for(const engraving of content.engravings)if(!engraving.name.trim()||!engraving.description.trim())errors.push(`engraving ${engraving.id}: missing tooltip`);
  for(const curse of content.curses){
    if(!curse.name.trim()||!curse.description.trim())errors.push(`curse ${curse.id}: missing tooltip`);
    const stats=CONFIG.curseStats[curse.id];
    if(!stats||stats.pips.length!==2||stats.pips.some(n=>!Number.isInteger(n)||n<0||n>6)||!Number.isInteger(stats.selfDamage)||stats.selfDamage<0||!Number.isInteger(stats.chainPenalty)||stats.chainPenalty<0)errors.push(`curse ${curse.id}: invalid stats`);
    else if(curse.playable&&!stats.selfDamage&&!stats.chainPenalty)errors.push(`curse ${curse.id}: playable without a drawback`);
  }
  for(const pool of ['reward','shop','boss'] as const){
    if(content.weights[pool].length!==3)errors.push(`${pool}: expected three floor tables`);
    content.weights[pool].forEach((table,i)=>{
      const values=RELIC_RARITIES.map(r=>table[r]);
      if(values.some(n=>!Number.isFinite(n)||n<0)||Math.abs(values.reduce((a,b)=>a+b,0)-100)>1e-9)errors.push(`${pool} floor ${i+1}: invalid rarity weights`);
      if(pool!=='boss'&&table.boss!==0)errors.push(`${pool} floor ${i+1}: boss rarity is disallowed`);
      for(const rarity of RELIC_RARITIES)if(table[rarity]>0&&!content.relics.some(r=>r.rarity===rarity))errors.push(`${pool} floor ${i+1}: ${rarity} has no eligible relics`);
    });
  }
  if(content.encounterSizeWeights.length!==3)errors.push('encounter size: expected three floor tables');
  content.encounterSizeWeights.forEach((weights,i)=>{
    if(weights.length!==3||weights.some(n=>!Number.isFinite(n)||n<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-100)>1e-9)errors.push(`encounter size floor ${i+1}: invalid weights`);
  });
  for(const [label,scales] of [['HP',content.encounterHpScale],['attack',content.encounterAttackScale]] as const){
    if(scales.length!==3||scales.some(n=>!Number.isFinite(n)||n<=0))errors.push(`encounter ${label}: invalid scaling`);
  }
  // Do not silently pass checks for systems which have not been built.
  errors.push('curse acquisition through events is not implemented');
  errors.push('event definitions, conditions, outcomes and reachability are not implemented');
  errors.push('event animation coverage and content-art metadata are not yet verifiable');
  errors.push('multi-enemy encounter coverage and floor balance budgets are not yet implemented');
  return errors;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const errors=validateContent(currentContent());
  if(errors.length){console.error(`Content validation failed (${errors.length}):`);for(const error of errors)console.error(`- ${error}`);process.exitCode=1;}
  else console.log('Content validation passed.');
}
