// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App';
import { LEGACY_SAVE_KEY, SAVE_KEY, deserializeState } from '../engine/save';
import { createRun } from '../engine/engine';
import type { GameCommand } from '../engine/types';
import { legalMapNodes } from '../engine/map';
import { getRelicDef } from '../engine/relics';

(globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let container: HTMLDivElement;
function render() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(<App/>));
}
function click(button: Element | null) {
  expect(button).not.toBeNull();
  act(() => button!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
}
function buttonWith(text: string): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find(b => b.textContent?.includes(text)) ?? null;
}
afterEach(() => { if (root) act(() => root!.unmount()); root = null; document.body.innerHTML = ''; vi.restoreAllMocks(); localStorage.clear(); });

it('starts, places a tile, auto-saves and continues after remount', () => {
  render();
  click(buttonWith('Start new run'));
  for (let i=0; i<20; i++) {
    const state = deserializeState(localStorage.getItem(SAVE_KEY)!)!;
    if (state.phase === 'combat') break;
    if (state.phase === 'map') {
      const nodes=legalMapNodes(state); const node=nodes.find(n=>n.type==='battle') ?? nodes[0];
      click(container.querySelector(`[data-node-id="${node.id}"]`));
    } else if (state.phase==='event') click(container.querySelector('[data-event-choice="leave"]'));
    else if (state.phase==='treasure') click(buttonWith(getRelicDef(state.relicChoices[0])!.name));
    else if (state.phase==='rest') click(buttonWith('Rest and heal'));
    else if (state.phase==='shop') click(buttonWith('Leave shop'));
  }
  expect(container.textContent).toContain('Intent: Attacks for');
  click(container.querySelector('.hand-tile'));
  expect(buttonWith('Place right')?.disabled).toBe(false);
  click(buttonWith('Place right'));
  const saved = deserializeState(localStorage.getItem(SAVE_KEY)!);
  expect(saved?.chain).toHaveLength(1);
  act(() => root!.unmount()); root = null; container.remove();
  render();
  click(buttonWith('Continue saved run'));
  expect(container.textContent).toContain('1 tiles');
  expect(container.querySelectorAll('.hand-tile')).toHaveLength(saved!.hand.length);
});

it('migrates a v1 save and offers continuation', () => {
  const old = createRun('legacy');
  old.phase='combat'; old.player.hp=21;
  localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify({...old,version:1,player:{hp:21,maxHp:50,block:0}}));
  render();
  expect(container.textContent).toContain('migrated');
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBeNull();
  click(buttonWith('Continue saved run'));
  expect(container.textContent).toContain('21/50');
});
it('quarantines a broken legacy save with a visible message', () => {
  localStorage.setItem(LEGACY_SAVE_KEY, '{bad'); render();
  expect(container.textContent).toContain('quarantined');
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBeNull();
  expect(localStorage.getItem(`${LEGACY_SAVE_KEY}.quarantine`)).toBe('{bad');
});

