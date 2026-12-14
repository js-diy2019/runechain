import { useEffect, useRef } from 'react';
import { CONFIG } from '../../engine/config';
import type { Tile } from '../../engine/types';
import { TileView } from './TileView';

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
export function DeckViewer({tiles,onClose,onRemove,onChoose}:{tiles:Tile[];onClose:()=>void;onRemove?: (id:string)=>void;onChoose?: (id:string)=>void}) {
  const modal=useRef<HTMLElement>(null);
  const close=useRef(onClose);close.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const element=modal.current;
    const focusables=()=>[...(element?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    focusables()[0]?.focus();
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close.current();return;}
      if(event.key!=='Tab')return;
      const items=focusables();if(!items.length){event.preventDefault();element?.focus();return;}
      const index=items.indexOf(document.activeElement as HTMLElement);
      if(index<0 || (event.shiftKey&&index===0) || (!event.shiftKey&&index===items.length-1)){
        event.preventDefault();items[event.shiftKey?items.length-1:0].focus();
      }
    };
    const onFocus=(event:FocusEvent)=>{if(element && !element.contains(event.target as Node))focusables()[0]?.focus();};
    document.addEventListener('keydown',onKeyDown,true);document.addEventListener('focusin',onFocus);
    return ()=>{document.removeEventListener('keydown',onKeyDown,true);document.removeEventListener('focusin',onFocus);if(previous?.isConnected)previous.focus();};
  },[]);
  return <div className="modal-backdrop"><section ref={modal} tabIndex={-1} className="deck-modal" role="dialog" aria-modal="true" aria-labelledby="deck-title"><div className="modal-header"><h2 id="deck-title">Deck · {tiles.length} tiles</h2><button onClick={onClose}>Close</button></div>{onRemove && <p>Choose a tile to remove. At least {CONFIG.minDeckSize} must remain.</p>}<div className="deck-list">{tiles.map(t=><div key={t.id}><TileView left={t.a} right={t.b} engraving={t.engraving} curseId={t.curseId}/>{onRemove && <button disabled={tiles.length<=CONFIG.minDeckSize} onClick={()=>onRemove(t.id)}>Remove {t.id}</button>}{onChoose && <button disabled={!!t.engraving} onClick={()=>onChoose(t.id)}>Choose {t.id}</button>}</div>)}</div></section></div>;
}
