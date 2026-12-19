import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { createRun, executeCommand } from '../src/engine/engine';

const require=createRequire(import.meta.url);
const axeSource=readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
async function audit(page:Page){
 await page.addScriptTag({content:axeSource});
 const violations=await page.evaluate(async()=>{
   const axe=(window as unknown as {axe:{run:(options:unknown)=>Promise<{violations:Array<{id:string;impact:string;nodes:Array<{target:string[];failureSummary:string}>}>}>}}).axe;
   const result=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
   return result.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>({target:n.target,details:n.failureSummary}))}));
 });
 expect(violations).toEqual([]);
}
test('settings v2 migrates non-destructively and shortcut preference persists',async({page})=>{
 const old=JSON.stringify({unlockedDifficulty:3,largeText:true,muted:true});
 await page.addInitScript(value=>localStorage.setItem('runechain.settings.v2',value),old);
 await page.goto('/');await page.getByRole('button',{name:'Settings',exact:true}).click();
 const shortcuts=page.getByRole('checkbox',{name:'Combat keyboard shortcuts (E and D)'});await expect(shortcuts).toBeChecked();await shortcuts.uncheck();
 await page.reload();await page.getByRole('button',{name:'Settings',exact:true}).click();await expect(shortcuts).not.toBeChecked();
 expect(await page.evaluate(()=>localStorage.getItem('runechain.settings.v2'))).toBe(old);
});
test('axe checks start, settings, map, event and multi-enemy combat',async({page})=>{
 await page.goto('/');await audit(page);await page.getByRole('button',{name:'Settings',exact:true}).click();await audit(page);
 const map=createRun('axe-browser-map');await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:'runechain.save.v4',state:map});
 await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();await audit(page);
 const event=createRun('axe-browser-event');event.map[0].type='event';const eventState=executeCommand(event,{type:'CHOOSE_MAP_NODE',nodeId:event.map[0].id}).state;
 await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:'runechain.save.v4',state:eventState});await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();await audit(page);
 let combat=map;for(let i=0;i<200;i++){const s=createRun(`axe-browser-${i}`);s.map[0].type='battle';combat=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;if((combat.enemies?.length??0)>1)break;}
 expect(combat.enemies!.length).toBeGreaterThan(1);
 await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:'runechain.save.v4',state:combat});await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();await audit(page);
});
test('axe checks reward, shop, rest, treasure, engraving and deck dialog',async({page})=>{
 async function load(state:ReturnType<typeof createRun>){
  await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:'runechain.save.v4',value:state});await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();
 }
 await page.goto('/');
 for(const type of ['shop','rest','treasure'] as const){const s=createRun(`axe-${type}`);s.map[0].type=type;const r=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id});await load(r.state);await audit(page);}
 const reward=createRun('axe-reward');reward.phase='reward';reward.rewardChoices=[{id:'reward-heal',kind:'heal',label:'Heal',description:'Restore HP.'},{id:'reward-engrave',kind:'engrave',label:'Engrave a tile',description:'Choose an engraving.'}];
 await load(reward);await audit(page);await page.getByRole('button',{name:'Engrave a tile'}).click();await audit(page);
 await page.getByRole('button',{name:'Choose tile'}).click();await audit(page);await page.getByRole('button',{name:'Close',exact:true}).click();
});
test('axe checks engravings and Blights in a combat hand',async({page})=>{
 const {createCurseTile}=await import('../src/engine/curses');const s=createRun('axe-tiles');s.map[0].type='battle';const combat=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;
 const tile=combat.hand[0];tile.engraving='wild';combat.collection.find(t=>t.id===tile.id)!.engraving='wild';
 const curse=createCurseTile(`tile-${combat.nextTileId++}`,'blood-pact');combat.collection.push(curse);combat.hand.push(curse);
 await page.goto('/');await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:'runechain.save.v4',value:combat});await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();await audit(page);
});
test('keyboard-only deck dialog contains focus and returns it to the opener',async({page})=>{
 const state=createRun('keyboard-dialog');await page.goto('/');await page.evaluate(value=>localStorage.setItem('runechain.save.v4',JSON.stringify(value)),state);await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();
 const opener=page.getByRole('button',{name:/^Deck \(/});await opener.focus();await page.keyboard.press('Enter');const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'Close'})).toBeFocused();
 for(let i=0;i<6;i++){await page.keyboard.press('Tab');expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);}
 await page.keyboard.press('Shift+Tab');expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused();
});
test('tile and target controls expose descriptive accessible names',async({page})=>{
 const {createCurseTile}=await import('../src/engine/curses');let combat=createRun('accessible-name');for(let i=0;i<200;i++){const s=createRun(`name-${i}`);s.map[0].type='battle';combat=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;if((combat.enemies?.length??0)>1)break;}
 const curse=createCurseTile(`tile-${combat.nextTileId++}`,'ash-clog');combat.collection.push(curse);combat.hand.push(curse);
 await page.goto('/');await page.evaluate(value=>localStorage.setItem('runechain.save.v4',JSON.stringify(value)),combat);await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();
 await expect(page.getByRole('button',{name:/Blight Ash Clog.*Unplayable/i})).toBeVisible();const target=combat.enemies![1];const button=page.getByRole('button',{name:new RegExp(`Select target: ${target.name}`)});await button.click();await expect(page.getByRole('button',{name:new RegExp(`Targeted: ${target.name}`)})).toHaveAttribute('aria-pressed','true');
});
test('start screen fits a narrow mobile viewport without page-level horizontal scrolling',async({page})=>{
 await page.setViewportSize({width:320,height:640});await page.goto('/');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await audit(page);
});
test('codex is searchable and passes browser axe checks',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Codex',exact:true}).click();await audit(page);
 await page.getByLabel('Search codex').fill('frost heart');await page.getByText('Relics (1)').click();await expect(page.getByText('Frost Heart',{exact:true})).toBeVisible();await audit(page);
 await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page.getByRole('button',{name:'New run'})).toBeVisible();
});
test('a failed quarantine never overwrites the original save during play',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('runechain.save.v4','broken-save');
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){if(key.includes('.quarantine'))throw new DOMException('quota','QuotaExceededError');set.call(this,key,value);};
 });
 await page.goto('/');await expect(page.getByText(/original was retained/i)).toBeVisible();await page.getByRole('button',{name:'Start new run'}).click();
 await expect(page.getByText(/run progress is in memory only/i)).toBeVisible();
 await page.locator('[data-node-id]').first().click();await expect(page.getByText(/run progress is in memory only/i)).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('runechain.save.v4'))).toBe('broken-save');
});
test('storage write failures leave a playable in-memory run with a visible warning',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('quota','QuotaExceededError');};});
 await page.goto('/');await page.getByRole('button',{name:'Start new run'}).click();await expect(page.getByText(/could not save locally/i)).toBeVisible();
 await expect(page.locator('[data-node-id]').first()).toBeVisible();await page.locator('[data-node-id]').first().click();await expect(page.getByText(/could not save locally/i)).toBeVisible();
});
test('a blocked storage getter does not prevent starting a run',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError');},configurable:true});});
 await page.goto('/');await expect(page.getByText(/browser storage is unavailable/i)).toBeVisible();await page.getByRole('button',{name:'Start new run'}).click();
 await expect(page.getByText(/run progress is in memory only/i)).toBeVisible();await expect(page.locator('[data-node-id]').first()).toBeVisible();
});
test('local diagnostics require consent, stop immediately, reset on reload and can be cleared',async({page})=>{
 const key='runechain.diagnostics.v1';await page.goto('/');await page.getByRole('button',{name:'Settings',exact:true}).click();
 const optin=page.getByRole('checkbox',{name:'Collect local diagnostic counts for this session'});await expect(optin).not.toBeChecked();await audit(page);await optin.check();
 await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('button',{name:'Start new run'}).click();await audit(page);
 const before=await page.evaluate(k=>localStorage.getItem(k),key);expect(JSON.parse(before!)).toMatchObject({commands:1,runsStarted:1});expect(before).not.toContain('seed');
 await page.getByRole('button',{name:'Stop local diagnostics'}).click();await expect(page.getByText(/Local diagnostics stopped/)).toBeVisible();await page.locator('[data-node-id]').first().click();expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe(before);
 await page.reload();await page.getByRole('button',{name:'Settings',exact:true}).click();await expect(optin).not.toBeChecked();await expect(page.getByText(/Commands: 1/)).toBeVisible();await page.getByRole('button',{name:'Clear local diagnostics'}).click();
 await expect(page.getByText('Local diagnostics cleared.')).toBeVisible();expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBeNull();
});
test('local diagnostics do not change saved gameplay outcomes',async({page})=>{
 const initial=createRun('diagnostics-parity');const key='runechain.save.v4';
 await page.goto('/');await page.evaluate(({key,initial})=>localStorage.setItem(key,JSON.stringify(initial)),{key,initial});await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();await page.locator('[data-node-id]').first().click();
 const without=await page.evaluate(key=>localStorage.getItem(key),key);
 await page.evaluate(({key,initial})=>localStorage.setItem(key,JSON.stringify(initial)),{key,initial});await page.reload();await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('checkbox',{name:'Collect local diagnostic counts for this session'}).check();await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('button',{name:'Continue saved run'}).click();await page.locator('[data-node-id]').first().click();
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(without);
});