it('plays the fixed three-floor victory replay through the UI', async () => {
  const { default: replay } = await import('../engine/__tests__/golden-replay.json');
  const initial = createRun(replay.seed);
  localStorage.setItem(SAVE_KEY, JSON.stringify(initial));
  render(); click(buttonWith('Continue saved run'));
  for (const command of replay.commands as GameCommand[]) {
    const s=deserializeState(localStorage.getItem(SAVE_KEY)!)!;
    switch(command.type) {
      case 'CHOOSE_MAP_NODE': {
        const n=s.map.find(n=>n.id===command.nodeId)!;
        click(container.querySelector(`[data-node-id="${n.id}"]`)); break;
      }
      case 'PLAY_TILE': {
        const index=s.hand.findIndex(t=>t.id===command.tileId);
        if(command.targetId) click(container.querySelector(`[data-enemy-id="${command.targetId}"]`));
        click(container.querySelectorAll('.hand-tile')[index]);
        click(buttonWith(command.end==='left'?'Place left':'Place right')); break;
      }
      case 'DISCARD_TILE': {
        const index=s.hand.findIndex(t=>t.id===command.tileId);
        click(container.querySelectorAll('.hand-tile')[index]); click(buttonWith('Discard selected')); break;
      }
      case 'END_TURN': click(buttonWith('End turn')); break;
      case 'CHOOSE_EVENT': click(container.querySelector(`[data-event-choice="${command.choiceId}"]${command.tileId?`[data-event-tile="${command.tileId}"]`:''}`)); break;
      case 'CHOOSE_REWARD': click(buttonWith(s.rewardChoices.find(r=>r.id===command.rewardId)!.label)); break;
      case 'CHOOSE_TREASURE': click(buttonWith(getRelicDef(command.relicId!)!.name)); break;
      case 'REST_ACTION': if(command.action==='heal') click(buttonWith('Rest and heal'));else {click(buttonWith('Remove a tile'));click(buttonWith(`Remove ${command.tileId}`));} break;
      case 'LEAVE_SHOP': click(buttonWith('Leave shop')); break;
      case 'BUY_SHOP_ITEM': {
        const o=s.shopOffers.find(o=>o.id===command.offerId)!;
        click(buttonWith(o.kind==='relic'?getRelicDef(o.relicId!)!.name:o.kind==='heal'?'Heal 25 HP':'New random tile')); break;
      }
      default: throw new Error(`Unexpected command: ${command.type}`);
    }
    expect(container.querySelector('[role="alert"]')?.textContent ?? '').toBe('');
  }
  expect(container.textContent).toContain('Victory');
  expect(deserializeState(localStorage.getItem(SAVE_KEY)!)?.floorsCleared).toBe(3);
});

it('engraves a selected tile through the reward and deck screens', () => {
  const state=createRun('engrave-ui');state.phase='reward';
  state.rewardChoices=[{id:'reward-engrave',kind:'engrave',label:'Engrave a tile',description:'upgrade'}];
  localStorage.setItem(SAVE_KEY,JSON.stringify(state));render();click(buttonWith('Continue saved run'));
  click(buttonWith('Engrave a tile'));click(buttonWith('Choose tile'));click(buttonWith(`Choose ${state.collection[0].id}`));
  const current=deserializeState(localStorage.getItem(SAVE_KEY)!)!;
  const name=current.engravingChoices[0];click(buttonWith(name[0].toUpperCase()+name.slice(1)));
  expect(deserializeState(localStorage.getItem(SAVE_KEY)!)!.collection[0].engraving).toBe(name);
});
it('unlocks ascension and records victory independently of the run save', async () => {
  const { RELIC_DEFS } = await import('../engine/relics');
  const { SETTINGS_KEY, HISTORY_KEY } = await import('./storage');
  const state=createRun('victory-ui');state.phase='reward';state.floor=3;state.floorsCleared=2;
  state.map[0].type='boss';state.currentNodeId=state.map[0].id;state.enemy.kind='boss';state.relics=RELIC_DEFS.map(r=>r.id);
  state.rewardChoices=[{id:'reward-heal',kind:'heal',label:'Heal',description:''}];
  localStorage.setItem(SAVE_KEY,JSON.stringify(state));render();click(buttonWith('Continue saved run'));click(buttonWith('Heal'));
  expect(container.textContent).toContain('Victory');expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).unlockedDifficulty).toBe(1);
  expect(JSON.parse(localStorage.getItem(HISTORY_KEY)!)).toHaveLength(1);expect(deserializeState(localStorage.getItem(SAVE_KEY)!)!.phase).toBe('victory');
});
it('allows E and D combat shortcuts without typing in fields',()=>{
  const state=createRun('keyboard');state.phase='combat';localStorage.setItem(SAVE_KEY,JSON.stringify(state));render();click(buttonWith('Continue saved run'));
  click(container.querySelector('.hand-tile'));act(()=>container.querySelector('.app')!.dispatchEvent(new KeyboardEvent('keydown',{key:'d',bubbles:true})));
  expect(deserializeState(localStorage.getItem(SAVE_KEY)!)!.discardedThisTurn).toBe(true);
  act(()=>container.querySelector('.app')!.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true})));
  expect(deserializeState(localStorage.getItem(SAVE_KEY)!)!.turn).toBe(2);
});

