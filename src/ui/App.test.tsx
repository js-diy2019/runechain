// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App';
import { LEGACY_SAVE_KEY, SAVE_KEY, deserializeState } from '../engine/save';
import { createRun } from '../engine/engine';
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
afterEach(() => { if (root) act(() => root!.unmount()); root = null; document.body.innerHTML = ''; localStorage.clear(); });

it('starts, places a tile, auto-saves and continues after remount', () => {
  render();
  click(buttonWith('Start new run'));
  for (let i=0; i<20; i++) {
    const state = deserializeState(localStorage.getItem(SAVE_KEY)!)!;
    if (state.phase === 'combat') break;
    if (state.phase === 'map') {
      const nodes=legalMapNodes(state); const node=nodes.find(n=>n.type==='battle') ?? nodes[0];
      click(container.querySelector(`[aria-label="Column ${node.column+1}, row ${node.row+1}: ${node.type}"]`));
    } else if (state.phase==='treasure') click(buttonWith(getRelicDef(state.relicChoices[0])!.name));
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
it('clears a broken legacy save with a visible message', () => {
  localStorage.setItem(LEGACY_SAVE_KEY, '{bad'); render();
  expect(container.textContent).toContain('could not be migrated');
  expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBeNull();
});

it('plays the fixed three-floor victory replay through the UI', async () => {
  const { default: replay } = await import('../engine/__tests__/golden-replay.json');
  const initial = createRun(replay.seed);
  localStorage.setItem(SAVE_KEY, JSON.stringify(initial));
  render(); click(buttonWith('Continue saved run'));
  for (const command of replay.commands) {
    const s=deserializeState(localStorage.getItem(SAVE_KEY)!)!;
    switch(command.type) {
      case 'CHOOSE_MAP_NODE': {
        const n=s.map.find(n=>n.id===command.nodeId)!;
        click(container.querySelector(`[aria-label="Column ${n.column+1}, row ${n.row+1}: ${n.type}"]`)); break;
      }
      case 'PLAY_TILE': {
        const index=s.hand.findIndex(t=>t.id===command.tileId);
        click(container.querySelectorAll('.hand-tile')[index]);
        click(buttonWith(command.end==='left'?'Place left':'Place right')); break;
      }
      case 'DISCARD_TILE': {
        const index=s.hand.findIndex(t=>t.id===command.tileId);
        click(container.querySelectorAll('.hand-tile')[index]); click(buttonWith('Discard selected')); break;
      }
      case 'END_TURN': click(buttonWith('End turn')); break;
      case 'CHOOSE_REWARD': click(buttonWith(s.rewardChoices.find(r=>r.id===command.rewardId)!.label)); break;
      case 'CHOOSE_TREASURE': click(buttonWith(getRelicDef(command.relicId!)!.name)); break;
      case 'REST_ACTION': click(buttonWith('Rest and heal')); break;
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
  expect(JSON.parse(localStorage.getItem('runechain.settings.v2')!).tutorialComplete).toBe(true);
  expect(localStorage.getItem(SAVE_KEY)).toBe(saved);
});
