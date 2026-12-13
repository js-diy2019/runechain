import { useState } from 'react';
import { createRun, executeCommand } from '../engine/engine';
import { getLegalEnds } from '../engine/chain';
import { SAVE_KEY, deserializeState, serializeState } from '../engine/save';
import { getRelicDef } from '../engine/relics';
import type { GameCommand, RunState } from '../engine/types';
import { ChainView } from './components/ChainView';
import { Hand } from './components/Hand';
import { EnemyPanel } from './components/EnemyPanel';
import { RewardScreen } from './components/RewardScreen';
import { CombatLog } from './components/CombatLog';

function randomSeed(): string {
  const bytes = new Uint32Array(1);
  if (globalThis.crypto?.getRandomValues) return globalThis.crypto.getRandomValues(bytes)[0].toString(36);
  return Math.random().toString(36).slice(2, 10);
}
function readSaved(): RunState | null {
  try { const data = localStorage.getItem(SAVE_KEY); return data ? deserializeState(data) : null; } catch { return null; }
}
export default function App() {
  const [seed, setSeed] = useState(randomSeed);
  const [saved, setSaved] = useState(readSaved);
  const [state, setState] = useState<RunState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  function dispatch(command: GameCommand) {
    const result = executeCommand(state ?? createRun(command.type === 'START_RUN' || command.type === 'RESTART_RUN' ? command.seed : seed), command);
    setState(result.state);
    const rejected = result.events.find(e => e.type === 'COMMAND_REJECTED');
    setNotice(rejected?.type === 'COMMAND_REJECTED' ? rejected.reason : '');
    if (!rejected) setSelected(null);
    try { localStorage.setItem(SAVE_KEY, serializeState(result.state)); setSaved(result.state); }
    catch { setNotice('Could not save locally. Your progress may not survive a refresh.'); }
  }
  if (!state) return <main className="start"><div className="start-card"><span className="eyebrow">A DOMINO DECKBUILDER · MILESTONE 1</span><h1>Runechain</h1><p>Build a chain, trigger reactions, survive the next fight.</p><label htmlFor="seed">Run seed</label><div className="seed-row"><input id="seed" value={seed} onChange={e => setSeed(e.target.value)}/><button onClick={() => setSeed(randomSeed())}>Randomize</button></div><div className="start-actions"><button className="primary" onClick={() => dispatch({type:'START_RUN', seed})}>Start new run</button>{saved && <button onClick={() => {setState(saved); setNotice('');}}>Continue saved run</button>}</div><p className="muted">Starting a new run replaces your local save.</p></div></main>;
  const tile = state.hand.find(t => t.id === selected);
  const legalEnds = state.phase === 'combat' && tile ? getLegalEnds(state.chain, tile) : [];
  return <main className="app"><header><div><span className="eyebrow">MILESTONE 1 · SEEDED RUN</span><h1>Runechain</h1></div><div className="header-right"><span>Seed: {state.seed || '(empty)'}</span><button onClick={() => { if (window.confirm('Restart this run with the same seed?')) dispatch({type:'RESTART_RUN',seed:state.seed}); }}>Restart</button></div></header>
    <EnemyPanel state={state}/>
    <div className="relics"><strong>Relics:</strong> {state.relics.length ? state.relics.map(id => {const r = getRelicDef(id); return <span key={id} title={r?.description}>{r?.name ?? id}</span>;}) : <span>None yet</span>}</div>
    {state.phase === 'combat' && <><ChainView chain={state.chain} legalEnds={legalEnds} onPlace={end => {if(selected) dispatch({type:'PLAY_TILE',tileId:selected,end});}}/><Hand tiles={state.hand} selected={selected} onSelect={id => setSelected(id === selected ? null : id)}/><div className="controls"><button className="primary" onClick={() => dispatch({type:'END_TURN'})}>End turn</button><button disabled={!selected || state.discardedThisTurn} onClick={() => selected && dispatch({type:'DISCARD_TILE',tileId:selected})}>Discard selected & draw</button><span className="muted">{state.discardedThisTurn ? 'Discard used this turn' : 'One discard per turn'}</span></div></>}
    {state.phase === 'reward' && <><ChainView chain={state.chain} legalEnds={[]} onPlace={() => {}}/><RewardScreen choices={state.rewardChoices} onChoose={rewardId => dispatch({type:'CHOOSE_REWARD',rewardId})}/></>}
    {state.phase === 'defeat' && <section className="reward"><span className="eyebrow">RUN OVER</span><h2>Defeat</h2><p>You reached fight {state.combatIndex + 1}.</p><button className="primary" onClick={() => dispatch({type:'RESTART_RUN',seed:state.seed})}>Restart with same seed</button><button onClick={() => { setState(null); setSeed(randomSeed()); }}>Back to start</button></section>}
    {notice && <p role="alert" className="notice">{notice}</p>}<CombatLog events={state.log}/>
  </main>;
}
