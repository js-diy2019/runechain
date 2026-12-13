import type { TileHalf } from '../../engine/types';

export function TileView({ left, right }: { left: TileHalf; right: TileHalf }) {
  return <span className="tile-pair"><span className={`half ${left.element}`}><b>{left.pips}</b><small>{left.element}</small></span><span className={`half ${right.element}`}><b>{right.pips}</b><small>{right.element}</small></span></span>;
}
