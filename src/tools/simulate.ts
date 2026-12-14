import { RELIC_DEFS } from '../engine/relics';
import { pathToFileURL } from 'node:url';
import { createRun, executeCommand } from '../engine/engine';
import { canRemoveTile } from '../engine/tiles';
import { getLegalEnds } from '../engine/chain';
import { getRunEvent,eventChoiceProblem } from '../engine/run-events';
import { legalMapNodes } from '../engine/map';
import type { GameCommand, RunState } from '../engine/types';

export function detectViolations(s: RunState): string[] {
  const errors:string[]=[];
  if(s.gold<0) errors.push('negative gold');
  if(s.collection.length<5) errors.push('deck below minimum');
  if(s.player.hp<0 || s.player.hp>s.player.maxHp) errors.push('invalid player HP');
  if(s.phase==='map' && legalMapNodes(s).length===0) errors.push('map has no legal next node');
  if(!Number.isInteger(s.rngState)||s.rngState<0||s.rngState>0xffffffff) errors.push('invalid rng');
  if(s.phase==='event'){
    const event=getRunEvent(s.eventState.activeId);
    if(!event)errors.push('invalid active event');
    else if(!event.choices.some(choice=>!eventChoiceProblem(s,choice)))errors.push('event has no available choice');
  } else if(s.eventState.activeId!==null)errors.push('event active outside event phase');
  if(s.phase==='combat'&&s.enemies){
    if(s.enemies.length<1||s.enemies.length>3) errors.push('invalid encounter size');
    const ids=s.enemies.map(e=>e.instanceId);
    if(ids.some(id=>!id)||new Set(ids).size!==ids.length)errors.push('invalid enemy identities');
    if(s.enemies.some(e=>e.hp<=0||e.hp>e.maxHp||e.attack<0||e.burnStacks<0))errors.push('invalid living enemy stats');
    if(!s.enemies.some(e=>e.instanceId===s.enemy.instanceId))errors.push('active enemy missing from encounter');
  }
  if(s.phase==='combat'){
    const owned=new Set(s.collection.map(t=>t.id));
    const piles=[...s.deck.map(t=>t.id),...s.hand.map(t=>t.id),...s.discard.map(t=>t.id),...s.chain.map(t=>t.tileId)];
    if(owned.size!==s.collection.length||piles.some(id=>!owned.has(id))||new Set(piles).size!==piles.length||piles.length!==owned.size)errors.push('tile conservation failure');
  }
  return errors;
}
export const ARCHETYPES=['aggressive','defensive','economy','elemental','engraver','survival'] as const;
export type Archetype=typeof ARCHETYPES[number];
type Strategy=Archetype|'legacy';
export interface SimulationResult { state:RunState; rewards:Record<string,number>; relics:Record<string,number>; combatTurns:number; combats:number; violations:string[]; commands:GameCommand[]; }
export function simulateRun(seed:string,difficulty=0,strategy:Strategy='legacy'):SimulationResult {
  let state=createRun(seed,difficulty);const rewards:Record<string,number>={},relics:Record<string,number>={};let turns=0,combats=0;const violations:string[]=[];const commands:GameCommand[]=[];
  function send(command:GameCommand) {
    commands.push(command);
    const a=executeCommand(state,command,10), b=executeCommand(state,command,10);
    if(JSON.stringify(a)!==JSON.stringify(b)) violations.push('determinism mismatch');
    if(a.events.some(e=>e.type==='COMMAND_REJECTED')) violations.push(`rejected ${command.type}`);
    for(const e of a.events){if(e.type==='REWARD_CHOSEN') rewards[e.kind]=(rewards[e.kind]??0)+1;if(e.type==='RELIC_GAINED')relics[e.relicId]=(relics[e.relicId]??0)+1;if(e.type==='COMBAT_STARTED')combats++;if(e.type==='ENEMY_ATTACKED')turns++;}
    state=a.state; violations.push(...detectViolations(state));
  }
  for(let steps=0;steps<1000 && !['victory','defeat'].includes(state.phase);steps++) {
    if(state.phase==='map') {
      const nodes=legalMapNodes(state); const priority={treasure:0,event:1,rest:2,shop:3,battle:4,elite:5,boss:6};
      if(strategy==='aggressive'){priority.battle=2;priority.elite=3;priority.rest=5;}
      if(strategy==='economy'){priority.shop=1;priority.event=2;}
      if(strategy==='defensive'||strategy==='survival'){priority.rest=state.player.hp<state.player.maxHp*0.8?0:3;priority.elite=6;}
      nodes.sort((a,b)=>priority[a.type]-priority[b.type]); if(!nodes[0]) {violations.push('no map choice');break;}
      send({type:'CHOOSE_MAP_NODE',nodeId:nodes[0].id});
    } else if(state.phase==='event') {
      const def=getRunEvent(state.eventState.activeId);
      if(!def){violations.push('missing active event');break;}
      const candidates=def.choices.filter(c=>c.id!=='leave'&&!eventChoiceProblem(state,c));
      const choice=candidates.find(c=>strategy!=='survival'||(!c.cost?.hp&&!c.effects.some(e=>e.kind==='curse')))??def.choices.find(c=>c.id==='leave');
      if(!choice){violations.push('event has no valid choice');break;}
      const tileId=choice.effects.some(e=>e.kind==='remove_curse')?state.collection.find(t=>t.curseId&&!eventChoiceProblem(state,choice,t.id))?.id:undefined;
      send({type:'CHOOSE_EVENT',choiceId:choice.id,...(tileId?{tileId}:{})});
    } else if(state.phase==='combat') {
      let best:GameCommand|undefined, score=-Infinity;
      for(const tile of state.hand) for(const end of getLegalEnds(state.chain,tile)) for(const target of state.enemies??[state.enemy]) {
        const command:GameCommand={type:'PLAY_TILE',tileId:tile.id,end,...(target.instanceId?{targetId:target.instanceId}:{})};const result=executeCommand(state,command,10);
        if(result.events.some(e=>e.type==='COMMAND_REJECTED'))continue;
        const remaining=target.instanceId ? result.state.enemies?.find(e=>e.instanceId===target.instanceId)?.hp??0 : result.state.enemy.hp;
        let value=target.hp-remaining+(result.events.some(e=>e.type==='REACTION')?0.5:0)+(result.state.phase==='defeat'?-10000:0);
        const block=result.state.player.block-state.player.block;
        const hp=result.state.player.hp-state.player.hp;
        const reaction=result.events.some(e=>e.type==='REACTION');
        if(strategy==='aggressive')value+=(remaining===0?8:0);
        if(strategy==='defensive'||strategy==='survival')value+=block*2+hp*3;
        if(strategy==='elemental')value+=reaction?8:0;
        if(strategy==='economy')value+=(result.state.gold-state.gold)*2;
        if(strategy==='engraver')value+=tile.engraving?4:0;
        if(value>score){best=command;score=value;}
      }
      if(best) send(best);
      else if(!state.discardedThisTurn && state.hand.length && (state.deck.length||state.discard.length)) send({type:'DISCARD_TILE',tileId:state.hand[0].id});
      else send({type:'END_TURN'});
    } else if(state.phase==='reward') {
      const relic=state.rewardChoices.find(r=>r.kind==='relic'&&r.relicId);
      const healAt=strategy==='defensive'||strategy==='survival'?0.75:0.4;
      const engrave=strategy==='engraver'&&state.collection.some(t=>!t.engraving&&!t.curseId)&&state.rewardChoices.some(r=>r.kind==='engrave');
      send({type:'CHOOSE_REWARD',rewardId:state.player.hp<state.player.maxHp*healAt?'reward-heal':engrave?'reward-engrave':relic?.id??'reward-tile'});
    } else if(state.phase==='engrave') {
      const tile=state.collection.find(t=>!t.engraving&&!t.curseId)??state.collection.find(t=>!t.engraving); if(!tile || !state.engravingChoices[0]) {violations.push('invalid engraving state');break;}
      send({type:'ENGRAVE_TILE',tileId:tile.id,engravingId:state.engravingChoices[0]});
    } else if(state.phase==='treasure'||state.phase==='relic_choice') {
      if(!state.relicChoices[0]) {violations.push('empty relic choice');break;} send({type:'CHOOSE_TREASURE',relicId:state.relicChoices[0]});
    } else if(state.phase==='rest') {
      if(state.player.hp<state.player.maxHp*(strategy==='defensive'||strategy==='survival'?0.8:0.4) || state.collection.length<=5) send({type:'REST_ACTION',action:'heal'});
      else send({type:'REST_ACTION',action:'remove_tile',tileId:(strategy!=='legacy'?state.collection.find(t=>t.curseId&&canRemoveTile(state.collection,t.id)):undefined)?.id??state.collection.find(t=>canRemoveTile(state.collection,t.id))!.id});
    } else if(state.phase==='shop') {
      const order=strategy==='economy'?['relic','tile','heal']:strategy==='survival'?['heal','relic','tile']:['tile'];
      const offer=order.map(kind=>state.shopOffers.find(o=>o.kind===kind&&!o.purchased&&state.gold>=o.price&&(kind!=='tile'||state.gold>60)&&(kind!=='relic'||!!o.relicId)&&(kind!=='heal'||state.player.hp<state.player.maxHp*0.65))).find(Boolean);
      if(offer) send({type:'BUY_SHOP_ITEM',offerId:offer.id}); else send({type:'LEAVE_SHOP'});
    }
  }
  if(!['victory','defeat'].includes(state.phase)) violations.push('step limit exceeded');
  return {state,rewards,relics,combatTurns:turns,combats,violations,commands};
}
function main() {
  const count=Number(process.argv[2]??500);if(!Number.isInteger(count)||count<1){console.error('Usage: npm run simulate -- [positive run count]');process.exitCode=1;return;}
  const results=Array.from({length:count},(_,i)=>simulateRun(`simulation-${i}`,i%11));
  const wins=results.filter(r=>r.state.phase==='victory').length;
  const avg=(f:(r:SimulationResult)=>number)=>(results.reduce((a,r)=>a+f(r),0)/count).toFixed(2);
  const sum=(key:'rewards'|'relics')=>{const m:Record<string,number>={};for(const r of results) for(const [k,v] of Object.entries(r[key]))m[k]=(m[k]??0)+v;return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
  const counts=(values:[string,number][], ids:string[])=>{const m=new Map(values);return ids.map(id=>[id,m.get(id)??0] as [string,number]).sort((a,b)=>b[1]-a[1]);};
  const reward=counts(sum('rewards'),['tile','heal','relic','engrave']),relic=counts(sum('relics'),RELIC_DEFS.map(r=>r.id));
  console.log(`Runs: ${count}; wins: ${wins} (${(wins/count*100).toFixed(1)}%)`);
  for(let level=0;level<=10;level++){const group=results.filter(r=>r.state.difficulty===level);if(group.length)console.log(`  Ascension ${level}: ${group.filter(r=>r.state.phase==='victory').length}/${group.length}`);}
  console.log(`Average floor reached: ${avg(r=>r.state.floor)}; average gold earned: ${avg(r=>r.state.goldEarned)}`);
  console.log(`Rewards most/least: ${JSON.stringify(reward[0]??null)} / ${JSON.stringify(reward.at(-1)??null)}`);
  console.log(`Relics most/least: ${JSON.stringify(relic[0]??null)} / ${JSON.stringify(relic.at(-1)??null)}`);
  const totalCombats=results.reduce((n,r)=>n+r.combats,0);console.log(`Enemy turns per combat: ${(results.reduce((n,r)=>n+r.combatTurns,0)/(totalCombats||1)).toFixed(2)}`);
  const errors=results.flatMap(r=>r.violations);console.log(`Invariant violations: ${errors.length}${errors.length ? ` (${errors.slice(0,5).join(', ')})`:''}`);if(errors.length)process.exitCode=1;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) main();
