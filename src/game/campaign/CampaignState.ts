import {freshLab,restoreLab,type LabSave} from '../lab/LabState';
import { freshStore, restoreStore, type StoreSave } from '../store/StoreState';
import { freshForest, restoreForest, type ForestSave } from '../forest/ForestState';
import { BUILDINGS, FLOOR_BASE, FLOOR_HEIGHT } from '../district/layout';

export const SAVE_KEY = 'murino.campaign.v1';
export const CAMPAIGN_TIMING = { fog: 28, laser: 31, crash: 32.3, blackout: 36, trainEnd: 38, awakeningEnd: 6.5, closing: 1.5, travel: 5, opening: 1.8 };
export function trainFootageAt(elapsed:number){return elapsed>=CAMPAIGN_TIMING.fog?'fear':'singing';}
export type CampaignPhase = 'train' | 'awakening' | 'apartment' | 'elevator' | 'chapter1' | 'forest' | 'store' | 'lab';
export type StarterId = 'flashlight' | 'battery' | 'meat' | 'vkusnost';
export const STARTER_IDS: readonly StarterId[] = ['flashlight', 'battery', 'meat', 'vkusnost'];
export const DESTINATIONS = BUILDINGS.flatMap(b => [0, 1, 2].map(floor => ({
  id: `${b.id}/${floor + 1}`, building: b.id, floor: floor + 1,
  x: b.x, y: FLOOR_BASE + floor * FLOOR_HEIGHT, z: b.z + 1.65,
})));
export interface PlayerSave {
  position: { x: number; y: number; z: number }; yaw: number; pitch: number;
  secondChance?:{regen:number;stamina:number};
  health: number; stamina: number; exhausted: boolean; regenDelay: number;
  inventory: { meat: number; vkusnost: number }; equipment: { owned: boolean; charge: number; spares: number; enabled: boolean };
  items: string[]; doors: string[];
  bus: { position: { x: number; y: number; z: number }; yaw: number; speed: number; occupied: boolean; engine: 'off' | 'starting' | 'running' };
  audio: { musicVolume: number; effectsVolume: number; engineVolume: number; muted: boolean };
}
export interface CampaignSave {
  lab?:LabSave; store?: StoreSave; forest?: ForestSave; version: 1; phase: CampaignPhase; elapsed: number;
  flags: Partial<Record<StarterId | 'started' | 'trainCompleted' | 'awakened' | 'equipmentCollected' | 'destinationSelected' | 'chapterEntered', boolean>>;
  destination: string | null; player: PlayerSave | null; savedAt: number;
}
export interface SaveStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
const phases = new Set<CampaignPhase>(['train', 'awakening', 'apartment', 'elevator', 'chapter1', 'forest', 'store', 'lab']);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function freshCampaign(): CampaignSave {
  return { version: 1, phase: 'train', elapsed: 0, flags: { started: true }, lab:freshLab(), forest: freshForest(), store: freshStore(), destination: null, player: null, savedAt: Date.now() };
}
function validPlayer(p: PlayerSave) {
  return p && p.position && (['x', 'y', 'z'] as const).every(k => finite(p.position[k])) && finite(p.yaw) && finite(p.pitch)
    && finite(p.health) && finite(p.stamina) && finite(p.regenDelay) && typeof p.exhausted === 'boolean'
    && p.inventory && ['meat', 'vkusnost'].every(k => finite(p.inventory[k as 'meat']))
    && p.equipment && finite(p.equipment.charge) && finite(p.equipment.spares) && typeof p.equipment.owned === 'boolean' && typeof p.equipment.enabled === 'boolean'
    && Array.isArray(p.items) && p.items.every(i => typeof i === 'string') && Array.isArray(p.doors) && p.doors.every(i => typeof i === 'string')
    && p.bus && p.bus.position && (['x', 'y', 'z'] as const).every(k => finite(p.bus.position[k])) && finite(p.bus.yaw) && finite(p.bus.speed)
    && ['off', 'starting', 'running'].includes(p.bus.engine) && typeof p.bus.occupied === 'boolean'
    && p.audio && ['musicVolume', 'effectsVolume', 'engineVolume'].every(k => finite(p.audio[k as 'musicVolume'])) && typeof p.audio.muted === 'boolean';
}
export function parseCampaign(text: string | null): CampaignSave | null {
  try {
    if (!text) return null;
    const s = JSON.parse(text) as CampaignSave;
    if (s.version !== 1 || !phases.has(s.phase) || !finite(s.elapsed) || s.elapsed < 0 || s.elapsed > 3600 || !s.flags || typeof s.flags !== 'object') return null;
    if (s.destination !== null && s.destination !== 'forest' && !DESTINATIONS.some(d => d.id === s.destination)) return null;
    if (['elevator', 'chapter1'].includes(s.phase) && !s.destination) return null;
    if (s.player !== null && !validPlayer(s.player)) return null;
    if (Object.values(s.flags).some(value => typeof value !== 'boolean')) return null;
    s.forest = restoreForest(s.forest);
    s.store = restoreStore(s.store);
    s.lab=restoreLab(s.lab);
    return s;
  } catch { return null; }
}

