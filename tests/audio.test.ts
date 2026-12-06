import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioManager, AUDIO_CONFIG, createSeamlessLoop } from '../src/game/AudioManager';

function buffer(length = 1000, sampleRate = 1000, channels = 2) {
  const samples = Array.from({ length: channels }, () => new Float32Array(length));
  return { length, sampleRate, numberOfChannels: channels, duration: length / sampleRate,
    getChannelData: (channel: number) => samples[channel] } as AudioBuffer;
}
class Gain {
  disconnected = false;
  gain = { value: 1, cancelScheduledValues() {}, setValueAtTime(value: number) { this.value = value; }, linearRampToValueAtTime(value: number) { this.value = value; } };
  connect(_target: unknown) {}
  disconnect() { this.disconnected = true; }
}
class Source {
  playbackRate = { value: 1, setTargetAtTime(value: number) { this.value = value; } };
  buffer?: AudioBuffer; loop = false; started = 0; stopped = 0; disconnected = false;
  onended: (() => void) | null = null;
  connect(_target: unknown) {}
  start() { this.started++; }
  stop() { this.stopped++; }
  disconnect() { this.disconnected = true; }
  finish() { this.onended?.(); }
}
class Context {
  state = 'suspended'; currentTime = 0; destination = {}; resumes = 0; closed = 0;
  gains: Gain[] = []; sources: Source[] = [];
  createGain() { const node = new Gain(); this.gains.push(node); return node; }
  createBufferSource() { const node = new Source(); this.sources.push(node); return node; }
  createBuffer(channels: number, length: number, rate: number) { return buffer(length, rate, channels); }
  async decodeAudioData(_bytes: ArrayBuffer) { return buffer(); }
  async resume() { this.resumes++; this.state = 'running'; }
  async close() { this.closed++; this.state = 'closed'; }
}
function setup(fetcher?: typeof fetch, extras: { engineStart?: string; engineRun?: string; door?: string; crowbar?: string; playerDamage?: string } = {}) {
  const context = new Context(); let creations = 0, requests = 0;
  const previousFetch = globalThis.fetch;
  globalThis.fetch = fetcher ?? (async () => { requests++; return new Response(new Uint8Array([1, 2, 3])); });
  const manager = new AudioManager({ music: '/original-murino.wav', consume: '/original-phrase.wav', ...extras }, () => {
    creations++; return context as unknown as AudioContext;
  });
  return { manager, context, get creations() { return creations; }, get requests() { return requests; },
    dispose() { manager.dispose(); globalThis.fetch = previousFetch; } };
}

test('seamless loop overlaps edges without silent padding or a discontinuity at the wrap', () => {
  const input = buffer();
  for (let c = 0; c < 2; c++) for (let i = 0; i < input.length; i++) input.getChannelData(c)[i] = i / 1000 - 0.5;
  const factory = { createBuffer: (channels: number, length: number, rate: number) => buffer(length, rate, channels) };
  const output = createSeamlessLoop(factory, input, 0.1);
  assert.equal(output.length, 900);
  assert.equal(output.numberOfChannels, 2);
  assert.equal(output.getChannelData(0)[0], input.getChannelData(0)[100]);
  const end = output.getChannelData(0)[899];
  assert.equal(end, input.getChannelData(0)[99]);
  assert.ok(Math.abs(end - output.getChannelData(0)[0]) < 0.002);
  assert.ok(output.getChannelData(0).every(Number.isFinite));
  assert.equal(createSeamlessLoop(factory, input, 0), input);
});

test('audio is gesture-lazy and repeated/concurrent unlock never duplicates the music loop', async () => {
  const s = setup();
  try {
    assert.equal(s.creations, 0); s.manager.setActive(true); assert.equal(s.creations, 0);
    await Promise.all([s.manager.unlock(), s.manager.unlock()]);
    await s.manager.unlock();
    assert.equal(s.creations, 1); assert.equal(s.requests, 2);
    assert.equal(s.manager.status, 'ready');
    assert.equal(s.context.sources.length, 1);
    assert.equal(s.context.sources[0].loop, true); assert.equal(s.context.sources[0].started, 1);
    s.manager.setActive(false); s.manager.setActive(true);
    assert.equal(s.context.sources.length, 1); assert.equal(s.context.sources[0].stopped, 0);
  } finally { s.dispose(); }
});

