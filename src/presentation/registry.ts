import { ENEMY_DEFS } from '../engine/enemies';
import type { GameEvent } from '../engine/events';

export type AnimationKind = 'snap' | 'damage' | 'reaction' | 'burn' | 'block' | 'boss' | 'death' | 'victory' | 'defeat' | 'notice';
export interface AnimationDescriptor { kind: AnimationKind; label: string; duration: number; sound?: string; }
/** Exhaustive mapping: every engine event must explicitly define its presentation. */
export function animationFor(event: GameEvent): AnimationDescriptor {
  switch(event.type) {
    case 'RUN_STARTED': return {kind:'notice',label:'The journey begins',duration:220};
    case 'COMBAT_STARTED': {const boss=ENEMY_DEFS.some(e=>e.kind==='boss' && e.name===event.enemyName);return {kind:boss?'boss':'notice',label:boss?`BOSS · ${event.enemyName}`:event.enemyName,duration:boss?700:300,sound:boss?'boss':'combat'};}
    case 'TILE_PLAYED': return {kind:'snap',label:'Chain placed',duration:220,sound:`tile-${event.element ?? 'neutral'}`};
    case 'REACTION': return {kind:'reaction',label:`${event.element.toUpperCase()} reaction`,duration:300,sound:`reaction-${event.element}`};
    case 'ENEMY_DAMAGED': return {kind:'damage',label:`−${event.amount}`,duration:260,sound:'damage'};
    case 'PLAYER_DAMAGED': return {kind:'damage',label:`You −${event.amount}`,duration:260,sound:'damage'};
    case 'EVENT_OPENED': return {kind:'notice',label:event.name,duration:250};
    case 'EVENT_CHOSEN': return {kind:'notice',label:'Choice made',duration:180};
    case 'CURSE_REMOVED': return {kind:'reaction',label:'Blight removed',duration:250,sound:'reward'};
    case 'PLAYER_HEALED': return {kind:'notice',label:`+${event.amount} HP`,duration:200};
    case 'GOLD_SPENT': return {kind:'notice',label:`−${event.amount} gold`,duration:150};
    case 'BLOCK_GAINED': return {kind:'block',label:`+${event.amount} Block`,duration:220,sound:'block'};
    case 'BURN_APPLIED': return {kind:'burn',label:`Burn ${event.stacks}`,duration:180,sound:'burn'};
    case 'BURN_TICKED': return {kind:'burn',label:`Burn −${event.damage}`,duration:260,sound:'burn'};
    case 'TILE_DRAWN': return {kind:'notice',label:`Draw ${event.count}`,duration:150};
    case 'CURSE_GAINED': return {kind:'reaction',label:'Blight gained',duration:250,sound:'invalid'};
    case 'CURSE_TRIGGERED': return {kind:'reaction',label:'Blight triggered',duration:250,sound:'invalid'};
    case 'CHAIN_RESET': return {kind:'notice',label:'No matches remain — chain recycled',duration:300};
    case 'TILE_DISCARDED': return {kind:'snap',label:'Discard',duration:180,sound:'tile'};
    case 'ENEMY_ATTACKED': return {kind:'damage',label:`${event.damage} damage · ${event.blocked} blocked`,duration:300,sound:event.blocked?'block':'damage'};
    case 'TURN_ENDED': return {kind:'notice',label:`Turn ${event.turn}`,duration:180};
    case 'ENEMY_DIED': return {kind:'death',label:`${event.enemyName} defeated`,duration:450,sound:'death'};
    case 'REWARD_OFFERED': return {kind:'notice',label:'Choose a reward',duration:250,sound:'reward'};
    case 'REWARD_CHOSEN': return {kind:'notice',label:`${event.kind} selected`,duration:160,sound:'reward'};
    case 'PLAYER_DIED': return {kind:'defeat',label:'Defeat',duration:600,sound:'defeat'};
    case 'TILE_ENGRAVED': return {kind:'reaction',label:`${event.engravingId} engraved`,duration:220,sound:'reward'};
    case 'ENEMY_HEALED': return {kind:'notice',label:`Enemy heals ${event.amount}`,duration:200};
    case 'PLAYER_WEAKENED': return {kind:'notice',label:`Weakness +${event.amount}`,duration:200};
    case 'PHASE_CHANGE': return {kind:'boss',label:`Phase ${event.phase}`,duration:500,sound:'boss'};
    case 'MAP_NODE_CHOSEN': return {kind:'notice',label:`${event.nodeType}`,duration:170};
    case 'GOLD_GAINED': return {kind:'notice',label:`+${event.amount} gold`,duration:140};
    case 'RELIC_GAINED': return {kind:'reaction',label:`Relic: ${event.relicId}`,duration:250,sound:'relic'};
    case 'STRENGTH_GAINED': return {kind:'notice',label:`+${event.amount} Strength`,duration:170,sound:'relic'};
    case 'SHOP_PURCHASE': return {kind:'notice',label:'Purchased',duration:150,sound:'reward'};
    case 'NODE_COMPLETED': return {kind:'notice',label:`${event.nodeType} complete`,duration:150};
    case 'RUN_WON': return {kind:'victory',label:'Victory',duration:650,sound:'victory'};
    case 'COMMAND_REJECTED': return {kind:'notice',label:event.reason,duration:250,sound:'invalid'};
    default: return assertNever(event);
  }
}
function assertNever(value: never): never { throw new Error(`Unhandled game event: ${String(value)}`); }
