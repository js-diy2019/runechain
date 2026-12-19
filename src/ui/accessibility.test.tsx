// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import axe from 'axe-core';
import App from './App';
import { createRun, executeCommand } from '../engine/engine';
import { SAVE_KEY } from '../engine/save';

(globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
let root:Root|null=null;
afterEach(()=>{if(root)act(()=>root!.unmount());root=null;document.body.innerHTML='';localStorage.clear();});
async function render(saved?:ReturnType<typeof createRun>) {
 if(saved)localStorage.setItem(SAVE_KEY,JSON.stringify(saved));
 const container=document.createElement('div');document.body.appendChild(container);root=createRoot(container);
 await act(async()=>root!.render(<App/>));
 if(saved){const button=[...container.querySelectorAll('button')].find(b=>b.textContent?.includes('Continue saved run'));expect(button).toBeDefined();await act(async()=>button!.click());}
 return container;
}
async function audit(container:HTMLElement){
 // jsdom has no layout or canvas; contrast and visual usability require browser review.
 const result=await axe.run(container,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},rules:{'color-contrast':{enabled:false}}});
 expect(result.violations.map(v=>`${v.id}: ${v.nodes.map(n=>n.target.join(' ')).join(', ')}`)).toEqual([]);
}
it('has no detected WCAG A/AA violations on the start and map screens in jsdom',async()=>{
 await audit(await render());act(()=>root!.unmount());root=null;document.body.innerHTML='';
 await audit(await render(createRun('axe-map')));
});
it('has no detected WCAG A/AA violations in an event and group combat in jsdom',async()=>{
 const event=createRun('axe-event');event.map[0].type='event';const eventState=executeCommand(event,{type:'CHOOSE_MAP_NODE',nodeId:event.map[0].id}).state;
 await audit(await render(eventState));act(()=>root!.unmount());root=null;document.body.innerHTML='';localStorage.clear();
 let combat=eventState;for(let i=0;i<200;i++){const s=createRun(`axe-combat-${i}`);s.map[0].type='battle';combat=executeCommand(s,{type:'CHOOSE_MAP_NODE',nodeId:s.map[0].id}).state;if((combat.enemies?.length??0)>1)break;}
 expect(combat.enemies!.length).toBeGreaterThan(1);await audit(await render(combat));
});
