import { CONFIG } from './config';
import { nextInt, pickWeighted } from './rng';
import type { MapNode, NodeType, RunState } from './types';

/** Three rows avoid dead ends; each node connects to adjacent rows in the next column. */
export function generateMap(rngState: number, floor: number): { map: MapNode[]; rngState: number } {
  let rng = rngState;
  const map: MapNode[] = [];
  const types: NodeType[] = ['battle','shop','rest','treasure','event', ...(floor > 1 ? ['elite' as const] : [])];
  for (let col = 0; col < CONFIG.mapColumns; col++) {
    for (let row = 0; row < CONFIG.mapRows; row++) {
      const roll = pickWeighted(rng, types.map(type => ({item:type, weight: CONFIG.nodeWeights[type as keyof typeof CONFIG.nodeWeights]})));
      rng = roll.state;
      map.push({id:`f${floor}-c${col}-r${row}`,floor,column:col,row,type:roll.value,next:[]});
    }
  }
  const boss: MapNode = {id:`f${floor}-boss`,floor,column:CONFIG.mapColumns,row:1,type:'boss',next:[]};
  map.push(boss);
  for (const node of map) {
    if (node.type === 'boss') continue;
    node.next = node.column === CONFIG.mapColumns - 1 ? [boss.id] : map.filter(n => n.column === node.column + 1 && Math.abs(n.row-node.row) <= 1).map(n => n.id);
  }
  // Consume seeded RNG for map generation only; no hidden random source.
  const extra = nextInt(rng, 0, 0);
  return {map, rngState: extra.state};
}
export function legalMapNodes(s: RunState): MapNode[] {
  if (s.phase !== 'map') return [];
  if (!s.currentNodeId) return s.map.filter(n => n.column === 0);
  const current = s.map.find(n => n.id === s.currentNodeId);
  return s.map.filter(n => current?.next.includes(n.id));
}
