import { legalMapNodes } from '../../engine/map';
import type { NodeType, RunState } from '../../engine/types';
const icons: Record<NodeType,string> = {battle:'B',elite:'E',shop:'S',rest:'R',treasure:'T',boss:'Boss'};
export function MapScreen({state,onChoose}:{state:RunState;onChoose:(id:string)=>void}) {
  const legal = legalMapNodes(state).map(n=>n.id);
  return <section className="map-screen"><h2>Floor {state.floor} map</h2><p>Choose a highlighted node. Connections show reachable positions in the next column.</p><p className="muted">B Battle · E Elite · S Shop · R Rest · T Treasure</p><div className="map-scroll"><div className="map-grid">{state.map.map(node => <div className="map-cell" style={{gridColumn:node.column+1, gridRow:node.row+1}} key={node.id}><button className={state.currentNodeId===node.id?'current-node':''} disabled={!legal.includes(node.id)} onClick={()=>onChoose(node.id)} aria-label={`Column ${node.column+1}, row ${node.row+1}: ${node.type}`}><strong>{icons[node.type]}</strong> <small>{node.type}</small></button><small className="connections">{node.type!=='boss' && <>→ {node.next.map(id=>{const next=state.map.find(n=>n.id===id);return next?.type==='boss'?'Boss':`row ${(next?.row ?? 0)+1}`}).join(', ')}</>}</small></div>)}</div></div></section>;
}
