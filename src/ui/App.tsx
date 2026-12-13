import { useEffect, useRef, useState } from 'react';
import { CONFIG } from '../engine/config';
import { createRun, executeCommand } from '../engine/engine';
import { getLegalEnds } from '../engine/chain';
import { SAVE_KEY, LEGACY_SAVE_KEY, deserializeState, migrateV1, serializeState } from '../engine/save';
import { getRelicDef } from '../engine/relics';
import type { GameCommand, RunState } from '../engine/types';
import { ChainView } from './components/ChainView';
import { Hand } from './components/Hand';
import { EnemyPanel } from './components/EnemyPanel';
import { RewardScreen } from './components/RewardScreen';
import { CombatLog } from './components/CombatLog';
import { MapScreen } from './components/MapScreen';
import { DeckViewer } from './components/DeckViewer';

function randomSeed(): string {
  const bytes = new Uint32Array(1);
  if (globalThis.crypto?.getRandomValues) return globalThis.crypto.getRandomValues(bytes)[0].toString(36);
  return Math.random().toString(36).slice(2, 10);
}
function readSaved(): {state:RunState|null; notice:string} {
  try {
    let warning = '';
    const v2=localStorage.getItem(SAVE_KEY);
    if (v2) {
      const state=deserializeState(v2);
      if(state) return {state,notice:''};
      localStorage.removeItem(SAVE_KEY); warning='Invalid v2 save was cleared. ';
    }
    const old=localStorage.getItem(LEGACY_SAVE_KEY);
    if (old) {
      let state: RunState;
      try { state=migrateV1(old); }
      catch { localStorage.removeItem(LEGACY_SAVE_KEY); return {state:null,notice:warning+'The old save could not be migrated and was cleared.'}; }
      try { localStorage.setItem(SAVE_KEY,serializeState(state)); localStorage.removeItem(LEGACY_SAVE_KEY); }
      catch { return {state,notice:warning+'Save migrated in memory, but storage is unavailable; the old save was retained.'}; }
      return {state,notice:warning+'Your Milestone 1 save was migrated.'};
    }
    return {state:null,notice:warning};
  } catch {return {state:null,notice:'Browser storage is unavailable.'};}
}
export default function App() {
  const [seed, setSeed] = useState(randomSeed);
  const [saved, setSaved] = useState<RunState | null>(null);
  const initialized = useRef(false);
  const [state, setState] = useState<RunState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [deckMode,setDeckMode] = useState<null|'view'|'shop'|'rest'>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => { if (!initialized.current) { initialized.current = true; const initial = readSaved(); setSaved(initial.state); setNotice(initial.notice); } }, []);
  function dispatch(command: GameCommand) {
    const result = executeCommand(state ?? createRun(command.type === 'START_RUN' || command.type === 'RESTART_RUN' ? command.seed : seed), command);
    setState(result.state);
    const rejected = result.events.find(e => e.type === 'COMMAND_REJECTED');
    setNotice(rejected?.type === 'COMMAND_REJECTED' ? rejected.reason : '');
    if (!rejected) { setSelected(null); setDeckMode(null); }
    try { localStorage.setItem(SAVE_KEY, serializeState(result.state)); setSaved(result.state); }
    catch { setNotice('Could not save locally. Your progress may not survive a refresh.'); }
  }
  if (!state) return <main className="start"><div className="start-card"><span className="eyebrow">A DOMINO DECKBUILDER · MILESTONE 2</span><h1>Runechain</h1><p>Build a chain, choose a path, defeat three bosses.</p><label htmlFor="seed">Run seed</label><div className="seed-row"><input id="seed" value={seed} onChange={e => setSeed(e.target.value)}/><button onClick={() => setSeed(randomSeed())}>Randomize</button></div><div className="start-actions"><button className="primary" onClick={() => dispatch({type:'START_RUN', seed})}>Start new run</button>{saved && <button onClick={() => {setState(saved); setNotice('');}}>Continue saved run</button>}</div><p className="muted">Starting a new run replaces your local save.</p>{notice && <p role="alert" className="notice">{notice}</p>}</div></main>;
  const tile = state.hand.find(t => t.id === selected);
  const legalEnds = state.phase === 'combat' && tile ? getLegalEnds(state.chain, tile) : [];
  const relicChoices = state.relicChoices.map(id=>getRelicDef(id)).filter(r=>r!==undefined);
  return <main className="app"><header><div><span className="eyebrow">MILESTONE 2 · SEEDED RUN</span><h1>Runechain</h1></div><div className="header-right"><span>Seed: {state.seed || '(empty)'}</span><button onClick={()=>setDeckMode('view')}>Deck ({state.collection.length})</button><button onClick={() => { if (window.confirm('Restart this run with the same seed?')) dispatch({type:'RESTART_RUN',seed:state.seed}); }}>Restart</button></div></header>
    <div className="run-summary">Floor {state.floor} · HP {state.player.hp}/{state.player.maxHp} · Block {state.player.block} · Strength {state.player.strength} · Gold {state.gold}</div>
    <div className="relics"><strong>Relics:</strong> {state.relics.length ? state.relics.map(id => {const r = getRelicDef(id); return <span key={id} title={r?.description}>{r?.name ?? id}</span>;}) : <span>None yet</span>}</div>
    {state.phase==='map' && <MapScreen state={state} onChoose={nodeId=>dispatch({type:'CHOOSE_MAP_NODE',nodeId})}/>}
    {state.phase === 'combat' && <><EnemyPanel state={state}/><ChainView chain={state.chain} legalEnds={legalEnds} onPlace={end => {if(selected) dispatch({type:'PLAY_TILE',tileId:selected,end});}}/><Hand tiles={state.hand} selected={selected} onSelect={id => setSelected(id === selected ? null : id)}/><div className="controls"><button className="primary" onClick={() => dispatch({type:'END_TURN'})}>End turn</button><button disabled={!selected || state.discardedThisTurn} onClick={() => selected && dispatch({type:'DISCARD_TILE',tileId:selected})}>Discard selected & draw</button><span className="muted">{state.discardedThisTurn ? 'Discard used this turn' : 'One discard per turn'}</span></div></>}
    {state.phase === 'reward' && <><ChainView chain={state.chain} legalEnds={[]} onPlace={() => {}}/><RewardScreen choices={state.rewardChoices} onChoose={rewardId => dispatch({type:'CHOOSE_REWARD',rewardId})}/></>}
    {state.phase === 'shop' && <section className="reward"><h2>Shop · {state.gold} gold</h2><div className="reward-list">{state.shopOffers.map(o=> <button key={o.id} disabled={o.purchased || state.gold<o.price || (o.kind==='relic' && !o.relicId) || (o.kind==='remove' && state.collection.length<=CONFIG.minDeckSize)} onClick={()=>o.kind==='remove'?setDeckMode('shop'):dispatch({type:'BUY_SHOP_ITEM',offerId:o.id})}><strong>{o.kind==='relic' ? getRelicDef(o.relicId ?? '')?.name ?? 'All relics owned' : o.kind==='remove'?'Remove a tile':o.kind==='heal'?`Heal ${CONFIG.shopHeal} HP`:'New random tile'}</strong><span>{o.purchased?'Purchased':`${o.price} gold`}</span>{o.kind==='relic' && o.relicId && <span>{getRelicDef(o.relicId)?.description}</span>}</button>)}</div><div className="controls"><button onClick={()=>dispatch({type:'LEAVE_SHOP'})}>Leave shop</button></div></section>}
    {state.phase === 'rest' && <section className="reward"><h2>Rest site</h2><p>Choose one: heal {CONFIG.restHealFraction * 100}% of maximum HP, or remove a tile.</p><div className="controls"><button onClick={()=>dispatch({type:'REST_ACTION',action:'heal'})}>Rest and heal</button><button disabled={state.collection.length<=CONFIG.minDeckSize} onClick={()=>setDeckMode('rest')}>Remove a tile</button></div></section>}
    {(state.phase==='treasure' || state.phase==='relic_choice') && <section className="reward"><h2>{state.phase==='treasure'?'Treasure':'Bonus relic'}</h2><p>Choose one relic.</p><div className="reward-list">{relicChoices.map(r=><button key={r.id} onClick={()=>dispatch({type:'CHOOSE_TREASURE',relicId:r.id})}><strong>{r.name}</strong><span>{r.description}</span></button>)}</div></section>}
    {(state.phase === 'defeat' || state.phase === 'victory') && <section className="reward"><span className="eyebrow">RUN OVER</span><h2>{state.phase==='victory'?'Victory':'Defeat'}</h2><p>Floors cleared: {state.floorsCleared} · Enemies killed: {state.enemiesKilled} · Gold earned: {state.goldEarned} · Relics collected: {state.relics.length}</p><button className="primary" onClick={() => dispatch({type:'RESTART_RUN',seed:state.seed})}>Restart with same seed</button><button onClick={() => { setState(null); setSeed(randomSeed()); }}>Back to start</button></section>}
    {notice && <p role="alert" className="notice">{notice}</p>}<CombatLog events={state.log}/>
    {deckMode && <DeckViewer tiles={state.collection} onClose={()=>setDeckMode(null)} onRemove={deckMode==='view'?undefined:id=>deckMode==='shop'?dispatch({type:'BUY_SHOP_ITEM',offerId:'shop-remove',tileId:id}):dispatch({type:'REST_ACTION',action:'remove_tile',tileId:id})}/>}
  </main>;
}