/** Pure chapter/checkpoint state. The renderer/controller adapter supplies snapshots. */
export class CampaignState {
  state: CampaignSave;
  saveError = '';
  constructor(private storage?: SaveStorage, initial?:CampaignSave) {
    let saved: string | null = null;
    try { saved = storage?.getItem(SAVE_KEY) ?? null; } catch { this.saveError = 'Saving is unavailable in this browser'; }
    if (!storage) this.saveError = 'Saving is unavailable in this browser';
    this.state = initial ?? parseCampaign(saved) ?? freshCampaign();
  }
  get cinematic() { return this.state.phase === 'train' || this.state.phase === 'awakening' || this.state.phase === 'elevator'; }
  get starterComplete() { return STARTER_IDS.every(id => this.state.flags[id]); }
  get destination() { return DESTINATIONS.find(d => d.id === this.state.destination); }
  get objective() {
    if (this.state.phase === 'apartment') return this.starterComplete ? 'Выйти из квартиры · найти лифт' : `Собрать снаряжение · ${STARTER_IDS.filter(id => this.state.flags[id]).length}/4`;
    return '';
  }
  reset() { this.state = freshCampaign(); this.persist(); }
  collect(id: StarterId) {
    if (this.state.phase !== 'apartment' || this.state.flags[id]) return false;
    this.state.flags[id] = true;
    if (this.starterComplete) this.state.flags.equipmentCollected = true;
    this.persist(); return true;
  }
  selectForestDestination() {
    if (!this.starterComplete || !this.state.forest?.intro || this.state.forest.companion !== 'waiting') return false;
    this.state.destination = 'forest'; this.state.flags.destinationSelected = true; this.setPhase('elevator'); return true;
  }
  selectDestination(random = Math.random) {
    if (!this.starterComplete || this.state.phase !== 'apartment') return false;
    const index = Math.max(0, Math.min(DESTINATIONS.length - 1, Math.floor(random() * DESTINATIONS.length) || 0));
    this.state.destination ??= DESTINATIONS[index].id;
    this.state.flags.destinationSelected = true; this.setPhase('elevator'); return true;
  }
  setPhase(phase: CampaignPhase) {
    this.state.phase = phase; this.state.elapsed = 0;
    if (phase === 'awakening') this.state.flags.trainCompleted = true;
    if (phase === 'apartment') this.state.flags.awakened = true;
    if (phase === 'chapter1') this.state.flags.chapterEntered = true;
    this.persist();
  }
  update(dt: number) {
    if (!finite(dt) || dt <= 0 || !this.cinematic) return;
    this.state.elapsed += Math.min(dt, 0.1);
    if (this.state.phase === 'train' && this.state.elapsed >= CAMPAIGN_TIMING.trainEnd) this.setPhase('awakening');
    else if (this.state.phase === 'awakening' && this.state.elapsed >= CAMPAIGN_TIMING.awakeningEnd) this.setPhase('apartment');
    else if (this.state.phase === 'elevator' && this.state.elapsed >= CAMPAIGN_TIMING.closing + CAMPAIGN_TIMING.travel + CAMPAIGN_TIMING.opening) this.setPhase(this.state.destination === 'forest' ? 'forest' : 'chapter1');
  }
  persist(player?: PlayerSave) {
    if (player) this.state.player = player;
    this.state.savedAt = Date.now();
    if (!this.storage) { this.saveError = 'Could not save campaign · browser storage unavailable'; return; }
    try { this.storage.setItem(SAVE_KEY, JSON.stringify(this.state)); this.saveError = ''; }
    catch { this.saveError = 'Could not save campaign · browser storage unavailable'; }
  }
}
