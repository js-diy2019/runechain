import { getCurse } from '../../engine/curses';
import type { Tile } from '../../engine/types';
import { TileView } from './TileView';

export function Hand({ tiles, selected, onSelect }: { tiles: Tile[]; selected: string | null; onSelect: (id: string) => void }) {
  return <section><h2>Hand <small>· select a tile, then a highlighted chain end</small></h2><div className="hand">{tiles.length ? tiles.map(t => <button key={t.id} className={`hand-tile ${selected === t.id ? 'selected' : ''}`} onClick={() => onSelect(t.id)} aria-pressed={selected === t.id} aria-label={`Tile ${t.a.pips} ${t.a.element}, ${t.b.pips} ${t.b.element}${t.curseId ? `, Blight ${getCurse(t.curseId)?.name}: ${getCurse(t.curseId)?.description}` : ''}`}><TileView left={t.a} right={t.b} engraving={t.engraving} curseId={t.curseId}/></button>) : <p>No tiles in hand. End your turn to draw.</p>}</div></section>;
}
