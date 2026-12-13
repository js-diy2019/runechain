import { expect, it } from 'vitest';
import { createRun } from '../engine/engine';
import { detectViolations, simulateRun } from './simulate';
it('detects negative gold and replays a bot run deterministically',()=>{
 const s=createRun('invalid');s.gold=-1;expect(detectViolations(s)).toContain('negative gold');
 expect(simulateRun('fixed',2)).toEqual(simulateRun('fixed',2));
});
