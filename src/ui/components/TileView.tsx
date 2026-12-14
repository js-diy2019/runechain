import type { TileHalf } from '../../engine/types';
import { getCurse } from '../../engine/curses';
import { getEngraving } from '../../engine/engravings';
const icons = {fire:'▲',frost:'■',arcane:'◆',void:'●',neutral:'⬡'};
const descriptions={fire:'Fire: extra damage and Burn.',frost:'Frost: gain Block.',arcane:'Arcane: draw a tile.',void:'Void: extra damage at an HP cost.',neutral:'Neutral: no reaction.'};
const patterns:Record<number,Array<[number,number]>>={0:[],1:[[24,27]],2:[[15,17],[33,37]],3:[[15,17],[24,27],[33,37]],4:[[15,17],[33,17],[15,37],[33,37]],5:[[15,17],[33,17],[24,27],[15,37],[33,37]],6:[[15,15],[33,15],[15,27],[33,27],[15,39],[33,39]]};
function Half({half,x}:{half:TileHalf;x:number}) {
 return <g transform={`translate(${x} 3)`} className={`tile-art-${half.element}`}><title>{descriptions[half.element]}</title><rect x="1" y="1" width="46" height="67" rx="5" className="tile-art-face"/><path d="M4 50 H44" className="tile-art-line"/>{(patterns[half.pips]??[]).map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r="3.5" className="tile-art-pip"/>)}<text x="24" y="62" textAnchor="middle" className="tile-art-mark">{icons[half.element]} {half.element}</text></g>;
}
export function TileView({ left, right, engraving, curseId }: { left: TileHalf; right: TileHalf; engraving?: string; curseId?:string }) {
  const def=getEngraving(engraving);const curse=getCurse(curseId);
  return <span className="tile-visual"><svg className="tile-svg" viewBox="0 0 100 74" role="img" aria-label={`${left.element} ${left.pips}, ${right.element} ${right.pips}${def?`, engraved ${def.name}`:''}${curse?`, Blight ${curse.name}: ${curse.description}`:''}`}><Half half={left} x={1}/><Half half={right} x={51}/></svg>{def && <span className="engraving-badge" title={def.description}>✦ {def.name}</span>}{curse && <span className="curse-badge" title={curse.description}>Blight · {curse.name}: {curse.description}</span>}</span>;
}
