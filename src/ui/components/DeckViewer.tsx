import { CONFIG } from '../../engine/config';
import type { Tile } from '../../engine/types';
import { TileView } from './TileView';
export function DeckViewer({tiles,onClose,onRemove}:{tiles:Tile[];onClose:()=>void;onRemove?: (id:string)=>void}) {
  return <div className="modal-backdrop"><section className="deck-modal" role="dialog" aria-modal="true" aria-label="Deck viewer"><div className="modal-header"><h2>Deck · {tiles.length} tiles</h2><button onClick={onClose}>Close</button></div>{onRemove && <p>Choose a tile to remove. At least {CONFIG.minDeckSize} must remain.</p>}<div className="deck-list">{tiles.map(t=><div key={t.id}><TileView left={t.a} right={t.b}/>{onRemove && <button disabled={tiles.length<=CONFIG.minDeckSize} onClick={()=>onRemove(t.id)}>Remove {t.id}</button>}</div>)}</div></section></div>;
}
