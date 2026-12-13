import type { GameEvent } from '../engine/events';
import { animationFor } from './registry';
import type { AnimationDescriptor } from './registry';
export type AnimationSpeed = '1x'|'2x'|'instant';
/** Presentation-only FIFO. It never receives or mutates a game state. */
export class PresentationQueue {
  private pending: AnimationDescriptor[] = [];
  private current: AnimationDescriptor | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<(value:AnimationDescriptor|null)=>void>();
  private speed:AnimationSpeed='1x';
  private reducedMotion=false;
  configure(speed:AnimationSpeed,reducedMotion:boolean) { this.speed=speed;this.reducedMotion=reducedMotion;if(speed==='instant'||reducedMotion)this.skip(); }
  subscribe(listener:(value:AnimationDescriptor|null)=>void) { this.listeners.add(listener);return ()=>{this.listeners.delete(listener);}; }
  enqueue(events:readonly GameEvent[]) {
    if(this.speed==='instant'||this.reducedMotion) return;
    this.pending.push(...events.map(animationFor));this.advance();
  }
  skip() { if(this.timer)clearTimeout(this.timer);this.timer=null;this.pending=[];this.current=null;this.emit(); }
  dispose(){this.skip();this.listeners.clear();}
  private emit(){for(const listener of this.listeners)listener(this.current);}
  private advance(){if(this.current||!this.pending.length)return;this.current=this.pending.shift()!;this.emit();this.timer=setTimeout(()=>{this.current=null;this.timer=null;this.emit();this.advance();},this.current.duration/(this.speed==='2x'?2:1));}
}