test('one-shot voice cannot overlap; music ducks then returns without restarting', async () => {
  const s = setup();
  try {
    s.manager.setActive(true); await s.manager.unlock();
    assert.equal(s.manager.playConsume(), true); assert.equal(s.manager.voiceBusy, true);
    assert.equal(s.manager.playConsume(), false);
    assert.equal(s.context.sources.length, 2);
    assert.equal(s.context.sources[1].loop, false);
    assert.equal(s.context.gains[1].gain.value, AUDIO_CONFIG.musicVolume * AUDIO_CONFIG.voiceDuck);
    assert.equal(s.context.gains[3].gain.value, AUDIO_CONFIG.consumeGain);
    s.context.sources[1].finish();
    assert.equal(s.manager.voiceBusy, false);
    assert.equal(s.context.gains[1].gain.value, AUDIO_CONFIG.musicVolume);
    assert.equal(s.context.sources[0].started, 1);
    assert.equal(s.manager.playConsume(), true);
  } finally { s.dispose(); }
});

test('music/effects volumes and mute are independent, bounded, and snapshot-safe', async () => {
  const s = setup();
  try {
    s.manager.setSettings({ musicVolume: 0.3, effectsVolume: 0.8 });
    s.manager.setActive(true); await s.manager.unlock();
    assert.equal(s.context.gains[1].gain.value, 0.3); assert.equal(s.context.gains[2].gain.value, 0.8);
    s.manager.setSettings({ muted: true }); assert.equal(s.context.gains[0].gain.value, 0);
    s.manager.setSettings({ muted: false, musicVolume: 2, effectsVolume: -1 });
    assert.equal(s.context.gains[0].gain.value, 1); assert.equal(s.manager.values.musicVolume, 1); assert.equal(s.manager.values.effectsVolume, 0);
    s.manager.values.musicVolume = 999; assert.equal(s.manager.values.musicVolume, 1);
    s.manager.setSettings({ musicVolume: NaN }); assert.equal(s.manager.values.musicVolume, 1);
  } finally { s.dispose(); }
});

test('missing phrase keeps original music available without a substitute', async () => {
  const s = setup(async url => new Response(new Uint8Array([1]), { status: String(url).includes('phrase') ? 404 : 200 }));
  try {
    s.manager.setActive(true); await s.manager.unlock();
    assert.equal(s.manager.status, 'partial'); assert.equal(s.context.sources.length, 1);
    assert.equal(s.manager.playConsume(), false); assert.equal(s.manager.voiceBusy, false);
  } finally { s.dispose(); }
});

test('cleanup stops/disconnects all sources and closes the context once', async () => {
  const s = setup();
  try {
    s.manager.setActive(true); await s.manager.unlock(); s.manager.playConsume();
    s.manager.dispose(); s.manager.dispose(); await s.manager.unlock();
    assert.equal(s.context.closed, 1);
    assert.ok(s.context.sources.every(source => source.stopped === 1 && source.disconnected));
    assert.ok(s.context.gains.every(gain => gain.disconnected));
    assert.equal(s.manager.playConsume(), false); assert.equal(s.manager.voiceBusy, false);
  } finally { s.dispose(); }
});

test('asynchronous loads cannot resurrect audio after disposal/remount', async () => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const s = setup(async () => { await pending; return new Response(new Uint8Array([1])); });
  try {
    s.manager.setActive(true); const unlocked = s.manager.unlock(); s.manager.dispose();
    finish(); await unlocked;
    assert.equal(s.context.sources.length, 0); assert.equal(s.context.closed, 1);
  } finally { s.dispose(); }
});

test('a successful consumption during decoding queues just one voice, never duplicate copies', async () => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const s = setup(async () => { await pending; return new Response(new Uint8Array([1])); });
  try {
    s.manager.setActive(true); const unlocked = s.manager.unlock();
    assert.equal(s.manager.playConsume(), true); assert.equal(s.manager.voiceBusy, true);
    assert.equal(s.manager.playConsume(), false); assert.equal(s.context.sources.length, 0);
    finish(); await unlocked;
    assert.equal(s.context.sources.length, 2); assert.equal(s.manager.voiceBusy, true);
    s.context.sources[1].finish(); assert.equal(s.manager.voiceBusy, false);
  } finally { s.dispose(); }
});

test('autoplay denial is reported and a later user-gesture retry recovers without reloading audio', async () => {
  const s = setup();
  try {
    let allowed = false;
    s.context.resume = async () => {
      if (!allowed) throw new Error('NotAllowedError');
      s.context.state = 'running';
    };
    s.manager.setActive(true); await s.manager.unlock();
    // Let decoding settle too: it must not overwrite the blocked playback state.
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(s.manager.status, 'blocked'); assert.equal(s.manager.playConsume(), false);
    allowed = true; await s.manager.unlock();
    assert.equal(s.manager.status, 'ready'); assert.equal(s.context.sources.length, 1);
    assert.equal(s.requests, 2);
  } finally { s.dispose(); }
});

