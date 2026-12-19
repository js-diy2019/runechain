import type { End, PlacedTile } from '../../engine/types';
import { TileView } from './TileView';

export function ChainView({ chain, legalEnds, onPlace }: { chain: PlacedTile[]; legalEnds: End[]; onPlace: (end: End) => void }) {
  return <section aria-label="Chain"><h2>Chain <small>· {chain.length} tiles</small></h2><div className="chain-scroll" role="region" aria-label="Tile chain, scroll horizontally" tabIndex={0}><div className="chain">
    <button className="end" disabled={!legalEnds.includes('left')} onClick={() => onPlace('left')}>← Place left</button>
    {chain.length === 0 ? <span className="empty-chain">Empty chain</span> : chain.map(t => <span key={t.tileId}><TileView left={t.left} right={t.right} engraving={t.engraving} curseId={t.curseId}/></span>)}
    <button className="end" disabled={!legalEnds.includes('right')} onClick={() => onPlace('right')}>Place right →</button>
  </div></div></section>;
}
