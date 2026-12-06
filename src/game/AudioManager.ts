export const AUDIO_CONFIG = { musicVolume: 0.22, effectsVolume: 0.95, loopCrossfadeSeconds: 0.3, voiceDuck: 0.55, consumeGain: 6, engineVolume: 0.42 };
export type AudioStatus = 'idle' | 'loading' | 'ready' | 'partial' | 'unavailable' | 'blocked';
export interface AudioSettings { musicVolume: number; effectsVolume: number; engineVolume: number; muted: boolean }
export interface AudioAssets { music: string | null; consume: string | null; engineStart?: string; engineRun?: string; door?: string; crowbar?: string; playerDamage?: string }

/** Overlap the recording's last/first 300 ms in memory; no file edits or silent timer gaps.
 * The new loop begins just after the overlap and ends at the same waveform position.
 */
export function createSeamlessLoop(context: Pick<BaseAudioContext, 'createBuffer'>, input: AudioBuffer, seconds = AUDIO_CONFIG.loopCrossfadeSeconds): AudioBuffer {
  const overlap = Math.min(Math.floor(input.sampleRate * seconds), Math.floor(input.length / 4));
  if (overlap < 2) return input;
  const output = context.createBuffer(input.numberOfChannels, input.length - overlap, input.sampleRate);
  for (let channel = 0; channel < input.numberOfChannels; channel++) {
    const source = input.getChannelData(channel), target = output.getChannelData(channel);
    target.set(source.subarray(overlap, input.length - overlap));
    for (let i = 0; i < overlap; i++) {
      const blend = i / (overlap - 1);
      target[target.length - overlap + i] = source[input.length - overlap + i] * (1 - blend) + source[i] * blend;
    }
  }
  return output;
}

/** One owned context, one looping music source, and at most one consume voice.
 * Created lazily inside a user gesture. No HTMLMediaElement play promises or duplicate loops.
 */
export class AudioManager {
  private context?: AudioContext;
  private master?: GainNode;
  private musicGain?: GainNode;
  private effectsGain?: GainNode;
  private voiceGain?: GainNode;
  private engineGain?: GainNode;
  private extraBuffers = new Map<string, AudioBuffer>();
  private engineSource?: AudioBufferSourceNode;
  private engineStartSource?: AudioBufferSourceNode;
  private doorSource?: AudioBufferSourceNode;
  private engineState: 'off' | 'starting' | 'running' = 'off';
  private engineLoad = 0;
  private musicBuffer?: AudioBuffer;
  private consumeBuffer?: AudioBuffer;
  private musicSource?: AudioBufferSourceNode;
  private voiceSource?: AudioBufferSourceNode;
  private voicePending = false;
  private preparation?: Promise<void>;
  private active = false;
  private musicEnabled = true;
  private mediaSources: MediaElementAudioSourceNode[] = [];
  private autoplayBlocked = false;
  private disposed = false;
  private settings: AudioSettings = { musicVolume: AUDIO_CONFIG.musicVolume, effectsVolume: AUDIO_CONFIG.effectsVolume, engineVolume: AUDIO_CONFIG.engineVolume, muted: false };
  status: AudioStatus = 'idle';

  constructor(private assets: AudioAssets, private createContext = () => new AudioContext()) {}

  get values(): AudioSettings { return { ...this.settings }; }
  get doorBusy() { return !!this.doorSource; }
  private narrativeBusy = false;
  private companionSpeaking=false;
  private mediaGains=new Map<HTMLMediaElement,GainNode>();
  setCompanionSpeaking(value:boolean){if(value!==this.companionSpeaking){this.companionSpeaking=value;this.applyVolumes();}}
  get otherVoiceBusy(){return !!this.voiceSource||this.voicePending||this.narrativeBusy;}
  setMediaGain(element:HTMLMediaElement,value:number){const gain=this.mediaGains.get(element);if(gain)gain.gain.value=Math.max(0,Math.min(1,value));}
  setNarrating(active: boolean) { this.narrativeBusy = active; this.applyVolumes(); }
  get voiceBusy() { return this.otherVoiceBusy||this.companionSpeaking; }