const vehicleAssets = { engineStart: '/start.wav', engineRun: '/motor.wav', door: '/door.wav' };

test('original start and motor assets have distinct states: one start, one loop, and stop on ignition off', async () => {
  const s = setup(undefined, vehicleAssets);
  try {
    s.manager.setActive(true); await s.manager.unlock(); assert.equal(s.requests, 5);
    s.manager.setEngineState('starting'); s.manager.setEngineState('starting');
    assert.equal(s.context.sources.length, 2); assert.equal(s.context.sources[1].loop, false);
    s.manager.setEngineState('running');
    for (let i = 0; i < 20; i++) s.manager.setEngineState('running', i / 20);
    assert.equal(s.context.sources.length, 3); assert.equal(s.context.sources[2].loop, true);
    assert.ok(s.context.sources[2].playbackRate.value > 1);
    s.manager.setEngineState('off'); assert.equal(s.context.sources[2].stopped, 1);
    assert.equal(s.context.gains[4].gain.value, 0);
    assert.equal(s.context.sources[0].stopped, 0, 'music is unaffected by ignition');
  } finally { s.dispose(); }
});

test('door one-shots refuse overlapping copies and do not duck or restart the music', async () => {
  const s = setup(undefined, vehicleAssets);
  try {
    s.manager.setActive(true); await s.manager.unlock();
    assert.equal(s.manager.playDoor(), true); assert.equal(s.manager.playDoor(), false); assert.equal(s.manager.doorBusy, true);
    assert.equal(s.context.sources.length, 2); assert.equal(s.context.gains[1].gain.value, AUDIO_CONFIG.musicVolume);
    s.context.sources[1].finish(); assert.equal(s.manager.doorBusy, false); assert.equal(s.manager.playDoor(), true);
    assert.equal(s.context.sources[0].started, 1);
  } finally { s.dispose(); }
});

test('engine volume is separate from SFX/music and voice playback retains smooth ducking', async () => {
  const s = setup(undefined, vehicleAssets);
  try {
    s.manager.setActive(true); await s.manager.unlock();
    s.manager.setSettings({ engineVolume: 0.6, effectsVolume: 0.2, musicVolume: 0.3 });
    s.manager.setEngineState('running', 1);
    assert.equal(s.context.gains[4].gain.value, 0.6); assert.equal(s.context.gains[2].gain.value, 0.2);
    s.manager.playConsume();
    assert.equal(s.context.gains[4].gain.value, 0.3); assert.equal(s.context.gains[1].gain.value, 0.3 * AUDIO_CONFIG.voiceDuck);
    s.manager.setSettings({ muted: true }); assert.equal(s.context.gains[0].gain.value, 0);
    s.manager.setActive(false); assert.equal(s.context.gains[4].gain.value, 0);
  } finally { s.dispose(); }
});

test('campaign can suppress OST until chapter arrival without disabling door/voice effects or duplicating the loop', async () => {
  const s = setup(undefined, { door: '/door.wav' });
  try {
    s.manager.setMusicEnabled(false); s.manager.setActive(true); await s.manager.unlock();
    assert.equal(s.context.sources.length, 0); assert.equal(s.manager.playDoor(), true);
    assert.equal(s.context.sources.length, 1); s.context.sources[0].finish();
    s.manager.setMusicEnabled(true); assert.equal(s.context.sources.length, 2); assert.equal(s.context.sources[1].loop, true);
    s.manager.setMusicEnabled(false); assert.equal(s.context.gains[1].gain.value, 0);
    s.manager.setMusicEnabled(true); assert.equal(s.context.sources.length, 2);
    assert.equal(s.manager.playConsume(), true); assert.equal(s.context.gains[1].gain.value, AUDIO_CONFIG.musicVolume * AUDIO_CONFIG.voiceDuck);
  } finally { s.dispose(); }
});

test('combat one-shots use effects bus, refuse overlap and do not restart music', async()=>{
 const s=setup(undefined,{crowbar:'/crowbar.wav',playerDamage:'/damage.wav'});
 try{
  s.manager.setActive(true);await s.manager.unlock();const music=s.context.sources.filter(x=>x.loop).length;
  assert.equal(s.manager.playCombat('crowbar'),true);assert.equal(s.manager.playCombat('crowbar'),false);
  assert.equal(s.manager.playCombat('playerDamage'),true);assert.equal(s.manager.playCombat('playerDamage'),false);
  assert.equal(s.context.sources.filter(x=>x.loop).length,music);s.context.sources.at(-1)!.finish();assert.equal(s.manager.playCombat('playerDamage'),true);
  s.manager.setActive(false);assert.equal(s.manager.playCombat('playerDamage'),false);
 }finally{s.dispose();}
});
