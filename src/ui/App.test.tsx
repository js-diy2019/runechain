// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App';
import { SAVE_KEY, deserializeState } from '../engine/save';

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
  expect(container.textContent).toContain('Attacks for 6');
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
