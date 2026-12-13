/** Procedural Web Audio: no network, decoded samples, or engine dependency. */
export interface AudioSettings { musicVolume:number; sfxVolume:number; muted:boolean; }
export class AudioManager {
  private context:AudioContext|null=null;
  private music:GainNode|null=null; private sfx:GainNode|null=null;
  private timer:ReturnType<typeof setInterval>|null=null;
  private settings:AudioSettings={musicVolume:.25,sfxVolume:.6,muted:false};
  private floor=1; private beat=0;
  private onVisibility=()=>this.applyVolumes();
  async unlock(){
    try {
      const AudioCtor=globalThis.AudioContext;
      if(!AudioCtor)return;
      if(!this.context){this.context=new AudioCtor();this.music=this.context.createGain();this.sfx=this.context.createGain();this.music.connect(this.context.destination);this.sfx.connect(this.context.destination);document.addEventListener('visibilitychange',this.onVisibility);this.applyVolumes();}
      await this.context.resume();
      if(!this.timer){this.musicNote();this.timer=setInterval(()=>this.musicNote(),650);}
    } catch { /* unsupported or blocked audio remains silent */ }
  }
  configure(settings:AudioSettings){this.settings=settings;this.applyVolumes();}
  setFloor(floor:number){this.floor=Math.max(1,Math.min(3,floor));}
  private applyVolumes(){if(!this.context||!this.music||!this.sfx)return;const mute=this.settings.muted?0:1;this.music.gain.setTargetAtTime(this.settings.musicVolume*mute*(document.hidden?.2:1),this.context.currentTime,.05);this.sfx.gain.setTargetAtTime(this.settings.sfxVolume*mute,this.context.currentTime,.05);}
  private tone(freq:number,duration:number,target:GainNode,type:OscillatorType='sine'){
    if(!this.context)return;const now=this.context.currentTime;const osc=this.context.createOscillator();const env=this.context.createGain();osc.type=type;osc.frequency.value=freq;env.gain.setValueAtTime(.0001,now);env.gain.exponentialRampToValueAtTime(.12,now+.015);env.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(env);env.connect(target);osc.onended=()=>{osc.disconnect();env.disconnect();};osc.start(now);osc.stop(now+duration+.02);
  }
  private musicNote(){if(!this.context||!this.music||this.context.state!=='running')return;const notes=[110,130.81,164.81,146.83,130.81,98];this.tone(notes[this.beat++%notes.length]*(1+(this.floor-1)*.08),.55,this.music,'sine');}
  play(cue:string){if(!this.sfx||!this.context||this.context.state!=='running')return;const tones:Record<string,number>={tile:310,'tile-fire':240,'tile-frost':480,'tile-arcane':620,'tile-void':150,'tile-neutral':310,invalid:120,damage:150,block:430,burn:180,death:85,reward:660,boss:100,relic:720,victory:880,defeat:95,combat:220,'reaction-fire':230,'reaction-frost':560,'reaction-arcane':740,'reaction-void':135};this.tone(tones[cue]??300,cue==='victory'?.5:.17,this.sfx,cue==='damage'||cue==='invalid'?'triangle':'sine');}
  dispose(){if(this.timer)clearInterval(this.timer);this.timer=null;globalThis.document?.removeEventListener('visibilitychange',this.onVisibility);void this.context?.close().catch(()=>{});this.context=null;}
}
