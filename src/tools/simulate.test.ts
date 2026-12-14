import { expect, it } from 'vitest';
import { createRun } from '../engine/engine';
import { detectViolations, simulateRun } from './simulate';
it('detects negative gold and replays a bot run deterministically',()=>{
 const s=createRun('invalid');s.gold=-1;expect(detectViolations(s)).toContain('negative gold');
 expect(simulateRun('fixed',2)).toEqual(simulateRun('fixed',2));
});
it('detects malformed live encounter and tile conservation states',()=>{
 const s=createRun('invariant');s.phase='combat';s.enemies=[{...s.enemy,instanceId:'same'},{...s.enemy,instanceId:'same',hp:0}];s.enemy=s.enemies[0];
 s.hand.push(s.hand[0]);
 const violations=detectViolations(s);
 expect(violations).toContain('invalid enemy identities');expect(violations).toContain('invalid living enemy stats');expect(violations).toContain('tile conservation failure');
});
