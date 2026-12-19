import { test, expect } from '@playwright/test';
import { createRun } from '../src/engine/engine';

test('repeated reload, continue and deck-dialog cycles preserve the save',async({page,context})=>{
 test.skip(process.env.RUNE_SOAK!=='1','Set RUNE_SOAK=1 to run the optional browser soak sample.');
 test.setTimeout(180_000);
 const key='runechain.save.v4';const initial=JSON.stringify(createRun('m6-soak'));const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 await page.goto('/');await page.evaluate(({key,initial})=>{localStorage.setItem(key,initial);localStorage.setItem('runechain.settings.v3',JSON.stringify({muted:true,animationSpeed:'instant',tutorialComplete:true}));},{key,initial});
 const cdp=await context.newCDPSession(page);await cdp.send('HeapProfiler.enable');const heap:number[]=[];
 for(let i=0;i<100;i++){
  await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();const deck=page.getByRole('button',{name:/^Deck \(/});await deck.click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(deck).toBeFocused();
  expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(initial);
  if(i===0||(i+1)%25===0){await cdp.send('HeapProfiler.collectGarbage');const usage=await cdp.send('Runtime.getHeapUsage');heap.push(usage.usedSize);}
 }
 expect(errors).toEqual([]);console.log(`Soak sample: 100 cycles, post-GC JS heap bytes at cycles 1/25/50/75/100: ${heap.join(', ')}`);
 await cdp.detach();
});
