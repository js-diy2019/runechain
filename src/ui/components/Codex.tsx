import { useState } from 'react';
import { CURSES } from '../../engine/curses';
import { ENEMY_DEFS } from '../../engine/enemies';
import { ENGRAVINGS } from '../../engine/engravings';
import { RELIC_DEFS } from '../../engine/relics';
import { RUN_EVENTS } from '../../engine/run-events';

/** Reference only: definitions are read for display; no gameplay outcomes are computed. */
export function Codex() {
 const [query,setQuery]=useState('');const term=query.trim().toLocaleLowerCase();
 const matches=(...values:string[])=>!term||values.some(value=>value.toLocaleLowerCase().includes(term));
 const relics=RELIC_DEFS.filter(r=>matches(r.name,r.description,r.rarity));
 const engravings=ENGRAVINGS.filter(e=>matches(e.name,e.description));
 const curses=CURSES.filter(c=>matches(c.name,c.description));
 const enemies=ENEMY_DEFS.filter(e=>matches(e.name,e.kind));
 const events=RUN_EVENTS.filter(e=>matches(e.name,e.description));
 return <section className="codex" aria-label="Content codex"><h2>Content codex</h2><p>Reference for enemies, relics, engravings, Blights and events. Event entries reveal names and descriptions.</p>
  <label htmlFor="codex-search">Search codex</label><input id="codex-search" type="search" value={query} onChange={e=>setQuery(e.target.value)}/>
  <details><summary>Relics ({relics.length})</summary>{relics.length?<ul>{relics.map(r=><li key={r.id}><strong>{r.name}</strong> · {r.rarity}: {r.description}</li>)}</ul>:<p>No matching relics.</p>}</details>
  <details><summary>Engravings ({engravings.length})</summary>{engravings.length?<ul>{engravings.map(e=><li key={e.id}><strong>{e.name}</strong>: {e.description}</li>)}</ul>:<p>No matching engravings.</p>}</details>
  <details><summary>Blights ({curses.length})</summary>{curses.length?<ul>{curses.map(c=><li key={c.id}><strong>{c.name}</strong>: {c.description}</li>)}</ul>:<p>No matching Blights.</p>}</details>
  <details><summary>Enemies ({enemies.length})</summary>{enemies.length?<ul>{enemies.map(e=><li key={e.id}><strong>{e.name}</strong> · {e.kind} · floor{e.floors.length===1?'':'s'} {e.floors.join(', ')}</li>)}</ul>:<p>No matching enemies.</p>}</details>
  <details><summary>Events ({events.length})</summary>{events.length?<ul>{events.map(e=><li key={e.id}><strong>{e.name}</strong>: {e.description}</li>)}</ul>:<p>No matching events.</p>}</details>
 </section>;
}