  async unlock() {
    if (this.disposed) return;
    try {
      if (!this.context) {
        const context = this.createContext(); this.context = context;
        this.master = context.createGain(); this.master.connect(context.destination);
        this.musicGain = context.createGain(); this.musicGain.gain.value = 0; this.musicGain.connect(this.master);
        this.effectsGain = context.createGain(); this.effectsGain.gain.value = this.settings.effectsVolume; this.effectsGain.connect(this.master);
        // The supplied voice peaks at only ~0.075. A fixed gain makes it audible;
        // no trimming, filtering, resynthesis, or alteration of the original recording.
        this.voiceGain = context.createGain(); this.voiceGain.gain.value = AUDIO_CONFIG.consumeGain; this.voiceGain.connect(this.effectsGain);
        this.engineGain = context.createGain(); this.engineGain.gain.value = 0; this.engineGain.connect(this.master);
        this.master.gain.value = this.settings.muted ? 0 : 1;
      }
      // resume() is invoked immediately, before fetching or awaiting anything, to retain activation.
      const resumed = this.context.state === 'suspended' ? this.context.resume() : Promise.resolve();
      this.preparation ??= this.prepare(this.context);
      await resumed;
      this.autoplayBlocked = false;
      await this.preparation;
      if (!this.disposed) {
        this.status = this.loadedStatus();
        this.syncEngine();
        this.ensureMusic(); this.flushPendingVoice(); this.applyVolumes();
      }
    } catch {
      if (!this.disposed) { this.autoplayBlocked = true; this.status = this.context ? 'blocked' : 'unavailable'; }
    }
  }

  private async prepare(context: AudioContext) {
    this.status = 'loading';
    const load = async (url: string | null) => {
      if (!url) throw new Error('Audio asset not supplied');
      const response = await fetch(url, { signal: this.abort.signal });
      if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
      return context.decodeAudioData(await response.arrayBuffer());
    };
    const tasks = [
      load(this.assets.music).then(buffer => { if (!this.disposed) this.musicBuffer = createSeamlessLoop(context, buffer); }),
      load(this.assets.consume).then(buffer => { if (!this.disposed) this.consumeBuffer = buffer; }),
    ];
    for (const name of ['engineStart', 'engineRun', 'door', 'crowbar', 'playerDamage'] as const) {
      const url = this.assets[name];
      if (url) tasks.push(load(url).then(buffer => {
        if (!this.disposed) this.extraBuffers.set(name, name === 'engineRun' ? createSeamlessLoop(context, buffer, 0.12) : buffer);
      }));
    }
    await Promise.allSettled(tasks);
    if (this.disposed) return;
    if (!this.autoplayBlocked) this.status = this.loadedStatus();
  }

  private loadedStatus(): AudioStatus {
    const count = Number(!!this.musicBuffer) + Number(!!this.consumeBuffer) + this.extraBuffers.size;
    const expected = 2 + ['engineStart', 'engineRun', 'door', 'crowbar', 'playerDamage'].filter(name => this.assets[name as keyof AudioAssets]).length;
    return count === expected ? 'ready' : count > 0 ? 'partial' : 'unavailable';
  }

  private abort = new AbortController();

  setActive(active: boolean) {
    if (this.disposed || this.active === active) return;
    this.active = active;
    this.ensureMusic(); this.flushPendingVoice(); this.applyVolumes();
  }

  setSettings(settings: Partial<AudioSettings>) {
    for (const key of ['musicVolume', 'effectsVolume', 'engineVolume'] as const) {
      const value = settings[key];
      if (value !== undefined && Number.isFinite(value)) this.settings[key] = Math.max(0, Math.min(1, value));
    }
    if (settings.muted !== undefined) this.settings.muted = settings.muted;
    this.applyVolumes();
  }

