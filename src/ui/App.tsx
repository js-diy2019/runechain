import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { PresentationQueue } from '../presentation/queue';
import type { AnimationDescriptor } from '../presentation/registry';
import type { AudioManager } from '../presentation/audio';
import type { GameEvent } from '../engine/events';
import { animationFor } from '../presentation/registry';
import { CONFIG } from '../engine/config';
import { createRun, executeCommand } from '../engine/engine';
import { getLegalEnds } from '../engine/chain';
import { SAVE_KEY, V3_SAVE_KEY, V2_SAVE_KEY, LEGACY_SAVE_KEY, deserializeState, migrateV1, migrateV2, migrateV3, serializeState } from '../engine/save';
import { ENGRAVINGS, getEngraving } from '../engine/engravings';
import { SETTINGS_KEY, SESSION_KEY, loadSettings, readHistory, appendHistory, readSession, defaultSettings } from './storage';
import type { Settings, RunRecord } from './storage';
import { getRelicDef } from '../engine/relics';
import type { GameCommand, RunState } from '../engine/types';
import { ChainView } from './components/ChainView';
import { Hand } from './components/Hand';
import { EnemyPanel } from './components/EnemyPanel';
import { RewardScreen } from './components/RewardScreen';
import { CombatLog } from './components/CombatLog';
import { Codex } from './components/Codex';
import { DiagnosticsSettings } from './components/DiagnosticsSettings';
import { recordDiagnostics } from './diagnostics';
import { ContentGlyph } from './components/ContentGlyph';
import { EventScreen } from './components/EventScreen';
import { MapScreen } from './components/MapScreen';
import { Tutorial } from './components/Tutorial';
import { DeckViewer } from './components/DeckViewer';

const FloorScene = lazy(()=>import('./components/FloorScene'));

function randomSeed(): string {
  const bytes = new Uint32Array(1);
  if (globalThis.crypto?.getRandomValues) return globalThis.crypto.getRandomValues(bytes)[0].toString(36);
  return Math.random().toString(36).slice(2, 10);
}
function readSaved(): {state:RunState|null; notice:string; canPersist:boolean} {
  try {
    const warnings:string[]=[];
    const candidates=[{key:SAVE_KEY,migrate:null},{key:V3_SAVE_KEY,migrate:migrateV3},{key:V2_SAVE_KEY,migrate:migrateV2},{key:LEGACY_SAVE_KEY,migrate:migrateV1}];
    for(const {key,migrate} of candidates){
      const raw=localStorage.getItem(key);if(raw===null)continue;
      let state:RunState|null=null;
      try {state=migrate?migrate(raw):deserializeState(raw);} catch { /* quarantine below */ }
      if(!state){
        try {
          let backup=`${key}.quarantine`,n=1;
          while(localStorage.getItem(backup)!==null)backup=`${key}.quarantine.${n++}`;
          localStorage.setItem(backup,raw);localStorage.removeItem(key);
          warnings.push(`Invalid save was quarantined as ${backup}.`);
        } catch { warnings.push('Invalid save could not be quarantined; the original was retained.');if(key===SAVE_KEY)return {state:null,notice:warnings.join(' '),canPersist:false}; }
        continue;
      }
      if(migrate){
        try {localStorage.setItem(SAVE_KEY,serializeState(state));localStorage.removeItem(key);warnings.push('Your previous save was migrated.');}
        catch {warnings.push('Save migrated in memory, but storage is unavailable; the old save was retained.');}
      }
      return {state,notice:warnings.join(' '),canPersist:true};
    }
    return {state:null,notice:warnings.join(' '),canPersist:true};
  } catch {return {state:null,notice:'Browser storage is unavailable; run progress will not be saved.',canPersist:false};}
}