it('plays the practice tutorial, persists completion, and leaves the run save alone', () => {
  const saved=JSON.stringify(createRun('protected-save'));localStorage.setItem(SAVE_KEY,saved);
  render();click(buttonWith('Learn to play'));
  for(let i=0;i<3;i++){click(container.querySelector('.hand-tile'));click(buttonWith('Place right'));}
  expect(container.textContent).toContain('discard');
  click(container.querySelector('.hand-tile'));click(buttonWith('Discard selected'));
  expect(container.textContent).toContain('Read the enemy intent');click(buttonWith('End turn'));
  expect(buttonWith('Replay tutorial')).not.toBeNull();
  expect(JSON.parse(localStorage.getItem('runechain.settings.v3')!).tutorialComplete).toBe(true);
  expect(localStorage.getItem(SAVE_KEY)).toBe(saved);
});

it('moves focus into the deck dialog, traps it, and restores focus on Escape', () => {
  localStorage.setItem(SAVE_KEY,JSON.stringify(createRun('focus')));render();click(buttonWith('Continue saved run'));
  const opener=buttonWith('Deck (')!;opener.focus();click(opener);
  const dialog=container.querySelector<HTMLElement>('[role="dialog"]')!;
  expect(dialog.getAttribute('aria-modal')).toBe('true');expect(dialog.contains(document.activeElement)).toBe(true);
  const tab=new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true});act(()=>document.dispatchEvent(tab));expect(tab.defaultPrevented).toBe(true);expect(dialog.contains(document.activeElement)).toBe(true);
  act(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));
  expect(container.querySelector('[role="dialog"]')).toBeNull();expect(document.activeElement).toBe(opener);
});

it('does not hijack modified combat shortcuts', () => {
  const initial=createRun('shortcut');initial.phase='combat';localStorage.setItem(SAVE_KEY,JSON.stringify(initial));render();click(buttonWith('Continue saved run'));
  const hand=container.querySelector<HTMLElement>('.hand-tile')!;hand.focus();const before=localStorage.getItem(SAVE_KEY);
  const modified=new KeyboardEvent('keydown',{key:'e',ctrlKey:true,bubbles:true,cancelable:true});act(()=>hand.dispatchEvent(modified));
  expect(modified.defaultPrevented).toBe(false);expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  const plain=new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true});act(()=>hand.dispatchEvent(plain));
  expect(plain.defaultPrevented).toBe(true);expect(localStorage.getItem(SAVE_KEY)).not.toBe(before);
});

it('keeps history and settings write failures visible when a victory save succeeds', async () => {
  const { RELIC_DEFS }=await import('../engine/relics');
  const { SETTINGS_KEY, HISTORY_KEY }=await import('./storage');
  const state=createRun('storage-failure');state.phase='reward';state.floor=3;state.floorsCleared=2;
  state.map[0].type='boss';state.currentNodeId=state.map[0].id;state.enemy.kind='boss';state.relics=RELIC_DEFS.map(r=>r.id);
  state.rewardChoices=[{id:'reward-heal',kind:'heal',label:'Heal',description:''}];
  localStorage.setItem(SAVE_KEY,JSON.stringify(state));render();click(buttonWith('Continue saved run'));
  const realSet=Storage.prototype.setItem;
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key:string,value:string){if(key===HISTORY_KEY||key===SETTINGS_KEY)throw new DOMException('quota','QuotaExceededError');return realSet.call(this,key,value);});
  click(buttonWith('Heal'));
  expect(deserializeState(localStorage.getItem(SAVE_KEY)!)?.phase).toBe('victory');
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('Could not save run history; existing history was retained.');
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('Could not save settings.');
});

it('announces an unplayable Blight tile and permits selecting it for discard',async()=>{
 const {createCurseTile}=await import('../engine/curses');const initial=createRun('blight-ui');const curse=createCurseTile('blight','ash-clog');initial.phase='combat';initial.hand=[curse];initial.collection[0]=curse;
 localStorage.setItem(SAVE_KEY,JSON.stringify(initial));render();click(buttonWith('Continue saved run'));
 const tile=container.querySelector<HTMLButtonElement>('.hand-tile')!;expect(tile.querySelector('svg')?.getAttribute('aria-label')).toContain('Unplayable');click(tile);
 expect(buttonWith('Place left')?.disabled).toBe(true);expect(buttonWith('Place right')?.disabled).toBe(true);expect(buttonWith('Discard selected')?.disabled).toBe(false);
});

