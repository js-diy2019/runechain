import { test, expect, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { GameCommand } from '../src/engine/types';
import { createRun } from '../src/engine/engine';
const replay=JSON.parse(readFileSync(new URL('../src/engine/__tests__/golden-replay.json',import.meta.url),'utf8')) as {seed:string;commands:GameCommand[]};
const SAVE='runechain.save.v4';
const SETTINGS='runechain.settings.v2';

test('tutorial teaches all steps and completion survives reload',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Learn to play'}).click();
 for(let i=0;i<3;i++){await page.locator('.hand-tile').first().click();await page.getByRole('button',{name:'Place right'}).click();}
 await page.locator('.hand-tile').first().click();await page.getByRole('button',{name:'Discard selected'}).click();
 await expect(page.getByText(/Read the enemy intent/)).toBeVisible();await page.getByRole('button',{name:'End turn'}).click();
 await expect(page.getByRole('button',{name:'Replay tutorial'})).toBeVisible();
 await page.reload();await expect(page.getByRole('button',{name:'Replay tutorial'})).toBeVisible();
});
test('mute persists and skip clears active presentation',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('checkbox',{name:'Mute audio'}).check();await page.reload();await page.getByRole('button',{name:'Settings',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Mute audio'})).toBeChecked();
 await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('button',{name:'Start new run'}).click();
 await expect(page.locator('.presentation-cue')).toBeVisible();await page.getByRole('button',{name:'Skip animations'}).click();await expect(page.locator('.presentation-cue')).toHaveCount(0);
});
async function runReplay(page:Page,speed:'1x'|'instant'){
 const errors:string[]=[];page.on('pageerror',err=>errors.push(err.message));page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
 await page.addInitScript(({key,speed,save,initial})=>{localStorage.setItem(key,JSON.stringify({animationSpeed:speed,muted:true,tutorialComplete:true}));localStorage.setItem(save,initial);},{key:SETTINGS,speed,save:SAVE,initial:JSON.stringify(createRun(replay.seed))});
 await page.goto('/');await page.getByRole('button',{name:'Continue saved run'}).click();
 for(const c of replay.commands){
  const s=JSON.parse((await page.evaluate(key=>localStorage.getItem(key),SAVE))!);
  switch(c.type){
   case 'CHOOSE_MAP_NODE': {const n=s.map.find((x:{id:string})=>x.id===c.nodeId);await page.getByRole('button',{name:`Column ${n.column+1}, row ${n.row+1}: ${n.type}`}).click();break;}
   case 'PLAY_TILE': {const i=s.hand.findIndex((x:{id:string})=>x.id===c.tileId);if(c.targetId)await page.locator(`[data-enemy-id="${c.targetId}"]`).click();await page.locator('.hand-tile').nth(i).click();await page.getByRole('button',{name:c.end==='left'?'Place left':'Place right'}).click();break;}
   case 'DISCARD_TILE': {const i=s.hand.findIndex((x:{id:string})=>x.id===c.tileId);await page.locator('.hand-tile').nth(i).click();await page.getByRole('button',{name:'Discard selected'}).click();break;}
   case 'END_TURN':await page.getByRole('button',{name:'End turn'}).click();break;
   case 'CHOOSE_EVENT':await page.locator(`[data-event-choice="${c.choiceId}"]${c.tileId?`[data-event-tile="${c.tileId}"]`:''}`).click();break;
   case 'CHOOSE_REWARD': {const r=s.rewardChoices.find((x:{id:string})=>x.id===c.rewardId);await page.getByRole('button',{name:r.label}).click();break;}
   case 'CHOOSE_TREASURE': {const {RELIC_DEFS}=await import('../src/engine/relics');const r=RELIC_DEFS.find(x=>x.id===c.relicId)!;await page.getByRole('button',{name:r.name}).click();break;}
   case 'REST_ACTION':if(c.action==='heal')await page.getByRole('button',{name:'Rest and heal'}).click();else {await page.getByRole('button',{name:'Remove a tile'}).click();await page.getByRole('button',{name:`Remove ${c.tileId}`,exact:true}).click();}break;
   case 'LEAVE_SHOP':await page.getByRole('button',{name:'Leave shop'}).click();break;
   case 'BUY_SHOP_ITEM': {const offer=s.shopOffers.find((x:{id:string})=>x.id===c.offerId);const {RELIC_DEFS}=await import('../src/engine/relics');const label=offer.kind==='relic'?RELIC_DEFS.find(x=>x.id===offer.relicId)!.name:offer.kind==='heal'?'Heal 25 HP':'New random tile';await page.getByRole('button',{name:label}).click();break;}
   default:throw Error(`Unsupported replay command ${c.type}`);
  }
 }
 await expect(page.getByRole('heading',{name:'Victory'})).toBeVisible();expect(errors).toEqual([]);
 return createHash('sha256').update((await page.evaluate(key=>localStorage.getItem(key),SAVE))!).digest('hex');
}
test('a complete replay has the same hash with normal and instant presentation, without console errors',async({browser})=>{
 const a=await browser.newContext();const b=await browser.newContext();
 const normal=await runReplay(await a.newPage(),'1x');const instant=await runReplay(await b.newPage(),'instant');
 expect(normal).toBe(instant);expect(normal).toBe('8bbc79dc8e5c1770e9595692d907f66498caeb22604d564c80c2b87e5b9522ea');await a.close();await b.close();
});

test('resumes an event and pays to remove the selected Blight',async({page})=>{
 const {createCurseTile}=await import('../src/engine/curses');
 const state=createRun('browser-event');state.phase='event';state.map[0].type='event';state.currentNodeId=state.map[0].id;state.eventState={activeId:'chain-smith',seenIds:['chain-smith']};state.gold=20;state.collection.push(createCurseTile('browser-curse','ash-clog'));
 await page.goto('/');await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:SAVE,value:JSON.stringify(state)});await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();
 await expect(page.getByRole('heading',{name:'Chain Smith'})).toBeVisible();await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();
 await page.locator('[data-event-choice="repair"][data-event-tile="browser-curse"]').click();
 const saved=JSON.parse((await page.evaluate(key=>localStorage.getItem(key),SAVE))!);expect(saved.phase).toBe('map');expect(saved.gold).toBe(0);expect(saved.collection.some((t:{id:string})=>t.id==='browser-curse')).toBe(false);
});

test('targets a selected enemy in a generated group',async({page})=>{
 const {executeCommand}=await import('../src/engine/engine');let start:ReturnType<typeof createRun>|undefined;
 for(let i=0;i<200&&!start;i++){const s=createRun(`browser-group-${i}`);s.map[0].type='battle';const combat=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;if((combat.enemies?.length??0)>1)start=combat;}
 expect(start).toBeDefined();const state=start!;const target=state.enemies![1];const first=state.enemies![0];const tile=state.hand[0];const expected=executeCommand(state,{type:'PLAY_TILE',tileId:tile.id,end:'right',targetId:target.instanceId}).state;
 await page.goto('/');await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:SAVE,value:JSON.stringify(state)});await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();
 await page.locator(`[data-enemy-id="${target.instanceId}"]`).click();await page.locator('.hand-tile').first().click();await page.getByRole('button',{name:'Place right'}).click();
 const saved=JSON.parse((await page.evaluate(key=>localStorage.getItem(key),SAVE))!);expect(saved.enemies.find((e:{instanceId:string})=>e.instanceId===first.instanceId).hp).toBe(first.hp);expect(saved.enemies).toEqual(expected.enemies);
});
