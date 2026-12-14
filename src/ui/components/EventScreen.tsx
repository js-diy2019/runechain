import { eventChoiceProblem, getRunEvent, curseName } from '../../engine/run-events';
import { ContentGlyph } from './ContentGlyph';
import type { RunState } from '../../engine/types';
export function EventScreen({state,onChoose}:{state:RunState;onChoose:(choiceId:string,tileId?:string)=>void}) {
  const event=getRunEvent(state.eventState.activeId);
  if(!event)return <section className="reward"><h2>Event unavailable</h2><p>This event could not be loaded.</p></section>;
  return <section className="reward"><ContentGlyph kind="event" id={event.id}/><h2>{event.name}</h2><p>{event.description}</p><div className="reward-list">{event.choices.map(choice=>{
    const problem=eventChoiceProblem(state,choice);
    const removes=choice.effects.some(effect=>effect.kind==='remove_curse');
    return <div key={choice.id} className="event-choice"><strong>{choice.label}</strong><p>{choice.description}</p>{problem?<p>{problem}</p>:removes?<div className="controls">{state.collection.filter(tile=>tile.curseId&&!eventChoiceProblem(state,choice,tile.id)).map(tile=><button key={tile.id} data-event-choice={choice.id} data-event-tile={tile.id} onClick={()=>onChoose(choice.id,tile.id)}>{choice.label}: {curseName(tile.curseId!)} ({tile.id})</button>)}</div>:<button data-event-choice={choice.id} onClick={()=>onChoose(choice.id)}>{choice.label}</button>}</div>;
  })}</div></section>;
}
