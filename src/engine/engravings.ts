import { CONFIG } from './config';
export type EngravingId = 'sharpened' | 'kindled' | 'gilded' | 'echo' | 'wild' | 'frostbound' | 'arcanist' | 'voidbound' | 'warded' | 'mending';
export interface EngravingDef { id: EngravingId; name: string; description: string; tileDamage?: number; reactionElement?: 'fire' | 'frost' | 'arcane' | 'void'; blockOnPlay?:number; healOnPlay?:number; goldOnPlay?: number; echoFraction?: number; wild?: boolean; }
export const ENGRAVINGS: EngravingDef[] = [
  {id:'sharpened',name:'Sharpened',description:'This tile deals +3 damage.',tileDamage:CONFIG.engravingDamage},
  {id:'kindled',name:'Kindled',description:'Both halves count as Fire for reactions.',reactionElement:'fire'},
  {id:'gilded',name:'Gilded',description:'Gain 10 gold when played.',goldOnPlay:CONFIG.engravingGold},
  {id:'echo',name:'Echo',description:'Repeat this tile’s reaction at half effect, rounded down.',echoFraction:CONFIG.echoFraction},
  {id:'wild',name:'Wild',description:'Fits either chain end regardless of pips.',wild:true},
  {id:'frostbound',name:'Frostbound',description:'Both halves count as Frost for reactions.',reactionElement:'frost'},
  {id:'arcanist',name:'Arcanist',description:'Both halves count as Arcane for reactions.',reactionElement:'arcane'},
  {id:'voidbound',name:'Voidbound',description:'Both halves count as Void for reactions.',reactionElement:'void'},
  {id:'warded',name:'Warded',description:`Gain ${CONFIG.engravingWard} Block when played.`,blockOnPlay:CONFIG.engravingWard},
  {id:'mending',name:'Mending',description:`Heal ${CONFIG.engravingHeal} HP when played.`,healOnPlay:CONFIG.engravingHeal},
];
export const getEngraving = (id?: string) => ENGRAVINGS.find(e=>e.id===id);
