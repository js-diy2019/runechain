import {expect,it} from 'vitest';
import {ARCHETYPES} from './simulate';
import {parseArgs,simulateMatrix,toCsv} from './simulate-v2';
it('accepts valid flags and rejects malformed matrices',()=>{
 expect(parseArgs(['--runs','3','--difficulties','0,10','--archetypes','survival','--seed','stable']).options).toEqual({runs:3,difficulties:[0,10],archetypes:['survival'],seed:'stable'});
 for(const args of [['--runs','0'],['--runs','nan'],['--difficulties','11'],['--difficulties','0,0'],['--difficulties','0,,1'],['--archetypes','fake'],['--seed'],['--wat','x']])expect(()=>parseArgs(args)).toThrow();
});
it('reproduces each archetype and provides complete matrix metrics',()=>{
 const opts={runs:2,difficulties:[0],archetypes:[...ARCHETYPES],seed:'unit'};const a=simulateMatrix(opts),b=simulateMatrix(opts);
 expect(a).toEqual(b);expect(a.totalRuns).toBe(12);expect(a.groups).toHaveLength(6);expect(a.totalViolations).toBe(0);
 expect(a.groups.every(g=>g.floorsCleared.reduce((x,y)=>x+y,0)===2)).toBe(true);expect(toCsv(a).split('\n')).toHaveLength(8);
});