it('selects and attacks a specific enemy in a multi-enemy encounter',()=>{
 const initial=createRun('multi-ui');initial.phase='combat';initial.enemies=[{instanceId:'one',name:'First',hp:30,maxHp:30,attack:2,burnStacks:0},{instanceId:'two',name:'Second',hp:30,maxHp:30,attack:3,burnStacks:0}];initial.enemy=initial.enemies[0];
 localStorage.setItem(SAVE_KEY,JSON.stringify(initial));render();click(buttonWith('Continue saved run'));
 const target=container.querySelector<HTMLButtonElement>('[aria-label^="Select target: Second"]')!;click(target);expect(target.getAttribute('aria-pressed')).toBe('true');
 click(container.querySelector('.hand-tile'));click(buttonWith('Place right'));
 const saved=deserializeState(localStorage.getItem(SAVE_KEY)!)!;expect(saved.enemies?.[0].hp).toBe(30);expect(saved.enemies?.[1].hp).toBeLessThan(30);
});

it('migrates a v3 save and quarantines malformed v4 saves without overwriting backups',async()=>{
 const {V3_SAVE_KEY}=await import('../engine/save');const old={...createRun('v3-ui'),version:3};
 localStorage.setItem(SAVE_KEY,'{broken');localStorage.setItem(`${SAVE_KEY}.quarantine`,'older corrupt data');localStorage.setItem(V3_SAVE_KEY,JSON.stringify(old));
 render();expect(container.textContent).toContain('quarantined');expect(container.textContent).toContain('migrated');
 expect(localStorage.getItem(`${SAVE_KEY}.quarantine`)).toBe('older corrupt data');expect(localStorage.getItem(`${SAVE_KEY}.quarantine.1`)).toBe('{broken');
 expect(deserializeState(localStorage.getItem(SAVE_KEY)!)?.seed).toBe('v3-ui');expect(localStorage.getItem(V3_SAVE_KEY)).toBeNull();
});
it('retains an invalid current save if quarantine storage fails',async()=>{
 const {V3_SAVE_KEY}=await import('../engine/save');localStorage.setItem(SAVE_KEY,'broken-current');localStorage.setItem(V3_SAVE_KEY,JSON.stringify({...createRun('legacy-retained'),version:3}));
 const real=Storage.prototype.setItem;vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key:string,value:string){if(key.includes('.quarantine'))throw new DOMException('quota','QuotaExceededError');return real.call(this,key,value);});
 render();expect(container.textContent).toContain('original was retained');expect(localStorage.getItem(SAVE_KEY)).toBe('broken-current');expect(localStorage.getItem(V3_SAVE_KEY)).not.toBeNull();
 click(buttonWith('Start new run'));expect(container.textContent).toContain('Run progress is in memory only');expect(localStorage.getItem(SAVE_KEY)).toBe('broken-current');
 click(container.querySelector('[data-node-id]'));expect(container.textContent).toContain('Run progress is in memory only');expect(localStorage.getItem(SAVE_KEY)).toBe('broken-current');
});

it('resumes an event and removes the chosen Blight through the UI',async()=>{
  const {createCurseTile}=await import('../engine/curses');
  const state=createRun('event-ui');state.phase='event';state.map[0].type='event';state.currentNodeId=state.map[0].id;state.eventState={activeId:'quiet-shrine',seenIds:['quiet-shrine']};state.collection.push(createCurseTile('tile-blight','ash-clog'));
  localStorage.setItem(SAVE_KEY,JSON.stringify(state));render();click(buttonWith('Continue saved run'));
  expect(container.textContent).toContain('Quiet Shrine');click(container.querySelector('[data-event-choice="cleanse"][data-event-tile="tile-blight"]'));
  const saved=deserializeState(localStorage.getItem(SAVE_KEY)!)!;expect(saved.phase).toBe('map');expect(saved.collection.some(t=>t.id==='tile-blight')).toBe(false);
});

it('keeps corrupt settings intact when the user changes an in-memory preference',()=>{
  const corrupt='{bad settings';localStorage.setItem('runechain.settings.v3',corrupt);render();
  expect(container.textContent).toContain('original was retained');click(buttonWith('Settings'));
  const checkbox=[...container.querySelectorAll('label')].find(el=>el.textContent?.includes('Large text'))!.querySelector('input')!;click(checkbox);
  expect(localStorage.getItem('runechain.settings.v3')).toBe(corrupt);expect(container.textContent).toContain('in memory only');
});

