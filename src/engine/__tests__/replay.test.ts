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
  expect(createHash('sha256').update(JSON.stringify(s)).digest('hex')).toBe('44c981e807b3734b4111510a1cd57c42dbae73b9a08345a56d39452e6c591de5');
});