test('unreadable diagnostics are retained and never block the run',async({page})=>{
 const key='runechain.diagnostics.v1';await page.addInitScript(key=>localStorage.setItem(key,'bad diagnostic data'),key);
 await page.goto('/');await page.getByRole('button',{name:'Settings',exact:true}).click();await expect(page.getByText(/Existing diagnostics could not be read/)).toBeVisible();await page.getByRole('checkbox',{name:'Collect local diagnostic counts for this session'}).check();
 await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('button',{name:'Start new run'}).click();await expect(page.getByText(/Local diagnostics could not be saved/)).toBeVisible();
 expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('bad diagnostic data');await expect(page.locator('[data-node-id]').first()).toBeVisible();
});
test('narrow mobile viewport keeps map, event and combat usable without page-level overflow',async({page})=>{
 await page.setViewportSize({width:320,height:640});await page.goto('/');
 async function load(state:ReturnType<typeof createRun>){await page.evaluate(value=>localStorage.setItem('runechain.save.v4',JSON.stringify(value)),state);await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();}
 const states=[createRun('mobile-map')];for(const type of ['event','battle'] as const){const s=createRun(`mobile-${type}`);s.map[0].type=type;states.push(executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state);}
 for(const state of states){await load(state);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`page overflow on ${state.phase}`).toBe(true);await audit(page);}
 const chain=page.getByRole('region',{name:'Tile chain, scroll horizontally'});expect(await chain.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);await chain.focus();await page.keyboard.press('ArrowRight');await expect.poll(()=>chain.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
});
test('a corrupted history record is retained when a run ends',async({page})=>{
 const replay=JSON.parse(readFileSync(new URL('../src/engine/__tests__/golden-replay.json',import.meta.url),'utf8'));const {getRelicDef}=await import('../src/engine/relics');
 const commands=replay.commands as import('../src/engine/types').GameCommand[];let state=createRun(replay.seed);for(const command of commands.slice(0,-1))state=executeCommand(state,command,10).state;
 const last=commands.at(-1)!;expect(last.type).toBe('CHOOSE_TREASURE');if(last.type!=='CHOOSE_TREASURE')throw Error('unexpected replay');
 await page.goto('/');await page.evaluate(state=>{localStorage.setItem('runechain.save.v4',JSON.stringify(state));localStorage.setItem('runechain.history.v1','{bad history');},state);await page.reload();await page.getByRole('button',{name:'Continue saved run'}).click();await page.getByRole('button',{name:getRelicDef(last.relicId!)!.name}).click();
 await expect(page.getByRole('heading',{name:'Victory'})).toBeVisible();await expect(page.getByRole('alert')).toContainText('Could not save run history');
 expect(await page.evaluate(()=>localStorage.getItem('runechain.history.v1'))).toBe('{bad history');expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('runechain.save.v4')!).phase)).toBe('victory');
});
test('emulated touch and reduced motion can play a combat turn at a narrow viewport',async({browser})=>{
 const {legalMapNodes}=await import('../src/engine/map');let combat:ReturnType<typeof createRun>|undefined;
 for(let i=0;i<200&&!combat;i++){const s=createRun(`touch-${i}`);const node=legalMapNodes(s).find(n=>n.type==='battle');if(node)combat=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:node.id}).state;}
 expect(combat).toBeDefined();const context=await browser.newContext({viewport:{width:320,height:640},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const page=await context.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto('/');await page.evaluate(value=>localStorage.setItem('runechain.save.v4',JSON.stringify(value)),combat!);await page.reload();await page.getByRole('button',{name:'Continue saved run'}).tap();
  expect(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);await audit(page);
  await page.locator('.hand-tile').first().tap();await page.getByRole('button',{name:'Place right'}).tap();
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('runechain.save.v4')!));expect(state.chain.length).toBeGreaterThan(0);await expect(page.locator('.presentation-cue')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await audit(page);expect(errors).toEqual([]);
 }finally{await context.close();}
});
test('large text and forced colors preserve access to start, settings and combat controls',async({page})=>{
 await page.setViewportSize({width:320,height:640});await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});await page.goto('/');
 async function enlarge(){await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});}
 async function checkControls(label:string){
  const clipped=await page.evaluate(()=>[...document.querySelectorAll<HTMLElement>('button,input,select,summary')].filter(el=>{
   if(!el.getClientRects().length||el.closest('.map-scroll,.chain-scroll,.deck-modal'))return false;
   const r=el.getBoundingClientRect();return r.left < -1 || r.right > window.innerWidth+1;
  }).map(el=>({text:el.textContent?.trim().slice(0,80),rect:el.getBoundingClientRect().toJSON()})));
  expect(clipped,`clipped controls on ${label}`).toEqual([]);
 }
 await enlarge();await checkControls('start');await page.getByRole('button',{name:'Settings',exact:true}).click();await checkControls('settings');
 // axe's contrast calculation reports authored colors under forced-colors in Chromium;
 // verify actual forced colors separately, then run full axe with forced colors off.
 const forced=await page.locator('h2').first().evaluate(el=>({color:getComputedStyle(el).color,background:getComputedStyle(el.closest('.start-card')!).backgroundColor,enabled:matchMedia('(forced-colors: active)').matches}));
 expect(forced).toEqual({color:'rgb(0, 0, 0)',background:'rgb(255, 255, 255)',enabled:true});
 await page.emulateMedia({forcedColors:'none'});await audit(page);await page.emulateMedia({forcedColors:'active'});
 const {legalMapNodes}=await import('../src/engine/map');let combat:ReturnType<typeof createRun>|undefined;
 for(let i=0;i<200&&!combat;i++){const s=createRun(`large-text-${i}`);const node=legalMapNodes(s).find(n=>n.type==='battle');if(node)combat=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:node.id}).state;}
 expect(combat).toBeDefined();await page.evaluate(value=>localStorage.setItem('runechain.save.v4',JSON.stringify(value)),combat!);await page.reload();await enlarge();await page.getByRole('button',{name:'Continue saved run'}).click();await checkControls('combat');await page.emulateMedia({forcedColors:'none'});await audit(page);await page.emulateMedia({forcedColors:'active'});
 await page.locator('.hand-tile').first().focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');await expect(page.locator('.hand-tile').first()).toBeFocused();const focus=await page.locator('.hand-tile').first().evaluate(el=>({outline:getComputedStyle(el).outlineStyle,width:getComputedStyle(el).outlineWidth}));expect(focus.outline).not.toBe('none');expect(parseFloat(focus.width)).toBeGreaterThan(0);
});
