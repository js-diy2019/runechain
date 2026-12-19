import { expect, it } from 'vitest';
import { createRun } from '../engine/engine';
import { simulateRun } from './simulate';
import { verifyMatrix, verifyTrace } from './verify-save-continuity';

it('checks actual run traces and detects invalid restoration and rejected commands',()=>{
 const result=simulateRun('continuity-unit',0,'survival');const trace=verifyTrace('continuity-unit',0,result.commands,result.state);
 expect(result.violations).toEqual([]);expect(trace.errors).toEqual([]);expect(trace.checkpoints).toBe(result.commands.length+1);
 expect(verifyTrace('continuity-unit',0,result.commands,result.state,()=>null).errors[0]).toContain('round-trip mismatch');
 const initial=createRun('bad-command');expect(verifyTrace('bad-command',0,[{type:'END_TURN'}],initial).errors[0]).toContain('rejected END_TURN');
});
it('validates matrix options and produces reproducible results',()=>{
 const options={runsPerCell:1,seed:'continuity-test',difficulties:[0,10],archetypes:['aggressive' as const]};
 const a=verifyMatrix(options);expect(a).toEqual(verifyMatrix(options));expect(a.runs).toBe(2);expect(a.violations).toBe(0);expect(a.checkpoints).toBeGreaterThan(2);
 expect(()=>verifyMatrix({...options,runsPerCell:0})).toThrow();expect(()=>verifyMatrix({...options,difficulties:[0,0]})).toThrow();expect(()=>verifyMatrix({...options,seed:' '})).toThrow();
});
