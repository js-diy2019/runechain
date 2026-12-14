import { CONFIG } from './config';
import type { Tile } from './types';

export type CurseId = keyof typeof CONFIG.curseStats;
export interface CurseDef { id:CurseId; name:string; description:string; playable:boolean; }
/** Data only: the engine interprets the shared playable/self-damage/chain-penalty vocabulary. */
export const CURSES:readonly CurseDef[] = [
  {id:'ash-clog',name:'Ash Clog',description:'Unplayable. Occupies a hand slot.',playable:false},
  {id:'dull-clog',name:'Dull Clog',description:'Unplayable. Occupies a hand slot.',playable:false},
  {id:'sealed-clog',name:'Sealed Clog',description:'Unplayable. Occupies a hand slot.',playable:false},
  {id:'blood-pact',name:'Blood Pact',description:`Lose ${CONFIG.curseStats['blood-pact'].selfDamage} HP when played.`,playable:true},
  {id:'blood-price',name:'Blood Price',description:`Lose ${CONFIG.curseStats['blood-price'].selfDamage} HP when played.`,playable:true},
  {id:'broken-link',name:'Broken Link',description:`Reduce this tile's chain bonus by ${CONFIG.curseStats['broken-link'].chainPenalty}.`,playable:true},
  {id:'rusted-link',name:'Rusted Link',description:`Reduce this tile's chain bonus by ${CONFIG.curseStats['rusted-link'].chainPenalty}.`,playable:true},
  {id:'bitter-link',name:'Bitter Link',description:`Lose ${CONFIG.curseStats['bitter-link'].selfDamage} HP and reduce this tile's chain bonus by ${CONFIG.curseStats['bitter-link'].chainPenalty}.`,playable:true},
];
export function getCurse(id?:string):CurseDef|undefined {return CURSES.find(c=>c.id===id);}
/** Construct an owned, neutral curse tile with a caller-supplied unique tile ID. */
export function createCurseTile(id:string,curseId:CurseId):Tile {
  if(!id||!getCurse(curseId))throw new Error('Invalid curse tile');
  const stats=CONFIG.curseStats[curseId];
  return {id,a:{pips:stats.pips[0],element:'neutral'},b:{pips:stats.pips[1],element:'neutral'},curseId};
}
