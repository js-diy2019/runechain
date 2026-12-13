import type { TileHalf } from '../../engine/types';
import { getEngraving } from '../../engine/engravings';
const icons = {fire:'▲',frost:'■',arcane:'◆',void:'●',neutral:'⬡'};
const descriptions={fire:'Fire: extra damage and Burn.',frost:'Frost: gain Block.',arcane:'Arcane: draw a tile.',void:'Void: extra damage at an HP cost.',neutral:'Neutral: no reaction.'};
export function TileView({ left, right, engraving }: { left: TileHalf; right: TileHalf; engraving?: string }) {
  const def=getEngraving(engraving);
  return <span><span className="tile-pair"><span title={descriptions[left.element]} className={`half ${left.element}`}><b>{left.pips}</b><small>{icons[left.element]} {left.element}</small></span><span title={descriptions[right.element]} className={`half ${right.element}`}><b>{right.pips}</b><small>{icons[right.element]} {right.element}</small></span></span>{def && <span className="engraving-badge" title={def.description}>{def.name}</span>}</span>;
}
