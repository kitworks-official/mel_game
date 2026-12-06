/** Timed subtitles share one cinematic lock; no TTS and no synthetic voices. */
export class DialogueSequence {
  speaker = '';
  segments: string[] = [];
  elapsed = 0;
  duration = 0;
  private media?:HTMLMediaElement;private starting=false;mediaError='';
  get recorded(){return !!this.media;}
  startRecorded(speaker:string,segments:string[],media:HTMLMediaElement,complete:()=>void,offset=0){
    if(!this.start(speaker,segments,Number.isFinite(media.duration)?media.duration:20,()=>{media.pause();this.media=undefined;complete();}))return false;
    this.media=media;const resumeAt=Math.max(0,Math.min(offset,Number.isFinite(media.duration)?Math.max(0,media.duration-.05):30));media.currentTime=resumeAt;this.elapsed=resumeAt;this.resume();return true;
  }
  resume(){const media=this.media;if(!media||media.ended||!this.active||this.starting||!media.paused)return;this.starting=true;void media.play().then(()=>{this.mediaError='';}).catch((e:unknown)=>{if(!(e instanceof DOMException&&e.name==='AbortError'))this.mediaError='Запись не воспроизведена · Esc → Продолжить';}).finally(()=>this.starting=false);}
  pause(){this.media?.pause();}
  private complete?: () => void;
  get active() { return !!this.complete; }
  get text() { return this.active ? this.segments[Math.min(this.segments.length-1,Math.floor(this.elapsed / (this.duration/this.segments.length)))] : ''; }
  start(speaker:string,segments:string[],duration:number,complete:()=>void) {
    if(this.active)return false;
    this.mediaError='';this.media=undefined;this.speaker=speaker;this.segments=segments;this.duration=duration;this.elapsed=0;this.complete=complete;return true;
  }
  update(dt:number){if(!this.active)return;if(this.media){if(Number.isFinite(this.media.duration)&&this.media.duration>0)this.duration=this.media.duration;this.elapsed=this.media.currentTime;if(!this.media.ended)return;}else this.elapsed+=dt;if(this.elapsed>=this.duration-.02){const done=this.complete;this.complete=undefined;done?.();}}
  cancel(){this.media?.pause();this.media=undefined;this.complete=undefined;this.segments=[];}
}
