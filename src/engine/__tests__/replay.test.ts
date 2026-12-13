import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { createRun, executeCommand } from '../engine';
import type { GameCommand } from '../types';
import replay from './golden-replay.json';

it('replays a fixed complete run and matches the golden victory hash', () => {
  let s = createRun(replay.seed);
  for (const command of replay.commands as GameCommand[]) {
    const result = executeCommand(s, command);
    expect(result.events.some(e=>e.type==='COMMAND_REJECTED')).toBe(false);
    s = result.state;
  }
  expect(s.phase).toBe('victory');
  expect(s.floorsCleared).toBe(3);
  expect(createHash('sha256').update(JSON.stringify(s)).digest('hex')).toBe('c1f35242cabae0463c83cf83022a5e5435739263cc1d60e34fb2324f7aa04c3b');
});
