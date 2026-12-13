import { useState } from 'react';
import { createRun, executeCommand } from '../../engine/engine';
import type { GameCommand, RunState, Tile } from '../../engine/types';
import type { GameEvent } from '../../engine/events';
import type { AnimationDescriptor } from '../../presentation/registry';
import { Hand } from './Hand';
import { ChainView } from './ChainView';
import { EnemyPanel } from './EnemyPanel';
import { getLegalEnds } from '../../engine/chain';
const tile=(id:string,a:number,b:number,elementA:Tile['a']['element'],elementB:Tile['b']['element'],engraving?:Tile['engraving']):Tile=>({id,a:{pips:a,element:elementA},b:{pips:b,element:elementB},...(engraving?{engraving}:{})});
export function tutorialRun():RunState {
 const s=createRun('runechain-tutorial-v1');
 const tiles=[tile('lesson-1',2,3,'neutral','fire'),tile('lesson-2',3,4,'fire','frost'),tile('lesson-3',4,1,'frost','neutral','sharpened'),tile('lesson-4',1,2,'neutral','neutral'),tile('lesson-5',4,5,'arcane','neutral')];
 s.phase='combat';s.enemy={name:'Training Sentinel',hp:200,maxHp:200,attack:6,burnStacks:0};s.chain=[];s.hand=tiles;s.collection=[...tiles,...s.collection];s.deck=s.deck.filter(t=>!tiles.some(x=>x.id===t.id));return s;
}
const messages=[
 'Select the 2–3 tile, then place it on the right. The first tile always fits.',
 'Select the 3–4 tile. Match its 3 to the open 3 on the right: both touching halves are Fire, so they react.',
 'Select the 4–1 Sharpened tile and place it on the right. Its engraving adds damage; the Frost halves also react.',
 'Select the 1–2 tile and discard it. You may discard once per turn to draw a replacement.',
 'Read the enemy intent above: it attacks for 6. End the turn to resolve Burn, the attack, and your draw.',
];
export function Tutorial({onFinish,onEvents,cue,onSkipAnimations}:{onFinish:()=>void;onEvents:(events:GameEvent[])=>void;cue:AnimationDescriptor|null;onSkipAnimations:()=>void}) {
 const [state,setState]=useState(tutorialRun);const [step,setStep]=useState(0);const [selected,setSelected]=useState<string|null>(null);const [error,setError]=useState('');
 const selectedTile=state.hand.find(t=>t.id===selected);
 function send(c:GameCommand){
  const expected=step<3 ? c.type==='PLAY_TILE'&&c.tileId===`lesson-${step+1}`&&c.end==='right' : step===3 ? c.type==='DISCARD_TILE'&&c.tileId==='lesson-4' : c.type==='END_TURN';
  if(!expected){setError('Follow the highlighted lesson instruction, or skip the tutorial.');return;}
  const result=executeCommand(state,c);onEvents(result.events);
  if(result.events.some(e=>e.type==='COMMAND_REJECTED')){setError('That action is not legal.');return;}
  setState(result.state);setSelected(null);setError('');if(step===4)onFinish();else setStep(step+1);
 }
 return <main className="app tutorial"><header><div><span className="eyebrow">A SAFE PRACTICE FIGHT</span><h1>Learn Runechain</h1></div><div className="header-right"><button onClick={onSkipAnimations}>Skip animations</button><button onClick={onFinish}>Skip tutorial</button></div></header>
  <section className="lesson" aria-live="polite"><strong>Lesson {step+1} / {messages.length}</strong><p>{messages[step]}</p></section>
  <EnemyPanel state={state}/><ChainView chain={state.chain} legalEnds={selectedTile?getLegalEnds(state.chain,selectedTile):[]} onPlace={end=>selected&&send({type:'PLAY_TILE',tileId:selected,end})}/><Hand tiles={state.hand} selected={selected} onSelect={id=>setSelected(id)}/>
  <div className="controls"><button onClick={()=>selected&&send({type:'DISCARD_TILE',tileId:selected})} disabled={!selected}>Discard selected & draw</button><button className="primary" onClick={()=>send({type:'END_TURN'})}>End turn</button></div>
  {error&&<p role="alert">{error}</p>}<div className="presentation-stage" aria-live="polite">{cue&&<div className={`presentation-cue cue-${cue.kind}`}>{cue.label}</div>}</div>
 </main>;
}