it('disables E and D shortcuts without disabling arrow-key navigation',()=>{
  const state=createRun('shortcuts-disabled');state.phase='combat';
  localStorage.setItem(SAVE_KEY,JSON.stringify(state));localStorage.setItem('runechain.settings.v3',JSON.stringify({keyboardShortcuts:false}));render();click(buttonWith('Continue saved run'));
  const hand=container.querySelectorAll<HTMLButtonElement>('.hand-tile');click(hand[0]);hand[0].focus();
  act(()=>hand[0].dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true})));act(()=>hand[0].dispatchEvent(new KeyboardEvent('keydown',{key:'d',bubbles:true})));
  expect(deserializeState(localStorage.getItem(SAVE_KEY)!)!.turn).toBe(state.turn);expect(deserializeState(localStorage.getItem(SAVE_KEY)!)!.discardedThisTurn).toBe(false);
  act(()=>hand[0].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})));expect(document.activeElement).toBe(hand[1]);
});

it('filters the reference codex without touching a run save',()=>{
  localStorage.setItem(SAVE_KEY,JSON.stringify(createRun('codex-safe')));const before=localStorage.getItem(SAVE_KEY);render();click(buttonWith('Codex'));
  const input=container.querySelector<HTMLInputElement>('#codex-search')!;const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!;
  act(()=>{setter.call(input,'frost heart');input.dispatchEvent(new Event('input',{bubbles:true}));});
  expect(container.textContent).toContain('Relics (1)');expect(container.textContent).toContain('Frost Heart');expect(localStorage.getItem(SAVE_KEY)).toBe(before);
});

it('collects only after session opt-in, stops on reload, and clears on request',async()=>{
 const {DIAGNOSTICS_KEY}=await import('./diagnostics');render();click(buttonWith('Start new run'));expect(localStorage.getItem(DIAGNOSTICS_KEY)).toBeNull();
 act(()=>root!.unmount());root=null;container.remove();render();click(buttonWith('Settings'));
 const checkbox=[...container.querySelectorAll('label')].find(el=>el.textContent?.includes('Collect local diagnostic counts'))!.querySelector('input')!;
 expect(checkbox.checked).toBe(false);click(checkbox);click(buttonWith('Back'));click(buttonWith('Start new run'));
 expect(JSON.parse(localStorage.getItem(DIAGNOSTICS_KEY)!)).toMatchObject({commands:1,runsStarted:1});
 const raw=localStorage.getItem(DIAGNOSTICS_KEY)!;expect(raw).not.toContain('seed');
 act(()=>root!.unmount());root=null;container.remove();render();click(buttonWith('Settings'));
 const next=[...container.querySelectorAll('label')].find(el=>el.textContent?.includes('Collect local diagnostic counts'))!.querySelector('input')!;expect(next.checked).toBe(false);
 expect(container.textContent).toContain('Commands: 1');click(buttonWith('Clear local diagnostics'));expect(localStorage.getItem(DIAGNOSTICS_KEY)).toBeNull();expect(container.textContent).toContain('Local diagnostics cleared');
});

it('retains corrupt history and reports the failure while still saving a victory',async()=>{
 const {default:replay}=await import('../engine/__tests__/golden-replay.json');const {executeCommand}=await import('../engine/engine');const {HISTORY_KEY}=await import('./storage');
 let state=createRun(replay.seed);const commands=replay.commands as GameCommand[];
 for(const command of commands.slice(0,-1))state=executeCommand(state,command,10).state;
 const last=commands.at(-1)!;expect(last.type).toBe('CHOOSE_TREASURE');if(last.type!=='CHOOSE_TREASURE')throw Error('unexpected replay');
 localStorage.setItem(SAVE_KEY,JSON.stringify(state));localStorage.setItem(HISTORY_KEY,'{bad history');render();click(buttonWith('Continue saved run'));click(buttonWith(getRelicDef(last.relicId!)!.name));
 expect(container.textContent).toContain('Victory');expect(container.textContent).toContain('Could not save run history');expect(localStorage.getItem(HISTORY_KEY)).toBe('{bad history');expect(deserializeState(localStorage.getItem(SAVE_KEY)!)?.phase).toBe('victory');
});