  setMusicEnabled(enabled: boolean) { this.musicEnabled = enabled; this.ensureMusic(); this.applyVolumes(); }
  connectMedia(element: HTMLMediaElement, volume = 1) {
    if (!this.context || !this.effectsGain) throw new Error('Unlock audio before attaching video');
    const source = this.context.createMediaElementSource(element), gain = this.context.createGain();
    gain.gain.value = volume; this.mediaGains.set(element,gain);source.connect(gain); gain.connect(this.effectsGain); this.mediaSources.push(source);
    return () => { this.mediaGains.delete(element);source.disconnect(); gain.disconnect(); this.mediaSources = this.mediaSources.filter(s => s !== source); };
  }

  private ensureMusic() {
    if (this.disposed || !this.active || !this.musicEnabled || !this.context || !this.musicBuffer || this.musicSource) return;
    const source = this.context.createBufferSource();
    source.buffer = this.musicBuffer; source.loop = true; source.connect(this.musicGain!);
    source.start(); this.musicSource = source;
  }

  /** Call only after Inventory.consume succeeds. Busy voices are never stacked or restarted. */
  playConsume(): boolean {
    if (this.disposed || !this.active || this.autoplayBlocked || this.voiceBusy) return false;
    if (!this.context || !this.consumeBuffer) {
      // Preserve one successful consumption event if decoding has not finished yet.
      if (this.status === 'loading') { this.voicePending = true; return true; }
      return false;
    }
    const source = this.context.createBufferSource();
    source.buffer = this.consumeBuffer; source.connect(this.voiceGain!);
    this.voiceSource = source;
    source.onended = () => {
      source.disconnect();
      if (this.voiceSource === source) this.voiceSource = undefined;
      this.applyVolumes();
    };
    source.start(); this.applyVolumes();
    return true;
  }

