import { expect,it } from 'vitest';
import { currentContent, validateContent } from './validate-content';

it('reports incomplete M5 systems rather than certifying the M3 catalog',()=>{
 const errors=validateContent(currentContent());expect(errors).toContain('battle: 12/24 definitions');expect(errors).toContain('curse acquisition through events is not implemented');
});
it('detects injected duplicate IDs, broken references, missing tooltips, and invalid weights',()=>{
 const base=currentContent();const bad={...base,
  enemies:[...base.enemies,{...base.enemies[0],statsIndex:999}],
  relics:[...base.relics,{...base.relics[0],id:'bad-relic',description:''}],
  weights:{...base.weights,reward:[{common:100,uncommon:1,rare:0,boss:1},...base.weights.reward.slice(1)]},
 };
 const errors=validateContent(bad);
 expect(errors).toContain(`enemy: duplicate ID ${base.enemies[0].id}`);
 expect(errors).toContain(`enemy ${base.enemies[0].id}: broken or invalid stats reference`);
 expect(errors).toContain('relic bad-relic: missing tooltip');expect(errors).toContain('reward floor 1: invalid rarity weights');expect(errors).toContain('reward floor 1: boss rarity is disallowed');
});

it('detects bad curse definitions and missing descriptions',()=>{
 const base=currentContent();const bad={...base,curses:[...base.curses,{...base.curses[0],description:''}]};
 const errors=validateContent(bad);expect(errors).toContain(`curse: duplicate ID ${base.curses[0].id}`);expect(errors).toContain(`curse ${base.curses[0].id}: missing tooltip`);expect(errors).toContain('curse: 9/8 definitions');
});

it('rejects invalid multi-enemy count tables and scaling',()=>{
 const base=currentContent();
 const errors=validateContent({...base,encounterSizeWeights:[[20,30,40],[50,-1,51]],encounterHpScale:[1,0,-1],encounterAttackScale:[1,1,Infinity]});
 expect(errors).toContain('encounter size: expected three floor tables');
 expect(errors).toContain('encounter size floor 1: invalid weights');
 expect(errors).toContain('encounter size floor 2: invalid weights');
 expect(errors).toContain('encounter HP: invalid scaling');
 expect(errors).toContain('encounter attack: invalid scaling');
});
