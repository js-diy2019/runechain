import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import { CONTENT_ART } from '../presentation/content-art';
import { animationFor } from '../presentation/registry';
import type { GameEvent } from '../engine/events';
import { generateMap } from '../engine/map';
import { createRngState } from '../engine/rng';
import { ENCOUNTER_BUDGETS } from './content-budgets';
import { CURSES } from '../engine/curses';
import type { CurseDef } from '../engine/curses';
import { CONFIG } from '../engine/config';
import { ENEMY_DEFS } from '../engine/enemies';
import type { EnemyDef } from '../engine/enemies';
import { ENGRAVINGS } from '../engine/engravings';
import type { EngravingDef } from '../engine/engravings';
import { RUN_EVENTS } from '../engine/run-events';
import type { RunEventDef } from '../engine/run-events';
import { RELIC_RARITIES } from '../engine/relic-offers';
import { RELIC_DEFS } from '../engine/relics';
import type { RelicDef, RelicRarity } from '../engine/relics';

type Weights=Record<RelicRarity,number>;
export interface ContentSnapshot {
  events:readonly RunEventDef[]; enemies:readonly EnemyDef[]; relics:readonly RelicDef[]; engravings:readonly EngravingDef[]; curses:readonly CurseDef[];
  stats:{battle:readonly number[][];elite:readonly number[][];boss:readonly number[][]};
  weights:Record<'reward'|'shop'|'boss',readonly Weights[]>;
  art:Record<keyof typeof CONTENT_ART,string>; budgets:readonly {maxHp:number;maxAttack:number}[];
  encounterSizeWeights:readonly (readonly number[])[]; encounterHpScale:readonly number[]; encounterAttackScale:readonly number[];
}
export function currentContent():ContentSnapshot {return {events:RUN_EVENTS,enemies:ENEMY_DEFS,relics:RELIC_DEFS,engravings:ENGRAVINGS,curses:CURSES,stats:{battle:CONFIG.regularStats,elite:CONFIG.eliteStats,boss:CONFIG.bossStats},weights:CONFIG.relicRarityWeights,art:CONTENT_ART,budgets:ENCOUNTER_BUDGETS,encounterSizeWeights:CONFIG.encounterSizeWeights,encounterHpScale:CONFIG.encounterHpScale,encounterAttackScale:CONFIG.encounterAttackScale};}
/** Validates implemented M5 content checks; unsupported systems remain explicit errors. */
export function validateContent(content:ContentSnapshot):string[] {
  const errors:string[]=[];
  function ids(kind:string,items:readonly {id:string}[]){const seen=new Set<string>();for(const item of items){if(!item.id.trim())errors.push(`${kind}: blank ID`);else if(seen.has(item.id))errors.push(`${kind}: duplicate ID ${item.id}`);seen.add(item.id);}}
  ids('event',content.events);ids('enemy',content.enemies);ids('relic',content.relics);ids('engraving',content.engravings);ids('curse',content.curses);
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
  if(content.events.length<18||content.events.length>22)errors.push(`event: ${content.events.length}/18–22 definitions`);
  for(const event of content.events){
    if(!event.name.trim()||!event.description.trim())errors.push(`event ${event.id}: missing tooltip`);
    if(!Number.isFinite(event.weight)||event.weight<=0)errors.push(`event ${event.id}: invalid weight`);
    if(!event.floors.length||event.floors.some(f=>!Number.isInteger(f)||f<1||f>3))errors.push(`event ${event.id}: invalid floor pool`);
    ids(`event ${event.id} choice`,event.choices);
    if(!event.choices.some(c=>!c.condition&&!c.cost&&c.effects.length===0))errors.push(`event ${event.id}: no unconditional safe exit`);
    for(const choice of event.choices){
      if(!choice.label.trim()||!choice.description.trim())errors.push(`event ${event.id}/${choice.id}: missing tooltip`);
      if(choice.condition&&!['has_curse','missing_hp'].includes(choice.condition.kind))errors.push(`event ${event.id}/${choice.id}: invalid condition`);
      if(choice.cost&&Object.entries(choice.cost).some(([key,value])=>!['gold','hp'].includes(key)||!Number.isInteger(value)||value<=0))errors.push(`event ${event.id}/${choice.id}: invalid cost`);
      for(const effect of choice.effects){
        if(!['gold','heal','curse','remove_curse'].includes(effect.kind))errors.push(`event ${event.id}/${choice.id}: invalid effect`);
        if((effect.kind==='gold'||effect.kind==='heal')&&(!Number.isInteger(effect.amount)||effect.amount<=0))errors.push(`event ${event.id}/${choice.id}: invalid effect amount`);
        if(effect.kind==='curse'&&!content.curses.some(c=>c.id===effect.curseId))errors.push(`event ${event.id}/${choice.id}: unknown curse ${effect.curseId}`);
        if(effect.kind==='remove_curse'&&choice.condition?.kind!=='has_curse')errors.push(`event ${event.id}/${choice.id}: removal lacks curse condition`);
      }
    }
  }
  for(let floor=1;floor<=3;floor++)if(!content.events.some(e=>e.weight>0&&e.floors.includes(floor)))errors.push(`floor ${floor}: no event`);
  // Procedural renderers cover all IDs in each category. These checks confirm
  // the registered renderer source exists; visual quality still needs review.
  for(const kind of ['enemy','event','relic','engraving','curse'] as const){
    const path=content.art[kind];
    if(!path || !existsSync(new URL(path,import.meta.url)))errors.push(`${kind}: missing art renderer`);
  }
  const animationSamples:GameEvent[]=[
    {type:'EVENT_OPENED',eventId:'sample',name:'Event'}, {type:'EVENT_CHOSEN',eventId:'sample',choiceId:'leave'},
    {type:'CURSE_GAINED',tileId:'sample',curseId:'ash-clog'}, {type:'CURSE_REMOVED',tileId:'sample',curseId:'ash-clog'},
    {type:'GOLD_SPENT',amount:1}, {type:'GOLD_GAINED',amount:1}, {type:'PLAYER_DAMAGED',amount:1,source:'Event'},
    {type:'PLAYER_HEALED',amount:1}, {type:'NODE_COMPLETED',nodeType:'event'}, {type:'CHAIN_RESET',count:1},
  ];
  for(const event of animationSamples){try{const cue=animationFor(event);if(!cue.kind||!cue.label||!Number.isFinite(cue.duration)||cue.duration<0)errors.push(`animation ${event.type}: invalid descriptor`);}catch{errors.push(`animation ${event.type}: missing mapping`);}}

  // Validate reachability on reproducible generated maps. This samples the
  // generator; it is not a formal proof for every possible seed.
  for(let floor=1;floor<=3;floor++)for(let sample=0;sample<16;sample++){
    const {map}=generateMap(createRngState(`validator-${floor}-${sample}`),floor);
    const reachable=new Set(map.filter(node=>node.column===0).map(node=>node.id));
    for(let col=0;col<CONFIG.mapColumns;col++)for(const node of map.filter(n=>n.column===col&&reachable.has(n.id)))for(const id of node.next)reachable.add(id);
    const boss=map.find(node=>node.type==='boss');
    if(!boss||!reachable.has(boss.id))errors.push(`floor ${floor} sample ${sample}: boss unreachable`);
    for(const node of map.filter(n=>n.type!=='boss')){
      if(!node.next.length||node.next.some(id=>!map.some(n=>n.id===id&&n.column===node.column+1)))errors.push(`floor ${floor} sample ${sample}: broken map link ${node.id}`);
    }
  }
  if(!content.encounterSizeWeights.some(row=>(row[1]??0)>0)||!content.encounterSizeWeights.some(row=>(row[2]??0)>0))errors.push('encounters: groups of two and three must be reachable');
  if(content.budgets.length!==3)errors.push('encounter budget: expected three floors');
  for(let floor=1;floor<=3;floor++){
    const budget=content.budgets[floor-1];
    if(!budget||!Number.isFinite(budget.maxHp)||budget.maxHp<=0||!Number.isFinite(budget.maxAttack)||budget.maxAttack<=0){errors.push(`floor ${floor}: invalid encounter budget`);continue;}
    for(const kind of ['battle','elite','boss'] as const){
      if(kind==='elite'&&floor===1)continue;
      const defs=content.enemies.filter(e=>e.kind===kind&&e.floors.includes(floor));
      if(!defs.length){errors.push(`floor ${floor}: no ${kind} encounter`);continue;}
      for(const def of defs){
        const stats=content.stats[kind]?.[def.statsIndex];if(!stats||stats.length!==2)continue;
        const baseHp=Math.round(stats[0]*CONFIG.floorHpMultiplier[floor-1]);
        const baseAttack=Math.round(stats[1]*CONFIG.floorAttackMultiplier[floor-1]);
        const maxPattern=Math.max(1,...(def.phases?.flat()??[1]));
        for(let size=1;size<=3;size++){
          if(kind==='boss'&&size!==1)continue;
          if(kind!=='boss'&&!(content.encounterSizeWeights[floor-1]?.[size-1]>0))continue;
          const hp=Math.max(1,Math.round(baseHp*content.encounterHpScale[size-1]))*size;
          const attack=Math.max(1,Math.round(Math.round(baseAttack*maxPattern)*content.encounterAttackScale[size-1]))*size;
          if(hp>budget.maxHp||attack>budget.maxAttack)errors.push(`floor ${floor}: ${def.id} x${size} exceeds encounter budget (${hp} HP, ${attack} attack)`);
        }
      }
    }
  }
  return errors;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const errors=validateContent(currentContent());
  if(errors.length){console.error(`Content validation failed (${errors.length}):`);for(const error of errors)console.error(`- ${error}`);process.exitCode=1;}
  else console.log('Content validation passed.');
}
