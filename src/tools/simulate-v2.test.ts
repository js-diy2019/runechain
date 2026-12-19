import {expect,it} from 'vitest';
import {ARCHETYPES} from './simulate';
import {matrixSeed,parseArgs,simulateMatrix,toCsv} from './simulate-v2';
it('accepts valid flags and rejects malformed matrices',()=>{
 expect(parseArgs(['--runs','3','--difficulties','0,10','--archetypes','survival','--seed','stable']).options).toEqual({runs:3,difficulties:[0,10],archetypes:['survival'],seed:'stable'});
 for(const args of [['--runs','0'],['--runs','nan'],['--difficulties','11'],['--difficulties','0,0'],['--difficulties','0,,1'],['--archetypes','fake'],['--seed-mode','bad'],['--seed'],['--wat','x']])expect(()=>parseArgs(args)).toThrow();
});
it('reproduces each archetype and provides complete matrix metrics',()=>{
 const opts={runs:2,difficulties:[0],archetypes:[...ARCHETYPES],seed:'unit'};const a=simulateMatrix(opts),b=simulateMatrix(opts);
 expect(a).toEqual(b);expect(a.totalRuns).toBe(12);expect(a.groups).toHaveLength(6);expect(a.totalViolations).toBe(0);
 expect(a.groups.every(g=>g.floorsCleared.reduce((x,y)=>x+y,0)===2)).toBe(true);expect(toCsv(a).split('\n')).toHaveLength(8);
});

it('generates reproducible, distinct seeds per strategy in independent mode',()=>{
 const options={runs:334,difficulties:[0],archetypes:[...ARCHETYPES],seed:'unit',seedMode:'independent' as const};
 const seeds=options.archetypes.flatMap(a=>Array.from({length:options.runs},(_,i)=>matrixSeed(options,a,0,i)));
 expect(new Set(seeds).size).toBe(2004);expect(matrixSeed(options,'aggressive',0,0)).toBe('unit-0-aggressive-0');
 expect(matrixSeed({...options,seedMode:'shared'},'aggressive',0,0)).toBe('unit-0-0');
 expect(parseArgs(['--seed-mode','independent']).options.seedMode).toBe('independent');
 const a=simulateMatrix({...options,runs:1}),b=simulateMatrix({...options,runs:1});expect(a).toEqual(b);expect(a.seedScheme).toContain('distinct');
});
