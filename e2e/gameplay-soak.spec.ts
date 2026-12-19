import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRun } from '../src/engine/engine';
import { getRelicDef } from '../src/engine/relics';
import type { GameCommand, RunState } from '../src/engine/types';

const replay=JSON.parse(readFileSync(new URL('../src/engine/__tests__/golden-replay.json',import.meta.url),'utf8')) as {seed:string;commands:GameCommand[]};
const key='runechain.save.v4';
async function runCommands(page:Page){
 for(const c of replay.commands){
  const s=JSON.parse((await page.evaluate(k=>localStorage.getItem(k),key))!) as RunState;
  switch(c.type){
   case 'CHOOSE_MAP_NODE':await page.locator(`[data-node-id="${c.nodeId}"]`).click();break;
   case 'PLAY_TILE':if(c.targetId)await page.locator(`[data-enemy-id="${c.targetId}"]`).click();await page.locator('.hand-tile').nth(s.hand.findIndex(t=>t.id===c.tileId)).click();await page.getByRole('button',{name:c.end==='left'?'Place left':'Place right'}).click();break;
   case 'DISCARD_TILE':await page.locator('.hand-tile').nth(s.hand.findIndex(t=>t.id===c.tileId)).click();await page.getByRole('button',{name:'Discard selected'}).click();break;
   case 'END_TURN':await page.getByRole('button',{name:'End turn'}).click();break;
   case 'CHOOSE_EVENT':await page.locator(`[data-event-choice="${c.choiceId}"]${c.tileId?`[data-event-tile="${c.tileId}"]`:''}`).click();break;
   case 'CHOOSE_REWARD':await page.getByRole('button',{name:s.rewardChoices.find(r=>r.id===c.rewardId)!.label}).click();break;
   case 'CHOOSE_TREASURE':await page.getByRole('button',{name:getRelicDef(c.relicId!)!.name}).click();break;
   case 'REST_ACTION':if(c.action==='heal')await page.getByRole('button',{name:'Rest and heal'}).click();else{await page.getByRole('button',{name:'Remove a tile'}).click();await page.getByRole('button',{name:`Remove ${c.tileId}`,exact:true}).click();}break;
   case 'LEAVE_SHOP':await page.getByRole('button',{name:'Leave shop'}).click();break;
   case 'BUY_SHOP_ITEM':{const offer=s.shopOffers.find(o=>o.id===c.offerId)!;const label=offer.kind==='relic'?getRelicDef(offer.relicId!)!.name:offer.kind==='heal'?'Heal 25 HP':'New random tile';await page.getByRole('button',{name:label}).click();break;}
   default:throw new Error(`Unsupported replay command ${c.type}`);
  }
 }
}
test('repeated complete games remain deterministic in one browser page',async({page,context})=>{
 test.skip(process.env.RUNE_GAMEPLAY_SOAK!=='1','Set RUNE_GAMEPLAY_SOAK=1 to run the optional gameplay soak.');
 const runs=Number(process.env.RUNE_GAMEPLAY_SOAK_RUNS??10);if(!Number.isSafeInteger(runs)||runs<1||runs>200)throw Error('RUNE_GAMEPLAY_SOAK_RUNS must be an integer from 1 to 200');test.setTimeout(Math.max(360_000,runs*30_000));
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('/');await page.evaluate(({key,initial})=>{localStorage.setItem(key,initial);localStorage.setItem('runechain.settings.v3',JSON.stringify({muted:true,animationSpeed:'instant',tutorialComplete:true}));},{key,initial:JSON.stringify(createRun(replay.seed))});
 await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();const cdp=await context.newCDPSession(page);await cdp.send('HeapProfiler.enable');const heap:number[]=[];
 for(let i=0;i<runs;i++){
  await runCommands(page);await expect(page.getByRole('heading',{name:'Victory'})).toBeVisible();
  const saved=(await page.evaluate(k=>localStorage.getItem(k),key))!;expect(createHash('sha256').update(saved).digest('hex')).toBe('8bbc79dc8e5c1770e9595692d907f66498caeb22604d564c80c2b87e5b9522ea');
  await cdp.send('HeapProfiler.collectGarbage');heap.push((await cdp.send('Runtime.getHeapUsage')).usedSize);
  if((i+1)%10===0)console.log(`Completed gameplay soak run ${i+1}/${runs}; post-GC JS heap ${heap.at(-1)} bytes`);
  if(i<runs-1)await page.getByRole('button',{name:'Restart with same seed'}).click();
 }
 expect(errors).toEqual([]);console.log(`Gameplay soak: ${runs} complete runs in one page; post-GC JS heap bytes per run: ${heap.join(', ')}`);await cdp.detach();
});
