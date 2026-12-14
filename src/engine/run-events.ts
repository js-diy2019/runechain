import { CONFIG } from './config';
import { getCurse } from './curses';
import type { CurseId } from './curses';
import { canRemoveTile } from './tiles';
import type { RunState } from './types';

/** The event vocabulary is deliberately data-only: effects are applied by the engine. */
export type EventCondition = {kind:'has_curse'} | {kind:'missing_hp'};
export type EventEffect = {kind:'gold';amount:number} | {kind:'heal';amount:number} | {kind:'curse';curseId:CurseId} | {kind:'remove_curse'};
export interface EventChoice {id:string;label:string;description:string;condition?:EventCondition;cost?:{gold?:number;hp?:number};effects:EventEffect[];}
export interface RunEventDef {id:string;name:string;description:string;floors:number[];weight:number;choices:EventChoice[];}
const {smallGold,largeGold,smallHeal,largeHeal,smallCost,largeCost,hpCost}=CONFIG.eventValues;
const leave:EventChoice={id:'leave',label:'Leave',description:'Continue without a change.',effects:[]};
const event=(id:string,name:string,description:string,choice:EventChoice):RunEventDef=>({id,name,description,floors:[1,2,3],weight:1,choices:[choice,leave]});
const gold=(amount:number):EventEffect=>({kind:'gold',amount});
const heal=(amount:number):EventEffect=>({kind:'heal',amount});
const curse=(curseId:CurseId):EventEffect=>({kind:'curse',curseId});
const remove:EventEffect={kind:'remove_curse'};
const c=(id:string,label:string,description:string,effects:EventEffect[],cost?:EventChoice['cost'],condition?:EventCondition):EventChoice=>({id,label,description,effects,...(cost?{cost}:{}),...(condition?{condition}:{})});
const damaged:EventCondition={kind:'missing_hp'};
const blighted:EventCondition={kind:'has_curse'};
export const RUN_EVENTS:readonly RunEventDef[]=[
 event('lost-cache','Lost Cache','A broken case glints beneath the dust.',c('search','Search the cache',`Gain ${smallGold} gold.`,[gold(smallGold)])),
 event('travelling-medic','Travelling Medic','A healer offers a modest dressing.',c('treat','Buy treatment',`Pay ${smallCost} gold; heal ${largeHeal} HP.`,[heal(largeHeal)],{gold:smallCost},damaged)),
 event('blood-altar','Blood Altar','A dark altar asks for a living tithe.',c('offer','Offer blood',`Lose ${hpCost} HP; gain ${largeGold} gold.`,[gold(largeGold)],{hp:hpCost})),
 event('ash-vault','Ash Vault','Ash leaks through a sealed coffer.',c('open','Open the coffer',`Gain ${largeGold} gold and Ash Clog.`,[gold(largeGold),curse('ash-clog')])),
 event('pilgrim-spring','Pilgrim Spring','Clear water gathers between the stones.',c('drink','Drink',`Heal ${smallHeal} HP.`,[heal(smallHeal)],undefined,damaged)),
 event('quiet-shrine','Quiet Shrine','A shrine can release one burden.',c('cleanse','Cleanse a Blight','Remove one chosen Blight tile.',[remove],undefined,blighted)),
 event('rusted-lockbox','Rusted Lockbox','The lock yields only to a painful grip.',c('pry','Pry it open',`Lose ${hpCost} HP; gain ${smallGold} gold.`,[gold(smallGold)],{hp:hpCost})),
 event('pact-merchant','Pact Merchant','The merchant sells a purse at an unseen price.',c('bargain','Accept the bargain',`Gain ${largeGold} gold and Blood Pact.`,[gold(largeGold),curse('blood-pact')])),
 event('old-infirmary','Old Infirmary','A dusty cabinet still holds clean bandages.',c('bandage','Use the bandages',`Heal ${smallHeal} HP.`,[heal(smallHeal)],undefined,damaged)),
 event('runic-well','Runic Well','The well trades coin for clear water.',c('draw','Draw water',`Pay ${largeCost} gold; heal ${largeHeal} HP.`,[heal(largeHeal)],{gold:largeCost},damaged)),
 event('sealed-sarcophagus','Sealed Sarcophagus','A heavy lid seals a forgotten offering.',c('unseal','Unseal it',`Gain ${largeGold} gold and Sealed Clog.`,[gold(largeGold),curse('sealed-clog')])),
 event('chain-smith','Chain Smith','A smith offers to cut away corrupted links.',c('repair','Cut out a Blight',`Pay ${smallCost} gold; remove one chosen Blight.`,[remove],{gold:smallCost},blighted)),
 event('bitter-orchard','Bitter Orchard','One tree bears sharp, nourishing fruit.',c('eat','Eat the fruit',`Heal ${largeHeal} HP; gain Bitter Link.`,[heal(largeHeal),curse('bitter-link')],undefined,damaged)),
 event('abandoned-camp','Abandoned Camp','Someone left coins in the cooling ashes.',c('rummage','Rummage',`Gain ${smallGold} gold.`,[gold(smallGold)])),
 event('wounded-courier','Wounded Courier','A courier offers payment for a little help.',c('help','Help the courier',`Lose ${hpCost} HP; gain ${largeGold} gold.`,[gold(largeGold)],{hp:hpCost})),
 event('moss-guardian','Moss Guardian','The guardian offers healing for a binding vow.',c('vow','Make the vow',`Heal ${largeHeal} HP; gain Broken Link.`,[heal(largeHeal),curse('broken-link')],undefined,damaged)),
 event('dull-hoard','Dull Hoard','A tarnished heap hides a small fortune.',c('collect','Collect the hoard',`Gain ${largeGold} gold and Dull Clog.`,[gold(largeGold),curse('dull-clog')])),
 event('red-fountain','Red Fountain','The fountain demands both coin and courage.',c('sip','Sip from the fountain',`Pay ${smallCost} gold; heal ${largeHeal} HP and gain Blood Price.`,[heal(largeHeal),curse('blood-price')],{gold:smallCost},damaged)),
 event('iron-archive','Iron Archive','A corroded archive contains a forgotten payment.',c('read','Read the ledger',`Gain ${largeGold} gold and Rusted Link.`,[gold(largeGold),curse('rusted-link')])),
 event('sunlit-altar','Sunlit Altar','A warm light lifts a burden for a price.',c('purify','Purify a Blight',`Lose ${hpCost} HP; remove one chosen Blight.`,[remove],{hp:hpCost},blighted)),
];
export const getRunEvent=(id:string|null|undefined)=>RUN_EVENTS.find(e=>e.id===id);
/** Returns a user-visible reason, or null if the engine permits this choice. */
export function eventChoiceProblem(state:RunState,choice:EventChoice,tileId?:string):string|null {
 if((choice.cost?.gold??0)>state.gold)return 'Not enough gold.';
 if((choice.cost?.hp??0)>=state.player.hp)return 'Not enough HP to survive the cost.';
 if(choice.condition?.kind==='missing_hp'&&state.player.hp>=state.player.maxHp)return 'You are already at full HP.';
 if(choice.condition?.kind==='has_curse'&&!state.collection.some(t=>t.curseId))return 'No Blight to remove.';
 if(choice.effects.some(e=>e.kind==='remove_curse')){
  if(state.collection.length<=CONFIG.minDeckSize)return 'The minimum deck size would be violated.';
  const eligible=state.collection.filter(t=>t.curseId&&canRemoveTile(state.collection,t.id));
  if(!eligible.length)return 'No Blight can be removed while keeping a playable tile.';
  if(tileId!==undefined&&!eligible.some(t=>t.id===tileId))return 'Choose a removable Blight.';
 }
 return null;
}
export function curseName(id:CurseId):string{return getCurse(id)?.name??id;}
