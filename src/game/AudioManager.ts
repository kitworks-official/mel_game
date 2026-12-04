export const AUDIO_CONFIG = { musicVolume: 0.22, effectsVolume: 0.95, loopCrossfadeSeconds: 0.3, voiceDuck: 0.16, consumeGain: 6 };
export type AudioStatus = 'idle' | 'loading' | 'ready' | 'partial' | 'unavailable' | 'blocked';
export interface AudioSettings { musicVolume: number; effectsVolume: number; muted: boolean }
export interface AudioAssets { music: string | null; consume: string | null }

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
  private musicBuffer?: AudioBuffer;
  private consumeBuffer?: AudioBuffer;
  private musicSource?: AudioBufferSourceNode;
  private voiceSource?: AudioBufferSourceNode;
  private voicePending = false;
  private preparation?: Promise<void>;
  private active = false;
  private autoplayBlocked = false;
  private disposed = false;
  private settings: AudioSettings = { musicVolume: AUDIO_CONFIG.musicVolume, effectsVolume: AUDIO_CONFIG.effectsVolume, muted: false };
  status: AudioStatus = 'idle';

  constructor(private assets: AudioAssets, private createContext = () => new AudioContext()) {}

  get values(): AudioSettings { return { ...this.settings }; }
  get voiceBusy() { return !!this.voiceSource || this.voicePending; }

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
        this.master.gain.value = this.settings.muted ? 0 : 1;
      }
      // resume() is invoked immediately, before fetching or awaiting anything, to retain activation.
      const resumed = this.context.state === 'suspended' ? this.context.resume() : Promise.resolve();
      this.preparation ??= this.prepare(this.context);
      await resumed;
      this.autoplayBlocked = false;
      await this.preparation;
      if (!this.disposed) {
        const loaded = Number(!!this.musicBuffer) + Number(!!this.consumeBuffer);
        this.status = loaded === 2 ? 'ready' : loaded === 1 ? 'partial' : 'unavailable';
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
    const results = await Promise.allSettled([
      load(this.assets.music).then(buffer => { if (!this.disposed) this.musicBuffer = createSeamlessLoop(context, buffer); }),
      load(this.assets.consume).then(buffer => { if (!this.disposed) this.consumeBuffer = buffer; }),
    ]);
    if (this.disposed) return;
    const loaded = results.filter(result => result.status === 'fulfilled').length;
    if (!this.autoplayBlocked) this.status = loaded === 2 ? 'ready' : loaded === 1 ? 'partial' : 'unavailable';
  }

  private abort = new AbortController();

  setActive(active: boolean) {
    if (this.disposed || this.active === active) return;
    this.active = active;
    this.ensureMusic(); this.flushPendingVoice(); this.applyVolumes();
  }

  setSettings(settings: Partial<AudioSettings>) {
    for (const key of ['musicVolume', 'effectsVolume'] as const) {
      const value = settings[key];
      if (value !== undefined && Number.isFinite(value)) this.settings[key] = Math.max(0, Math.min(1, value));
    }
    if (settings.muted !== undefined) this.settings.muted = settings.muted;
    this.applyVolumes();
  }

  private ensureMusic() {
    if (this.disposed || !this.active || !this.context || !this.musicBuffer || this.musicSource) return;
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
    const duck = this.voiceBusy ? AUDIO_CONFIG.voiceDuck : 1;
    this.ramp(this.musicGain, this.active ? this.settings.musicVolume * duck : 0, this.voiceBusy ? 0.08 : 0.7);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.abort.abort();
    for (const source of [this.musicSource, this.voiceSource]) {
      if (!source) continue;
      source.onended = null; source.stop(); source.disconnect();
    }
    this.musicSource = this.voiceSource = undefined; this.voicePending = false;
    this.musicBuffer = this.consumeBuffer = undefined;
    this.musicGain?.disconnect(); this.voiceGain?.disconnect(); this.effectsGain?.disconnect(); this.master?.disconnect();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
  }
}
