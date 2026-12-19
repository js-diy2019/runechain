import { expect, test, type Locator, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRun } from '../src/engine/engine';
import { getRelicDef } from '../src/engine/relics';
import type { GameCommand, RunState } from '../src/engine/types';

const replay=JSON.parse(readFileSync(new URL('../src/engine/__tests__/golden-replay.json',import.meta.url),'utf8')) as {seed:string;commands:GameCommand[]};
const SAVE='runechain.save.v4';
/** Real Tab navigation only: do not click, call focus(), or dispatch synthetic events. */
async function activate(page:Page,locator:Locator){
 await expect(locator).toBeVisible();
 for(let i=0;i<150;i++){
  if(await locator.evaluate(el=>el===document.activeElement)){await page.keyboard.press('Enter');return;}
  await page.keyboard.press('Tab');
 }
 throw new Error(`Could not reach ${await locator.evaluate(el=>el.outerHTML.slice(0,200))} by Tab`);
}
test('the golden victory replay works with keyboard navigation and reloads across phases',async({page})=>{
 test.setTimeout(300_000);const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('/');await page.evaluate(({key,save})=>{localStorage.setItem(key,JSON.stringify({animationSpeed:'instant',muted:true,tutorialComplete:true}));localStorage.setItem('runechain.save.v4',save);},{key:'runechain.settings.v3',save:JSON.stringify(createRun(replay.seed))});
 await page.reload();await activate(page,page.getByRole('button',{name:'Continue saved run'}));
 const pending=new Set<RunState['phase']>(['event','map','rest','treasure','combat','reward','relic_choice']);
 for(const [index,c] of replay.commands.entries()){
  const s=JSON.parse((await page.evaluate(key=>localStorage.getItem(key),SAVE))!) as RunState;
  try {
   switch(c.type){
    case 'CHOOSE_MAP_NODE':await activate(page,page.locator(`[data-node-id="${c.nodeId}"]`));break;
    case 'PLAY_TILE':{
     if(c.targetId)await activate(page,page.locator(`[data-enemy-id="${c.targetId}"]`));
     const i=s.hand.findIndex(t=>t.id===c.tileId);expect(i).toBeGreaterThanOrEqual(0);
     await activate(page,page.locator('.hand-tile').nth(i));await activate(page,page.getByRole('button',{name:c.end==='left'?'Place left':'Place right'}));break;
    }
    case 'DISCARD_TILE':{
     const i=s.hand.findIndex(t=>t.id===c.tileId);expect(i).toBeGreaterThanOrEqual(0);
     await activate(page,page.locator('.hand-tile').nth(i));await activate(page,page.getByRole('button',{name:'Discard selected'}));break;
    }
    case 'END_TURN':await activate(page,page.getByRole('button',{name:'End turn'}));break;
    case 'CHOOSE_EVENT':await activate(page,page.locator(`[data-event-choice="${c.choiceId}"]${c.tileId?`[data-event-tile="${c.tileId}"]`:''}`));break;
    case 'CHOOSE_REWARD':await activate(page,page.getByRole('button',{name:s.rewardChoices.find(r=>r.id===c.rewardId)!.label}));break;
    case 'CHOOSE_TREASURE':await activate(page,page.getByRole('button',{name:getRelicDef(c.relicId!)!.name}));break;
    case 'REST_ACTION':
     if(c.action==='heal')await activate(page,page.getByRole('button',{name:'Rest and heal'}));
     else {await activate(page,page.getByRole('button',{name:'Remove a tile'}));await activate(page,page.getByRole('button',{name:`Remove ${c.tileId}`,exact:true}));}break;
    case 'LEAVE_SHOP':await activate(page,page.getByRole('button',{name:'Leave shop'}));break;
    case 'BUY_SHOP_ITEM':{
     const offer=s.shopOffers.find(o=>o.id===c.offerId)!;
     const label=offer.kind==='relic'?getRelicDef(offer.relicId!)!.name:offer.kind==='heal'?'Heal 25 HP':'New random tile';
     await activate(page,page.getByRole('button',{name:label}));break;
    }
    default:throw new Error(`Unsupported replay command ${c.type}`);
   }
   const saved=await page.evaluate(key=>localStorage.getItem(key),SAVE);const phase=(JSON.parse(saved!) as RunState).phase;
   if(pending.delete(phase)){await page.reload();await activate(page,page.getByRole('button',{name:'Continue saved run'}));expect(await page.evaluate(key=>localStorage.getItem(key),SAVE)).toBe(saved);}
  } catch(error){throw new Error(`Keyboard replay command ${index} (${c.type}) failed`,{cause:error});}
 }
 expect([...pending]).toEqual([]);
 await expect(page.getByRole('heading',{name:'Victory'})).toBeVisible();expect(errors).toEqual([]);
 const saved=(await page.evaluate(key=>localStorage.getItem(key),SAVE))!;
 expect(createHash('sha256').update(saved).digest('hex')).toBe('8bbc79dc8e5c1770e9595692d907f66498caeb22604d564c80c2b87e5b9522ea');
});
