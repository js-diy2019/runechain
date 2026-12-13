import { CONFIG } from './config';
export type EngravingId = 'sharpened' | 'kindled' | 'gilded' | 'echo' | 'wild';
export interface EngravingDef { id: EngravingId; name: string; description: string; tileDamage?: number; reactionElement?: 'fire'; goldOnPlay?: number; echoFraction?: number; wild?: boolean; }
export const ENGRAVINGS: EngravingDef[] = [
  {id:'sharpened',name:'Sharpened',description:'This tile deals +3 damage.',tileDamage:CONFIG.engravingDamage},
  {id:'kindled',name:'Kindled',description:'Both halves count as Fire for reactions.',reactionElement:'fire'},
  {id:'gilded',name:'Gilded',description:'Gain 10 gold when played.',goldOnPlay:CONFIG.engravingGold},
  {id:'echo',name:'Echo',description:'Repeat this tile’s reaction at half effect, rounded down.',echoFraction:CONFIG.echoFraction},
  {id:'wild',name:'Wild',description:'Fits either chain end regardless of pips.',wild:true},
];
export const getEngraving = (id?: string) => ENGRAVINGS.find(e=>e.id===id);