  private combatSources=new Map<string,AudioBufferSourceNode>();
  private resting=false;
  setResting(resting:boolean){if(this.resting===resting)return;this.resting=resting;this.applyVolumes();}
  /** Original one-shots, independent from music/voice; one live source per category. */
  /** Short non-vocal diegetic effects on the existing effects bus (no second audio context). */
  playLabEffect(type:string,distance=0){
    if(this.disposed||!this.active||!this.context||!this.effectsGain||this.autoplayBlocked||distance>28)return;
    const ctx=this.context,osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
    const spec:Record<string,[number,number,number,OscillatorType]>={hum:[43,42,1.5,'sine'],vent:[185,38,.7,'sawtooth'],warn:[680,310,.45,'triangle'],roar:[82,24,1,'sawtooth'],plasma:[440,90,.17,'sawtooth'],charged:[130,35,.55,'sawtooth'],hit:[230,45,.15,'triangle'],bite:[270,55,.15,'sawtooth'],jump:[90,220,.25,'triangle'],spit:[480,120,.3,'sawtooth'],valve:[210,55,.5,'triangle'],charge:[300,600,.3,'sine'],engine:[38,90,1.2,'sawtooth'],laser:[880,70,.32,'sawtooth'],impact:[130,20,.8,'sawtooth'],alarm:[510,490,.4,'square']};
    const [from,to,duration,kind]=spec[type]??spec.hit;osc.type=kind;osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration);
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime((type==='hum'?.016:.045)*Math.max(0,1-distance/30)*(this.voiceBusy?.35:1),t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain).connect(this.effectsGain);osc.start(t);osc.stop(t+duration+.02);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }

  playCombat(name:'crowbar'|'playerDamage'){
    const buffer=this.extraBuffers.get(name);
    if(this.disposed||!this.active||!this.context||!buffer||this.autoplayBlocked||this.combatSources.has(name))return false;
    const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=buffer;
    gain.gain.value=name==='crowbar'?.6:.55;source.connect(gain);gain.connect(this.effectsGain!);this.combatSources.set(name,source);
    source.onended=()=>{source.disconnect();gain.disconnect();if(this.combatSources.get(name)===source)this.combatSources.delete(name);};source.start();return true;
  }

  playDoor(): boolean {
    const buffer = this.extraBuffers.get('door');
    if (this.disposed || !this.active || !this.context || !buffer || this.doorSource || this.autoplayBlocked) return false;
    const source = this.context.createBufferSource(); source.buffer = buffer; source.connect(this.effectsGain!);
    this.doorSource = source;
    source.onended = () => { source.disconnect(); if (this.doorSource === source) this.doorSource = undefined; };
    source.start(); return true;
  }

  /** Engine state is owned by BusPhysics. Repeated acceleration/mix updates never restart it. */
  setEngineState(state: 'off' | 'starting' | 'running', load = 0) {
    this.engineLoad = Math.max(0, Math.min(1, load));
    if (state !== this.engineState) {
      this.engineState = state;
      this.syncEngine();
    }
    this.mixEngine();
  }

  private syncEngine() {
    if (this.disposed || !this.context) return;
    if (this.engineState === 'off') {
      // Fade before stopping, rather than snapping the live waveform to zero.
      this.ramp(this.engineGain, 0, 0.12);
      for (const source of [this.engineSource, this.engineStartSource]) if (source) {
        source.onended = () => source.disconnect(); source.stop(this.context.currentTime + 0.14);
      }
      this.engineSource = this.engineStartSource = undefined;
      return;
    }
    if (this.engineState === 'starting' && !this.engineStartSource) {
      const buffer = this.extraBuffers.get('engineStart');
      if (!buffer) return;
      const source = this.context.createBufferSource(); source.buffer = buffer; source.connect(this.engineGain!);
      source.onended = () => source.disconnect(); source.start(); this.engineStartSource = source;
    }
    if (this.engineState === 'running' && !this.engineSource) {
      const buffer = this.extraBuffers.get('engineRun');
      if (!buffer) return;
      const source = this.context.createBufferSource(); source.buffer = buffer; source.loop = true; source.connect(this.engineGain!);
      source.start(); this.engineSource = source;
    }
    this.mixEngine();
  }

  private mixEngine() {
    const factor = this.engineState === 'off' || !this.active ? 0 : this.engineState === 'starting' ? 0.8 : 0.55 + this.engineLoad * 0.45;
    this.ramp(this.engineGain, this.settings.engineVolume * factor * (this.voiceBusy ? 0.5 : 1), 0.12);
    if (this.engineSource && this.context) this.engineSource.playbackRate.setTargetAtTime(0.92 + this.engineLoad * 0.23, this.context.currentTime, 0.2);
  }

  private flushPendingVoice() {
    if (!this.voicePending) return;
    if (this.status !== 'loading' && !this.consumeBuffer) { this.voicePending = false; return; }
    if (this.consumeBuffer && this.active) { this.voicePending = false; this.playConsume(); }
  }

  private ramp(node: GainNode | undefined, value: number, duration: number) {
    if (!node || !this.context || this.disposed) return;
    const now = this.context.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(value, now + duration);
  }

  private applyVolumes() {
    this.ramp(this.master, this.settings.muted ? 0 : 1, 0.08);
    this.ramp(this.effectsGain, this.settings.effectsVolume, 0.06);
    this.mixEngine();
    const duck = this.voiceBusy ? AUDIO_CONFIG.voiceDuck : 1;
    this.ramp(this.musicGain, this.active && this.musicEnabled ? this.settings.musicVolume * duck * (this.resting ? .55 : 1) : 0, this.voiceBusy ? 0.08 : 0.7);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.abort.abort();
    for (const source of [this.musicSource, this.voiceSource, this.doorSource, this.engineSource, this.engineStartSource]) {
      if (!source) continue;
      source.onended = null; source.stop(); source.disconnect();
    }
    for(const source of this.combatSources.values()){source.stop();}this.combatSources.clear();
    this.musicSource = this.voiceSource = undefined; this.voicePending = false;
    this.musicBuffer = this.consumeBuffer = undefined; this.extraBuffers.clear();
    this.engineSource = this.engineStartSource = this.doorSource = undefined;
    this.mediaSources.forEach(source => source.disconnect()); this.mediaSources = [];
    this.musicGain?.disconnect(); this.engineGain?.disconnect(); this.voiceGain?.disconnect(); this.effectsGain?.disconnect(); this.master?.disconnect();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
  }
}