export default function App() {
  const [seed, setSeed] = useState(randomSeed);
  const [queue] = useState(()=>new PresentationQueue());
  const [cue,setCue]=useState<AnimationDescriptor|null>(null);
  const audio=useRef<AudioManager|null>(null);
  const audioLoading=useRef<Promise<void>|null>(null);
  const settingsRef=useRef<Settings>(defaultSettings);
  const [settings,setSettings] = useState<Settings>(defaultSettings);
  const [history,setHistory] = useState<RunRecord[]>([]);
  const [diagnosticsEnabled,setDiagnosticsEnabled]=useState(false);
  const [screen,setScreen] = useState<'start'|'history'|'settings'|'tutorial'|'codex'>('start');
  const [difficulty,setDifficulty] = useState(0);
  const [manualCopy,setManualCopy] = useState<string | null>(null);
  const [engraveTile,setEngraveTile] = useState<string | null>(null);
  const session=useRef<{id:string;started:number}|null>(null);
  const [saved, setSaved] = useState<RunState | null>(null);
  const initialized = useRef(false);
  const canPersistSettings=useRef(true);
  const canPersistSave=useRef(true);
  const [state, setState] = useState<RunState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedTarget,setSelectedTarget]=useState<string|null>(null);
  const [deckMode,setDeckMode] = useState<null|'view'|'shop'|'rest'|'engrave'>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => { if (!initialized.current) { initialized.current = true; const initial = readSaved(); canPersistSave.current=initial.canPersist; setSaved(initial.state); try {const loaded=loadSettings(localStorage);canPersistSettings.current=loaded.canPersist;setSettings(loaded.settings);setNotice([initial.notice,loaded.notice].filter(Boolean).join(' '));setHistory(readHistory(localStorage)); session.current=readSession(localStorage);} catch {canPersistSettings.current=false;setNotice([initial.notice,'Settings storage is unavailable.'].filter(Boolean).join(' '));} } }, []);
  useEffect(()=>{ document.documentElement.classList.toggle('large-text',settings.largeText);document.documentElement.classList.toggle('reduced-motion',settings.reducedMotion); },[settings]);
  useEffect(()=>queue.subscribe(setCue),[queue]);
  useEffect(()=>{if(state)audio.current?.setFloor(state.floor);},[state]);
  useEffect(()=>{settingsRef.current=settings;queue.configure(settings.animationSpeed,settings.reducedMotion || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false));audio.current?.configure(settings);},[queue,settings]);
  useEffect(()=>{const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');if(!media)return;const change=()=>queue.configure(settingsRef.current.animationSpeed,settingsRef.current.reducedMotion||media.matches);media.addEventListener?.('change',change);return ()=>media.removeEventListener?.('change',change);},[queue]);
  useEffect(()=>{
    let active=true;
    const unlock=()=>{if(audio.current){void audio.current.unlock();return;}if(!audioLoading.current) audioLoading.current=import('../presentation/audio').then(async ({AudioManager})=>{if(!active)return;const manager=new AudioManager();audio.current=manager;manager.configure(settingsRef.current);await manager.unlock();}).catch(()=>{audioLoading.current=null;});};
    document.addEventListener('pointerdown',unlock);document.addEventListener('keydown',unlock);
    return ()=>{active=false;document.removeEventListener('pointerdown',unlock);document.removeEventListener('keydown',unlock);audio.current?.dispose();audio.current=null;audioLoading.current=null;queue.skip();};
  },[queue]);
  function present(events:GameEvent[]){queue.enqueue(events);for(const event of events){if(event.type==='MAP_NODE_CHOSEN'){const floor=/^f([1-3])-/.exec(event.nodeId);if(floor)audio.current?.setFloor(Number(floor[1]));}const sound=animationFor(event).sound;if(sound)audio.current?.play(sound);}}

  function updateSettings(next:Settings) { setSettings(next); if(!canPersistSettings.current){setNotice('Settings are in memory only; the original settings were retained.');return;} try {localStorage.setItem(SETTINGS_KEY,JSON.stringify(next));} catch {setNotice('Could not save settings.');} }
  async function copySeed(value:string) { setSeed(value); try {if (!navigator.clipboard?.writeText) throw new Error('unavailable'); await navigator.clipboard.writeText(value);setManualCopy(null);} catch {setManualCopy(value);} }
  function dispatch(command: GameCommand) {
    const warnings:string[]=[];
    const result = executeCommand(state ?? createRun(command.type === 'START_RUN' || command.type === 'RESTART_RUN' ? command.seed : seed), command, settings.unlockedDifficulty);
    if ((command.type==='START_RUN' || command.type==='RESTART_RUN') && !result.events.some(e=>e.type==='COMMAND_REJECTED')) {
      session.current={id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,started:Date.now()};
      try {localStorage.setItem(SESSION_KEY,JSON.stringify(session.current));} catch { /* save warning handled below */ }
    }
    if (state && state.phase!=='victory' && state.phase!=='defeat' && (result.state.phase==='victory' || result.state.phase==='defeat')) {
      const run=session.current ?? {id:`${Date.now()}-${Math.random()}`,started:Date.now()};
      const record:RunRecord={id:run.id,seed:result.state.seed,difficulty:result.state.difficulty,floorsCleared:result.state.floorsCleared,enemiesKilled:result.state.enemiesKilled,goldEarned:result.state.goldEarned,relicsCollected:result.state.relics.length,outcome:result.state.phase,date:new Date().toISOString(),duration:Math.max(0,Date.now()-run.started)};
      try {setHistory(appendHistory(localStorage,record));} catch {warnings.push('Could not save run history; existing history was retained.');}
      const next={...settings,unlockedDifficulty:result.state.phase==='victory'?Math.min(CONFIG.maxDifficulty,Math.max(settings.unlockedDifficulty,result.state.difficulty+1)):settings.unlockedDifficulty,bestFloors:Math.max(settings.bestFloors,result.state.floorsCleared),bestKills:Math.max(settings.bestKills,result.state.enemiesKilled)};
      setSettings(next);
      if(!canPersistSettings.current)warnings.push('Settings are in memory only; the original settings were retained.');
      else try {localStorage.setItem(SETTINGS_KEY,JSON.stringify(next));} catch {warnings.push('Could not save settings.');}
    }
    if(diagnosticsEnabled){try{if(!recordDiagnostics(localStorage,result.events))warnings.push('Local diagnostics could not be saved; existing data was retained.');}catch{warnings.push('Local diagnostics storage is unavailable.');}}
    present(result.events);
    setState(result.state);
    const rejected = result.events.find(e => e.type === 'COMMAND_REJECTED');
    if (!rejected) { setSelected(null); setDeckMode(null); setEngraveTile(null); }
    if(!canPersistSave.current) warnings.push('Run progress is in memory only; the existing save was retained.');
    else try { localStorage.setItem(SAVE_KEY, serializeState(result.state)); setSaved(result.state); }
    catch { warnings.push('Could not save locally. Your progress may not survive a refresh.'); }
    setNotice([rejected?.type === 'COMMAND_REJECTED' ? rejected.reason : '', ...warnings].filter(Boolean).join(' '));
  }
  if (!state && screen==='tutorial') return <Tutorial onFinish={()=>{queue.skip();updateSettings({...settings,tutorialComplete:true});setScreen('start');}} onEvents={present} cue={cue} onSkipAnimations={()=>queue.skip()}/>;
  if (!state) return <main className="start"><div className="start-card"><span className="eyebrow">A DOMINO DECKBUILDER · VERTICAL SLICE</span><h1>Runechain</h1>
    {screen==='codex' ? <><Codex/><button onClick={()=>setScreen('start')}>Back</button></> : screen==='history' ? <><h2>Run history</h2>{history.length===0?<p>No runs yet.</p>:<ol>{[...history].reverse().map(r=><li key={r.id}><p>{r.outcome} · {r.seed} · Ascension {r.difficulty} · floors {r.floorsCleared} · kills {r.enemiesKilled} · gold {r.goldEarned} · relics {r.relicsCollected} · {r.date} · {Math.round(r.duration/1000)}s</p><button onClick={()=>void copySeed(r.seed)}>Copy seed</button><button onClick={()=>{setSeed(r.seed);setScreen('start');}}>Use seed</button></li>)}</ol>}<button onClick={()=>setScreen('start')}>Back</button></> : screen==='settings' ? <><h2>Settings</h2><label><input type="checkbox" checked={settings.keyboardShortcuts} onChange={e=>updateSettings({...settings,keyboardShortcuts:e.target.checked})}/> Combat keyboard shortcuts (E and D)</label><label><input type="checkbox" checked={settings.reducedMotion} onChange={e=>updateSettings({...settings,reducedMotion:e.target.checked})}/> Reduced motion</label><label><input type="checkbox" checked={settings.largeText} onChange={e=>updateSettings({...settings,largeText:e.target.checked})}/> Large text</label><label><input type="checkbox" checked={settings.muted} onChange={e=>updateSettings({...settings,muted:e.target.checked})}/> Mute audio</label><label>Music volume <input aria-label="Music volume" type="range" min="0" max="1" step="0.05" value={settings.musicVolume} onChange={e=>updateSettings({...settings,musicVolume:Number(e.target.value)})}/></label><label>SFX volume <input aria-label="SFX volume" type="range" min="0" max="1" step="0.05" value={settings.sfxVolume} onChange={e=>updateSettings({...settings,sfxVolume:Number(e.target.value)})}/></label><label>Animation speed <select aria-label="Animation speed" value={settings.animationSpeed} onChange={e=>updateSettings({...settings,animationSpeed:e.target.value as Settings['animationSpeed']})}><option value="1x">1x</option><option value="2x">2x</option><option value="instant">Instant</option></select></label><DiagnosticsSettings enabled={diagnosticsEnabled} onChange={setDiagnosticsEnabled}/><button onClick={()=>setScreen('tutorial')}>Replay tutorial</button><button onClick={()=>setScreen('start')}>Back</button></> : <><p>Build a chain, choose a path, defeat three bosses.</p><label htmlFor="seed">Run seed</label><div className="seed-row"><input id="seed" value={seed} onChange={e => setSeed(e.target.value)}/><button onClick={() => setSeed(randomSeed())}>Randomize</button></div><label htmlFor="difficulty">Ascension</label><select id="difficulty" value={difficulty} onChange={e=>setDifficulty(Number(e.target.value))}>{Array.from({length:CONFIG.maxDifficulty+1},(_,i)=><option key={i} value={i} disabled={i>settings.unlockedDifficulty}>{i}{i>settings.unlockedDifficulty?' (locked)':''}</option>)}</select>{!settings.hintsSeen.includes('difficulty') && <aside className="hint"><p>Ascension unlocks after victories and makes enemies stronger.</p><button onClick={()=>updateSettings({...settings,hintsSeen:[...settings.hintsSeen,'difficulty']})}>Got it</button></aside>}<div className="start-actions"><button onClick={()=>setScreen('tutorial')}>{settings.tutorialComplete?'Replay tutorial':'Learn to play'}</button><button className="primary" onClick={() => dispatch({type:'START_RUN', seed, difficulty})}>Start new run</button>{saved && <button onClick={() => {setState(saved); setNotice('');}}>Continue saved run</button>}<button onClick={()=>setScreen('history')}>History</button><button onClick={()=>setScreen('codex')}>Codex</button><button onClick={()=>setScreen('settings')}>Settings</button></div><p className="muted">Starting a new run replaces your local save.</p></>}
    {manualCopy!==null && <label>Copy seed manually <input value={manualCopy} readOnly onFocus={e=>e.currentTarget.select()}/></label>}{notice && <p role="alert" className="notice">{notice}</p>}</div></main>;
  const tile = state.hand.find(t => t.id === selected);
  const legalEnds = state.phase === 'combat' && tile ? getLegalEnds(state.chain, tile) : [];
  const targetId=state.enemies?.find(e=>e.instanceId===selectedTarget)?.instanceId ?? state.enemies?.[0]?.instanceId;
  const relicChoices = state.relicChoices.map(id=>getRelicDef(id)).filter(r=>r!==undefined);
  return <main className={`app presentation-${cue?.kind ?? 'idle'}`} onKeyDown={e=>{
    if (state.phase!=='combat' || deckMode || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.nativeEvent.isComposing || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLElement && e.target.isContentEditable)) return;
    if (settings.keyboardShortcuts && e.key.toLowerCase()==='e') {e.preventDefault();dispatch({type:'END_TURN'});}
    else if (settings.keyboardShortcuts && e.key.toLowerCase()==='d' && selected && !state.discardedThisTurn) {e.preventDefault();dispatch({type:'DISCARD_TILE',tileId:selected});}
    else if (e.key==='ArrowRight' || e.key==='ArrowLeft') {
      const target=e.target as HTMLElement;
      const selector=target.classList.contains('hand-tile')?'.hand-tile':target.classList.contains('end')?'.end:not(:disabled)':target.classList.contains('enemy-target')?'.enemy-target':null;
      if (selector) {const buttons=[...e.currentTarget.querySelectorAll<HTMLButtonElement>(selector)]; const index=buttons.indexOf(target as HTMLButtonElement);if(index>=0&&buttons.length){e.preventDefault();buttons[(index+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length].focus();}}
    }
  }}><Suspense fallback={null}><FloorScene floor={state.floor}/></Suspense><header><div><span className="eyebrow">VERTICAL SLICE · SEEDED RUN</span><h1>Runechain</h1></div><div className="header-right"><button onClick={()=>queue.skip()}>Skip animations</button>{diagnosticsEnabled && <button onClick={()=>{setDiagnosticsEnabled(false);setNotice('Local diagnostics stopped. Existing counts remain until cleared in settings.');}}>Stop local diagnostics</button>}<span>Seed: {state.seed || '(empty)'}</span><button onClick={()=>setDeckMode('view')}>Deck ({state.collection.length})</button><button onClick={() => { if (window.confirm('Restart this run with the same seed?')) dispatch({type:'RESTART_RUN',seed:state.seed}); }}>Restart</button></div></header>
    <div className="run-summary">Floor {state.floor} · Ascension {state.difficulty} · HP {state.player.hp}/{state.player.maxHp} · Block {state.player.block} · Strength {state.player.strength} · Gold {state.gold}</div>
    <details className="help"><summary>Rules & status help</summary><p>HP: reaching zero ends the run. Block absorbs the next attack. Strength adds tile damage. Weakness subtracts from your next tile.</p><p>▲ Fire: damage and Burn. ■ Frost: Block. ◆ Arcane: draw. ● Void: damage and HP cost. ⬡ Neutral: no reaction.</p><p>Map: B battle, E elite, S shop, R rest, T treasure, ? event. Use Tab and Enter; arrow keys move within hand or chain ends. E ends turn, D discards.</p></details>
    <div className="relics"><strong>Relics:</strong> {state.relics.length ? state.relics.map(id => {const r = getRelicDef(id); return <details key={id} className="tip"><summary title={r?.description}><ContentGlyph kind="relic" id={id}/>{r?.name ?? id}</summary><p>{r?.description}</p></details>;}) : <span>None yet</span>}</div>
    {(['map','shop','rest','treasure','engrave'] as const).includes(state.phase as 'map'|'shop'|'rest'|'treasure'|'engrave') && !settings.hintsSeen.includes(state.phase) && <aside className="hint"><p>{({map:'Choose a highlighted node and follow its connections.',shop:'Spend gold on single-use offers or leave.',rest:'Choose one heal or tile removal.',treasure:'Choose an unowned relic.',engrave:'Choose an unengraved tile, then an offered engraving.'} as Record<string,string>)[state.phase]}</p><button onClick={()=>updateSettings({...settings,hintsSeen:[...settings.hintsSeen,state.phase]})}>Got it</button></aside>}
    {state.phase==='map' && <MapScreen state={state} onChoose={nodeId=>dispatch({type:'CHOOSE_MAP_NODE',nodeId})}/>}
    {state.phase === 'event' && <EventScreen state={state} onChoose={(choiceId,tileId)=>dispatch({type:'CHOOSE_EVENT',choiceId,tileId})}/>}
    {state.phase === 'combat' && <><EnemyPanel state={state} targetId={targetId} onTarget={state.enemies?setSelectedTarget:undefined}/><ChainView chain={state.chain} legalEnds={legalEnds} onPlace={end => {if(selected) dispatch({type:'PLAY_TILE',tileId:selected,end,...(targetId?{targetId}:{})});}}/><Hand tiles={state.hand} selected={selected} onSelect={id => setSelected(id === selected ? null : id)}/>{tile?.engraving && <details className="help"><summary>Engraving: {getEngraving(tile.engraving)?.name}</summary><p>{getEngraving(tile.engraving)?.description}</p></details>}<div className="controls"><button className="primary" onClick={() => dispatch({type:'END_TURN'})}>End turn</button><button disabled={!selected || state.discardedThisTurn} onClick={() => selected && dispatch({type:'DISCARD_TILE',tileId:selected})}>Discard selected & draw</button><span className="muted">{state.discardedThisTurn ? 'Discard used this turn' : 'One discard per turn'}</span></div></>}
    {state.phase === 'reward' && <><ChainView chain={state.chain} legalEnds={[]} onPlace={() => {}}/><RewardScreen choices={state.rewardChoices} canEngrave={state.collection.some(t=>!t.engraving)} onChoose={rewardId => dispatch({type:'CHOOSE_REWARD',rewardId})}/></>}
    <details className="help"><summary>Content codex</summary><Codex/></details>
    <details className="help"><summary>Engraving guide</summary>{ENGRAVINGS.map(e=><p key={e.id}><strong>{e.name}:</strong> {e.description}</p>)}</details>
    {state.phase === 'engrave' && <section className="reward"><h2>Engrave a tile</h2><p>First choose an unengraved tile, then an engraving.</p><button onClick={()=>setDeckMode('engrave')}>{engraveTile ? `Tile ${engraveTile} selected` : 'Choose tile'}</button><div className="reward-list">{state.engravingChoices.map(id=>{const e=getEngraving(id)!;return <button key={id} disabled={!engraveTile} onClick={()=>engraveTile && dispatch({type:'ENGRAVE_TILE',tileId:engraveTile,engravingId:id})}><strong>{e.name}</strong><span>{e.description}</span></button>})}</div></section>}
    {state.phase === 'shop' && <section className="reward"><h2>Shop · {state.gold} gold</h2><div className="reward-list">{state.shopOffers.map(o=> <button key={o.id} disabled={o.purchased || state.gold<o.price || (o.kind==='relic' && !o.relicId) || (o.kind==='remove' && state.collection.length<=CONFIG.minDeckSize)} onClick={()=>o.kind==='remove'?setDeckMode('shop'):dispatch({type:'BUY_SHOP_ITEM',offerId:o.id})}><strong>{o.kind==='relic' ? getRelicDef(o.relicId ?? '')?.name ?? 'No relic available' : o.kind==='remove'?'Remove a tile':o.kind==='heal'?`Heal ${CONFIG.shopHeal} HP`:'New random tile'}</strong><span>{o.purchased?'Purchased':`${o.price} gold`}</span>{o.kind==='relic' && o.relicId && <span>{getRelicDef(o.relicId)?.description} · {getRelicDef(o.relicId)?.rarity}</span>}</button>)}</div><div className="controls"><button onClick={()=>dispatch({type:'LEAVE_SHOP'})}>Leave shop</button></div></section>}
    {state.phase === 'rest' && <section className="reward"><h2>Rest site</h2><p>Choose one: heal {CONFIG.restHealFraction * 100}% of maximum HP, or remove a tile.</p><div className="controls"><button onClick={()=>dispatch({type:'REST_ACTION',action:'heal'})}>Rest and heal</button><button disabled={state.collection.length<=CONFIG.minDeckSize} onClick={()=>setDeckMode('rest')}>Remove a tile</button></div></section>}
    {(state.phase==='treasure' || state.phase==='relic_choice') && <section className="reward"><h2>{state.phase==='treasure'?'Treasure':'Bonus relic'}</h2><p>Choose one relic.</p><div className="reward-list">{relicChoices.map(r=><button key={r.id} onClick={()=>dispatch({type:'CHOOSE_TREASURE',relicId:r.id})}><ContentGlyph kind="relic" id={r.id}/><strong>{r.name}</strong><span>{r.description}</span><span>Rarity: {r.rarity}</span></button>)}</div></section>}
    {(state.phase === 'defeat' || state.phase === 'victory') && <section className="reward"><span className="eyebrow">RUN OVER</span><h2>{state.phase==='victory'?'Victory':'Defeat'}</h2><p>Floors cleared: {state.floorsCleared} · Enemies killed: {state.enemiesKilled} · Gold earned: {state.goldEarned} · Relics collected: {state.relics.length}</p><button onClick={()=>void copySeed(state.seed)}>Copy seed</button>{manualCopy!==null && <label>Copy seed manually <input value={manualCopy} readOnly onFocus={e=>e.currentTarget.select()}/></label>}<button className="primary" onClick={() => dispatch({type:'RESTART_RUN',seed:state.seed,difficulty:state.difficulty})}>Restart with same seed</button><button onClick={() => { setState(null); setSeed(randomSeed()); }}>Back to start</button></section>}
    <div className="presentation-stage" aria-live="polite" aria-atomic="true">{cue && <div key={`${cue.kind}-${cue.label}`} className={`presentation-cue cue-${cue.kind}`}>{cue.label}</div>}</div>
    {notice && <p role="alert" className="notice">{notice}</p>}<CombatLog events={state.log}/>
    {deckMode && <DeckViewer tiles={state.collection} onClose={()=>setDeckMode(null)} onChoose={deckMode==='engrave' ? id=>{setEngraveTile(id);setDeckMode(null);} : undefined} onRemove={deckMode==='view'||deckMode==='engrave'?undefined:id=>deckMode==='shop'?dispatch({type:'BUY_SHOP_ITEM',offerId:'shop-remove',tileId:id}):dispatch({type:'REST_ACTION',action:'remove_tile',tileId:id})}/>}
  </main>;
}
