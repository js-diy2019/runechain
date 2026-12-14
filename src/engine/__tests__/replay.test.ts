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
  expect(createHash('sha256').update(JSON.stringify(s)).digest('hex')).toBe('8bbc79dc8e5c1770e9595692d907f66498caeb22604d564c80c2b87e5b9522ea');
});
