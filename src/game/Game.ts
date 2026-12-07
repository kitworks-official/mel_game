import { projectHotbar, cycleHotbar, isHotbarWeapon, type HotbarId, type HotbarSnapshot } from './Hotbar';
import { isTouchDevice } from "./TouchDevice";
import {createFloorCheckpoint,isFloorId,type FloorId} from './campaign/FloorSelection';
import { useSawCan, tankCapacity, has } from './store/StoreState';
import {MenuBackdrop,menuTheme} from './MenuBackdrop';
import * as THREE from 'three';
import { CampaignDirector } from './campaign/CampaignDirector';
import type { CampaignPhase } from './campaign/CampaignState';
import { createEnvironment } from './Environment';
import { CollisionWorld } from './collision';
import { FPSController } from './FPSController';
import { BillboardSystem } from './BillboardSystem';
import { addAtmosphere, CameraEffects } from './VisualEffects';
import { ASSETS } from './assets';
import { PlayerStats } from './PlayerStats';
import { Inventory, type ItemCounts, type ItemId } from './Inventory';
import { ItemSystem } from './ItemSystem';
import { Flashlight } from './Flashlight';
import { DoorSystem } from './district/DoorSystem';
import { InteriorSystem } from './district/InteriorSystem';
import { createDistrict } from './district/DistrictEnvironment';
import { BusSystem } from './vehicle/BusSystem';
import { BUS_CONFIG, type EngineState } from './vehicle/BusPhysics';
import { AudioManager, AUDIO_CONFIG, type AudioSettings, type AudioStatus } from './AudioManager';

export interface GameStatus {
  hotbar: HotbarSnapshot;
  lab?:import('./lab/LabScene').LabScene['hud']|null;
  store?:{fuel:number;capacity:number;cans:number;tool:string;cutting:boolean;generatorFuel:number;card:boolean;battery:boolean;completed:boolean;grabbed?:boolean}|null;
  campaign: { phase: CampaignPhase; cinematic: boolean; blackout: number; objective: string; hasSave: boolean; warning: string; destination: string | null };
  questLog:import('./forest/ForestQuestLog').QuestEntry[];trackedQuest:string|null;questNotice:{title:string;text:string}|null;objectiveMarker:import('./forest/ForestNavigation').ObjectiveMarker|null;mapOpen:boolean;
  forestMap:import('./forest/ForestMap').ForestMapStatus|null;
  supplyMultiplier:number; journalOpen:boolean; forestJournal:string[]; reward: import('./forest/ForestRewards').RewardNotice|null;
  subtitle: { speaker: string; text: string; compact?:boolean } | null; forestStatus: string; achievement: import('./forest/Achievements').AchievementNotice | null; restProgress: number | null; forestInventory: { ordinary: number; golden: number; universal: number } | null;
  equipment: { owned: boolean; charge: number; spares: number };
  distance: number; sprinting: boolean;
  secondChance:{regen:number;stamina:number};
  health: number; maxHealth: number; stamina: number; maxStamina: number; exhausted: boolean;
  interaction: string | null; location: string;
  vehicle: { driving: boolean; speed: number; engine: EngineState };
  flashlight: boolean; inventory: ItemCounts; target: ItemId | null; notice: string;
  audio: AudioSettings & { status: AudioStatus };
}
export const INITIAL_GAME_STATUS: GameStatus = {
  hotbar: {slots:[],selected:null,equipped:null},
  campaign: { phase: 'train', cinematic: true, blackout: 0, objective: '', hasSave: false, warning: '', destination: null },
  questLog:[],trackedQuest:null,questNotice:null,objectiveMarker:null,mapOpen:false,forestMap:null,supplyMultiplier:1,journalOpen:false,forestJournal:[],reward:null,
  subtitle: null, forestStatus: '', achievement:null, restProgress:null, forestInventory: null,
  equipment: { owned: false, charge: 100, spares: 0 },
  secondChance:{regen:0,stamina:0},distance: 0, sprinting: false, health: 100, maxHealth: 100, stamina: 100, maxStamina: 100,
  interaction: null, location: 'COURTYARD 01', vehicle: { driving: false, speed: 0, engine: 'off' },
  exhausted: false, flashlight: true, inventory: { vkusnost: 0, meat: 0 }, target: null, notice: '',
  audio: { musicVolume: AUDIO_CONFIG.musicVolume, effectsVolume: AUDIO_CONFIG.effectsVolume, engineVolume: AUDIO_CONFIG.engineVolume, muted: false, status: 'idle' },
};

export class Game {
  private campaign: CampaignDirector;
  private scene = new THREE.Scene();
  private journalOpen=false;
  private mapOpen=false;
  private menuBackdrop?:MenuBackdrop;
  private reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  private camera = new THREE.PerspectiveCamera(68, 1, 0.08, 220);
  private renderer: THREE.WebGLRenderer;
  private controller: FPSController;
  private billboards: BillboardSystem;
  private effects: CameraEffects;
  readonly stats = new PlayerStats();
  readonly inventory = new Inventory();
  private items: ItemSystem;
  private flashlight: Flashlight;
  private doors: DoorSystem;
  private interiors: InteriorSystem;
  private bus: BusSystem;
  private atmosphere: ReturnType<typeof addAtmosphere>;
  private audio = new AudioManager(ASSETS.audio);
  private notice = '';
  private noticeUntil = 0;
  private frame = 0;
  private lastTime = 0;
  private lastStatus = 0;
  private disposed = false;
  private switchingFloor=false;private disposeAfterFloor=false;
  private resizeObserver: ResizeObserver;
  readonly ready: Promise<void>;
  onStatus: (status: GameStatus) => void = () => {};

  constructor(private container: HTMLElement) {
    this.stats.onDamage=()=>{this.audio.playCombat('playerDamage');};
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
    this.renderer.domElement.setAttribute('aria-label', 'First-person view of the Murino courtyard');
    container.appendChild(this.renderer.domElement);
    this.atmosphere = addAtmosphere(this.scene, this.renderer);
    const world = new CollisionWorld();
    createEnvironment(this.scene, world);
    this.doors = new DoorSystem(this.scene, world);
    this.interiors = new InteriorSystem(this.scene, world, this.doors);
    createDistrict(this.scene, world, this.interiors.layouts);
    this.bus = new BusSystem(this.scene, world);
    this.bus.physics.onEngineStart = () => this.audio.setEngineState('starting');
    this.bus.physics.onEngineRun = () => this.audio.setEngineState('running');
    this.bus.physics.onEngineStop = () => this.audio.setEngineState('off');
    this.controller = new FPSController(this.camera, this.renderer.domElement, world, this.stats);
    this.effects = new CameraEffects(this.camera, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.controller.onLand = speed => this.effects.land(speed);
    this.billboards = new BillboardSystem(this.scene);
    this.items = new ItemSystem(this.billboards, world, this.inventory, ASSETS.items);
    this.flashlight = new Flashlight(this.scene);
    this.campaign = new CampaignDirector({ scene: this.scene, world, camera: this.camera, controller: this.controller,
      inventory: this.inventory, stats: this.stats, flashlight: this.flashlight, audio: this.audio, items: this.items, doors: this.doors, bus: this.bus }, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.ready = Promise.all([
      this.campaign.ready,
      this.billboards.add({ url: ASSETS.artur, position: [10, 0.15, 5.4], height: 2.35, name: 'Артур — static cutout' }),
      this.billboards.add({ url: ASSETS.mytya, position: [-19.5, 0.15, -1.7], height: 1.55, name: 'Мытя — static cutout' }),
      this.items.ready,
    ]).then(() => {});
    document.addEventListener('keydown', this.onAction);
    document.addEventListener('mousedown', this.onAttack);
    document.addEventListener('mouseup', this.onAttackEnd);
    this.canvas.addEventListener('wheel',this.onWeaponWheel,{passive:false});
    document.addEventListener('pointerlockchange', this.onPlayState);
    document.addEventListener('visibilitychange', this.onPlayState);
    window.addEventListener('blur', this.onWindowBlur);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.frame = requestAnimationFrame(this.animate);
  }

  readonly touchDevice = isTouchDevice();
  private touchPlaying = false;
  get playing() { return this.touchPlaying || document.pointerLockElement === this.canvas; }
  private startTouch() {
    this.touchPlaying = true; this.controller.setTouchActive(true);
    this.onPlayState(); window.dispatchEvent(new Event('gameplaychange'));
  }
  pause() {
    this.touchPlaying = false; this.controller.setTouchActive(false);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.onPlayState(); window.dispatchEvent(new Event('gameplaychange'));
  }
  touchKey(code: string, down: boolean) {
    if (!this.touchDevice || (down && !this.playing)) return;
    document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {code, cancelable: true}));
  }
  touchAttack(button: number, down: boolean) {
    if (!this.touchDevice) return;
    if (down) this.onAttack(new MouseEvent('mousedown', {button}));
    else this.onAttackEnd(new MouseEvent('mouseup', {button}));
  }
  touchLook(dx: number, dy: number) { if (this.playing) this.controller.touchLook(dx, dy); }

  get canvas() { return this.renderer.domElement; }

  async enter() {
    if(this.switchingFloor)return;
    if (this.touchDevice) { void this.audio.unlock(); this.campaign.enterGesture(); this.startTouch(); return; }
    if (!this.canvas.requestPointerLock) throw new Error('Pointer lock is unavailable. Please use a desktop browser with a mouse.');
    void this.audio.unlock();
    this.campaign.enterGesture();
    await this.canvas.requestPointerLock();
  }

  private releaseChapterScenes(){
    const previous=this.campaign,systems=previous.systems,arrivals=previous.arrivals;
    previous.dispose();
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
    for(const scene of [previous.train.scene,previous.apartment.scene,previous.forest.scene,previous.store.scene,...(previous.lab?[previous.lab.scene]:[])]){
      scene.traverse(object=>{if(object instanceof THREE.Mesh||object instanceof THREE.Line||object instanceof THREE.Points){geometries.add(object.geometry);for(const m of Array.isArray(object.material)?object.material:[object.material])materials.add(m);if(object instanceof THREE.InstancedMesh)object.dispose();}});
      scene.clear();
    }
    materials.forEach(m=>{for(const value of Object.values(m))if(value instanceof THREE.Texture)textures.add(value);m.dispose();});textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());
    this.renderer.renderLists.dispose();
    // Release the whole old object graph BEFORE allocating another forest/store.
    this.campaign=undefined as unknown as CampaignDirector;
    return {systems,arrivals};
  }

  /** Keep the same canvas/input/audio device; rebuild chapter-owned state and actors cleanly. */
  async selectFloor(id:FloorId) {
    if(this.switchingFloor||!isFloorId(id))return;
    if(!this.touchDevice&&!this.canvas.requestPointerLock)throw new Error('Для игры нужен браузер с захватом мыши');
    this.switchingFloor=true;void this.audio.unlock();
    // Request capture in the click gesture, before awaiting chapter assets.
    try {
      const capture=Promise.resolve(this.touchDevice ? undefined : this.canvas.requestPointerLock()).then(()=>null,(error:unknown)=>error);
      const checkpoint=createFloorCheckpoint(id,this.audio.values);
      const {systems,arrivals}=this.releaseChapterScenes();
      await new Promise<void>(resolve=>setTimeout(resolve,32));
      this.items.restoreCollected([]);this.doors.resetOpened();
      const bus=this.bus.physics;bus.speed=0;bus.exit();Object.assign(bus.position,{x:0,y:0,z:31});bus.yaw=Math.PI;bus.steering=0;bus.wheelDistance=0;this.bus.sync();
      arrivals.cabins.forEach(c=>c.setOpen(1));
      this.controller.keys.clear();this.controller.velocity.set(0,0,0);this.controller.distance=0;
      this.stats.recoveryMultiplier=1;this.stats.actionCostsEnabled=false;this.inventory.supplyMultiplier=1;
      this.effects=new CameraEffects(this.camera,this.reducedMotion.matches);
      this.journalOpen=false;this.mapOpen=false;this.notice='';this.noticeUntil=0;
      this.campaign=new CampaignDirector(systems,this.reducedMotion.matches,{state:checkpoint,arrivals});
      await this.campaign.ready;
      if(this.disposed||this.disposeAfterFloor)return;
      if(this.touchDevice)this.startTouch();
      this.campaign.enterGesture();this.audio.setActive(this.playing&&!document.hidden);
      this.campaign.save();
      const error=await capture;if(error){this.campaign.pause();this.audio.setActive(false);throw error;}
    } finally {this.switchingFloor=false;this.lastTime=0;if(this.disposeAfterFloor){this.disposeAfterFloor=false;this.dispose();}else if(!this.disposed&&this.campaign)this.publishStatus();}
  }

  resetCampaign() { if(!this.switchingFloor)this.campaign.reset(); }

  setAudioSettings(settings: Partial<AudioSettings>) { this.audio.setSettings(settings); this.campaign?.save(); if(!this.switchingFloor)this.publishStatus(); }

  private onWindowBlur = () => { if(this.touchPlaying)this.pause(); };

  private onPlayState = () => {
    if(this.switchingFloor||!this.campaign)return;
    if(document.hidden && this.touchPlaying) { this.pause(); return; }
    const active = this.playing && !document.hidden;
    this.audio.setActive(active); if (!active) this.campaign.pause();
    else if (this.campaign.state.phase === 'train' && !this.campaign.train.canAdvance) void this.campaign.train.play(this.campaign.state.elapsed);
  };

  private showNotice(message: string) { this.notice = message; this.noticeUntil = performance.now() + 2600; }

  private onAttack = (event: MouseEvent) => {
    if(this.switchingFloor)return;
    if(!this.playing || event.defaultPrevented || (event.target instanceof Element && event.target.closest('[data-game-ui]')))return;
    this.controller.setActionHeld(event.button,true);
    if(this.campaign.state.phase==='lab'){this.campaign.lab!.press(event.button,true);return;}
    if(event.button!==0)return;
    if(this.campaign.state.phase==='store'){this.campaign.store.pressAttack(true,this.camera);return;}
    if (this.campaign.cinematic || this.campaign.state.phase !== 'forest') return;
    this.campaign.forest.combat.attack(this.camera);
  };

  private onAttackEnd = (event:MouseEvent) => {this.controller.setActionHeld(event.button,false);if(!this.campaign||this.switchingFloor)return;if(this.campaign.state.phase==='lab')this.campaign.lab!.press(event.button,false);if(event.button===0&&this.campaign.state.phase==='store')this.campaign.store.pressAttack(false,this.camera);};

  trackQuest(id:string|null){if(this.campaign.state.phase==='lab')this.campaign.lab!.trackQuest(id);else if(this.campaign.state.phase==='store')this.campaign.store.trackQuest(id);else this.campaign.forest.trackQuest(id);this.publishStatus();}
  openMap(){if(!['forest','store','lab'].includes(this.campaign.state.phase))return;this.mapOpen=true;this.journalOpen=false;this.pause();this.publishStatus();}
  closeMap(){this.mapOpen=false;this.publishStatus();}
  openJournal(){this.mapOpen=false;this.journalOpen=true;this.pause();this.publishStatus();}
  closeJournal(){this.journalOpen=false;this.publishStatus();}
  private selectedHotbar: HotbarId|null = null;
  private lastHotbarWeapon: HotbarId|null = null;
  private hotbarPhase = '';
  private currentHotbar():HotbarSnapshot {
    const state=this.campaign.state;
    const source={phase:state.phase,forest:state.forest,store:state.store,lab:state.lab,
      inventory:this.inventory.counts,equipment:this.campaign.battery.snapshot(),flashlight:this.flashlight.enabled};
    const actual=projectHotbar(source);
    if(this.hotbarPhase!==state.phase || actual.equipped!==this.lastHotbarWeapon) this.selectedHotbar=actual.equipped;
    this.hotbarPhase=state.phase; this.lastHotbarWeapon=actual.equipped;
    return projectHotbar(source,this.selectedHotbar);
  }
  selectHotbar(id:HotbarId) {
    if(this.switchingFloor||!this.campaign||!this.playing||document.hidden||this.campaign.cinematic||this.mapOpen||this.journalOpen)return;
    if(this.campaign.state.phase==='lab'&&this.campaign.lab!.s.stage!=='ground')return;
    const slot=this.currentHotbar().slots.find(slot=>slot.id===id);
    if(!slot)return;
    if(isHotbarWeapon(id)) {
      const phase=this.campaign.state.phase;
      if(phase==='lab')this.campaign.lab!.equip(id as 'crowbar'|'saw'|'plasma');
      else if(phase==='store')this.campaign.store.equip(id as 'crowbar'|'saw');
      else if(phase==='forest')this.campaign.state.forest!.equipped=true;
      this.lastHotbarWeapon=id;this.campaign.save();
    }
    this.selectedHotbar=id; this.controller.noteActivity();this.publishStatus();
  }
  useHotbar() {
    if(!this.campaign||this.switchingFloor)return;
    const bar=this.currentHotbar(),slot=bar.slots.find(slot=>slot.id===bar.selected);
    if(!slot||slot.kind==='weapon'||slot.count===0)return;
    // Existing key handlers remain the sole authority for consumption, cooldowns and equipment.
    this.onAction(new KeyboardEvent('keydown',{code:slot.code,cancelable:true}));
  }
  private lastWeaponWheel=0;
  private onWeaponWheel=(event:WheelEvent)=>{
    if(this.switchingFloor||!this.campaign||this.mapOpen||this.journalOpen||document.hidden||!this.playing||this.campaign.cinematic||event.ctrlKey||event.metaKey||event.deltaY===0)return;
    if(this.campaign.state.phase==='lab'&&this.campaign.lab!.s.stage!=='ground')return;
    event.preventDefault();
    const now=performance.now();if(now-this.lastWeaponWheel<110)return;this.lastWeaponWheel=now;
    const next=cycleHotbar(this.currentHotbar(),event.deltaY);
    if(next)this.selectHotbar(next);
  };
  private onAction = (event: KeyboardEvent) => {
    if(this.switchingFloor)return;
    if(event.code==='Escape'&&this.playing){this.pause();return;}
    if(this.mapOpen&&['KeyG','Escape'].includes(event.code)&&!event.repeat){event.preventDefault();this.closeMap();if(event.code==='KeyG')void this.enter();return;}
    if(event.code==='KeyJ'&&this.journalOpen&&!event.repeat){this.closeJournal();return;}
    if (!this.playing || event.repeat || event.ctrlKey || event.metaKey) return;
    if(event.code==='Digit9'&&!['store','lab'].includes(this.campaign.state.phase))return;
    if (!['KeyF', 'KeyE', 'Digit1', 'Digit2', 'KeyM', 'KeyR', 'KeyB', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyJ','KeyG'].includes(event.code)) return;
    event.preventDefault();
    if(this.campaign.state.phase==='store'&&event.code==='KeyE')this.controller.keys.add('KeyE');
    if(this.campaign.state.phase==='store'&&this.campaign.store.creatures.grab&&event.code==='KeyE'){this.campaign.store.creatures.tap();return;}
    if (this.campaign.cinematic && event.code !== 'KeyM') return;
    const matching=this.currentHotbar().slots.find(slot=>slot.code===event.code);
    if(matching)this.selectedHotbar=matching.id;

    this.controller.noteActivity();
    if(this.campaign.state.phase==='lab'){const lab=this.campaign.lab!;if(['Digit3','Digit9','Digit0'].includes(event.code)){lab.equip(event.code==='Digit3'?'crowbar':event.code==='Digit9'?'saw':'plasma');this.publishStatus();return;}if(event.code==='KeyR'){lab.plasma.selectNext();this.campaign.save();this.publishStatus();return;}if(event.code==='KeyJ'){this.journalOpen=!this.journalOpen;if(this.journalOpen)this.pause();this.publishStatus();return;}}
    if(this.campaign.state.phase==='store'&&['Digit3','Digit9'].includes(event.code)){this.campaign.store.equip(event.code==='Digit3'?'crowbar':'saw');this.publishStatus();return;}
    if(['forest','store','lab'].includes(this.campaign.state.phase)&&event.code==='KeyG'){this.openMap();return;}
    if(['forest','store'].includes(this.campaign.state.phase)&&event.code==='KeyJ'){this.journalOpen=!this.journalOpen;if(this.journalOpen)this.pause();this.publishStatus();return;}
    if(['forest','store'].includes(this.campaign.state.phase)&&['Digit7','Digit8'].includes(event.code)){this.campaign.forest.useSupply(event.code==='Digit7'?'chequshka':'infusion');this.publishStatus();return;}
    if (['forest','store'].includes(this.campaign.state.phase) && ['Digit3','Digit4','Digit5','Digit6'].includes(event.code)) {
      const f=this.campaign.state.forest!;
      if (event.code==='Digit3') f.equipped=f.crowbar&&!f.equipped;
      else this.campaign.forest.quest.activate(event.code==='Digit4'?'ordinary':event.code==='Digit5'?'golden':'universal');
      this.campaign.save(); this.publishStatus(); return;
    }
    if (event.code === 'KeyF') this.campaign.battery.toggle();
    else if (event.code === 'KeyB') this.showNotice(this.campaign.battery.replace() ? 'Батарея заменена' : 'Для замены нужна запасная батарейка и разряженный фонарик');
    else if (event.code === 'KeyM') this.audio.setSettings({ muted: !this.audio.values.muted });
    else if (event.code === 'KeyR') {
      if(this.campaign.state.phase==='store'){this.showNotice(useSawCan(this.campaign.state.store!)?'Бензопила заправлена · +40':'Бак полон или нет запасной канистры');this.campaign.save();return;}
      if (this.bus.physics.occupied && !this.bus.physics.toggleEngine()) this.showNotice('Stop before switching the engine off');
    } else if (event.code === 'KeyE') {
      if (['apartment','forest','store','lab'].includes(this.campaign.state.phase)) { this.campaign.interact(); this.publishStatus(); return; }
      if (this.interactWithDistrict()) { this.publishStatus(); return; }
      const id = this.items.pickup(this.camera);
      if (id) this.showNotice(`${this.inventory.definitions[id].name} collected`);
    } else {
      const id: ItemId = event.code === 'Digit1' ? 'vkusnost' : 'meat';
      const result = this.inventory.consume(id, this.stats, performance.now() / 1000, this.audio.voiceBusy);
      const definition = this.inventory.definitions[id];
      if (result.success) {
        this.showNotice(`+${Math.round(result.restored)} ${definition.stat === 'health' ? 'HP' : 'stamina'}`);
        this.audio.playConsume();
      } else {
        this.showNotice(result.reason === 'full' ? `${definition.stat === 'health' ? 'Health' : 'Stamina'} is already full — can kept`
          : result.reason === 'empty' ? `No ${definition.name} collected` : 'One moment — finish the current can');
      }
    }
    this.campaign.save(); this.publishStatus();
  };

  private interactWithDistrict(): boolean {
    const bus = this.bus.physics;
    if (bus.occupied) {
      if (Math.abs(bus.speed) > BUS_CONFIG.exitSpeed) { this.showNotice('Stop the bus before leaving the driver seat'); return true; }
      const exit = bus.findExit();
      if (!exit) { this.showNotice('Exit blocked — park with more room beside the bus'); return true; }
      bus.exit();
      Object.assign(this.controller.body.position, exit); this.controller.body.grounded = true;
      this.controller.setMovementEnabled(true); this.showNotice('Left driver seat · engine off');
      return true;
    }
    if (this.bus.target(this.camera)) {
      bus.enter(); this.controller.setMovementEnabled(false);
      this.controller.yaw = bus.yaw; this.controller.pitch = -0.03;
      this.showNotice('Starting engine · R ignition · E leave when stopped'); return true;
    }
    const target = this.doors.target(this.camera);
    if (target) {
      if (!target.definition.locked && this.audio.doorBusy) { this.showNotice('Wait for the door to finish opening'); return true; }
      const result = this.doors.interact(this.camera);
      if (result === 'opened') { this.audio.playDoor(); this.showNotice('Door opened'); this.flashlight.light.shadow.needsUpdate = true; }
      else if (result === 'locked') this.showNotice('Locked · upper floors are inaccessible');
      return true;
    }
    return false;
  }

  private publishStatus() {
    const active = this.playing;
    const driving = this.bus.physics.occupied;
    const playable = !this.campaign.cinematic;
    const lab=this.campaign.state.phase==='lab'?this.campaign.lab:null;
    const store = this.campaign.state.phase === 'store';
    const district = this.campaign.state.phase === 'chapter1';
    const door = active && playable && district && !driving ? this.doors.target(this.camera) : undefined;
    const busTarget = active && playable && district && !driving && this.bus.target(this.camera);
    const interaction = !playable ? null : !district ? this.campaign.interaction : busTarget ? 'Enter driver seat' : door ? `${door.definition.locked ? 'Locked' : 'Open'} · ${door.definition.label}` : null;
    const p = this.camera.position;
    this.onStatus({
      hotbar:this.currentHotbar(),
      lab:lab&&!lab.s.completed?lab.hud:null,
      store:store?{grabbed:!!this.campaign.store.creatures.grab,fuel:this.campaign.state.store!.fuel,capacity:tankCapacity(this.campaign.state.store!),cans:this.campaign.state.store!.sawCans,tool:this.campaign.state.store!.tool,cutting:this.campaign.store.cutting,generatorFuel:this.campaign.state.store!.generatorFuel,card:has(this.campaign.state.store!,'access-card'),battery:has(this.campaign.state.store!,'courier-battery'),completed:this.campaign.state.store!.completed}:null,
      campaign: { phase: this.campaign.state.phase, cinematic: this.campaign.cinematic, blackout: this.campaign.blackout,
        objective: this.campaign.objective, hasSave: this.campaign.hadSave, warning: this.campaign.mediaError || this.campaign.campaign.saveError, destination: this.campaign.state.destination },
      questLog:lab?lab.quests:store?this.campaign.store.quests:this.campaign.state.phase==='forest'?this.campaign.forest.quests:[],trackedQuest:lab?lab.s.tracked:store?this.campaign.state.store!.tracked:this.campaign.state.forest?.trackedQuest??null,questNotice:lab||store?null:this.campaign.forest.questNotice,objectiveMarker:active&&!this.campaign.cinematic?(lab?lab.navigation.project(this.camera):store?this.campaign.store.navigation.project(this.camera):this.campaign.state.phase==='forest'?this.campaign.forest.navigation.project(this.camera):null):null,mapOpen:this.mapOpen,
      forestMap:lab?(lab.s.stage==='ground'?lab.map:null):store?this.campaign.store.map:this.campaign.state.phase==='forest'?this.campaign.forest.minimap(this.controller.yaw):null,
      supplyMultiplier:this.inventory.supplyMultiplier,journalOpen:this.journalOpen, forestJournal:lab?lab.journal:store?this.campaign.store.journal:this.campaign.state.phase==='forest'?this.campaign.forest.journal:[],reward:this.campaign.state.phase==='forest'?this.campaign.forest.rewardNotice:null,
      achievement:this.campaign.state.phase==='forest'?this.campaign.forest.achievements.notification:null,restProgress:this.campaign.forest.rest.active?this.campaign.forest.rest.progress:null,
      subtitle: this.campaign.subtitle, forestStatus: this.campaign.forestStatus, forestInventory: ['forest','store'].includes(this.campaign.state.phase) ? this.campaign.state.forest!.mushrooms : null,
      equipment: this.campaign.battery.snapshot(),
      distance: this.controller.distance, sprinting: active && this.controller.sprinting,
      interaction,
      location: lab?(lab.s.completed?'СЕЛО МОЛОЧНОЕ':'НАУЧНЫЙ КОМПЛЕКС / ЭТАЖ 03'):store?'СВЕТОФОР / ЭТАЖ 02':this.campaign.state.phase === 'forest' ? 'ЛЕС БУРМАЛДЫ' : !district ? this.campaign.state.phase === 'train' ? 'МЕЖСЕЗОННЫЙ ПОЕЗД' : this.campaign.state.phase === 'elevator' ? 'ЛИФТ' : 'КВАРТИРА / МУРИНО' : this.interiors.location(p) ?? (Math.abs(p.x) < 53 && p.z > -53 && p.z < 53 ? 'COURTYARD 01' : 'MURINO / RESIDENTIAL DISTRICT'),
      vehicle: { driving, speed: this.bus.physics.speed, engine: this.bus.physics.engineState },
      secondChance:this.stats.secondChance,health: this.stats.health, maxHealth: this.stats.maxHealth, stamina: this.stats.stamina, maxStamina: this.stats.maxStamina,
      exhausted: this.stats.isExhausted, flashlight: this.flashlight.enabled, inventory: this.inventory.counts,
      target: active && playable && district && !driving && !interaction ? this.items.targetName(this.camera) : null,
      notice: lab?lab.notice:store?this.campaign.store.notice:this.campaign.state.phase === 'forest' && this.campaign.forest.notice ? this.campaign.forest.notice : performance.now() < this.noticeUntil ? this.notice : '',
      audio: { ...this.audio.values, status: this.audio.status },
    });
  }

  private resize() {
    const width = this.container.clientWidth, height = this.container.clientHeight;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / Math.max(height, 1); this.camera.updateProjectionMatrix();
  }

  private animate = (time: number) => {
    if (this.disposed) return;
    if(this.switchingFloor){this.frame=requestAnimationFrame(this.animate);return;}
    const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.05) : 1 / 60;
    this.lastTime = time;
    const active = this.playing && !document.hidden;
    const cinematic = this.campaign.cinematic;
    // Fixed-size substeps make gravity and collisions stable at low frame rates.
    const steps = Math.ceil(dt / (1 / 120));
    const previousBusYaw = this.bus.physics.yaw;
    const keys = this.controller.keys;
    const input = { accelerate: keys.has('KeyW'), brake: keys.has('KeyS'), left: keys.has('KeyA'), right: keys.has('KeyD'), handbrake: keys.has('Space') };
    for (let i = 0; i < steps; i++) {
      if (!cinematic) this.controller.update(dt / steps);
      if (active && this.campaign.state.phase === 'chapter1') this.bus.update(dt / steps, input);
    }
    const driving = this.bus.physics.occupied;
    if (!cinematic) this.effects.update(dt, this.controller, active && !driving);
    this.campaign.update(dt, active);
    if (driving) {
      this.controller.yaw += this.bus.physics.yaw - previousBusYaw;
      const relative = Math.atan2(Math.sin(this.controller.yaw - this.bus.physics.yaw), Math.cos(this.controller.yaw - this.bus.physics.yaw));
      this.controller.yaw = this.bus.physics.yaw + THREE.MathUtils.clamp(relative, -1.4, 1.4);
      this.controller.pitch = THREE.MathUtils.clamp(this.controller.pitch, -0.85, 0.8);
      this.bus.seatCamera(this.camera, this.controller.yaw, this.controller.pitch);
    }
    this.audio.setEngineState(this.bus.physics.engineState, Math.min(1, Math.abs(this.bus.physics.speed) / BUS_CONFIG.maxSpeed + (input.accelerate ? 0.2 : 0)));
    this.interiors.update(this.camera.position);
    if (this.doors.update(active ? dt : 0, this.camera.position)) this.flashlight.light.shadow.needsUpdate = true;
    this.atmosphere.update(this.camera.position);
    this.billboards.update(this.camera);
    this.flashlight.update(this.camera);
    if(!active&&!this.journalOpen&&!this.mapOpen){
      const theme=menuTheme(this.campaign.state.phase);
      if(this.menuBackdrop?.theme!==theme){this.menuBackdrop?.dispose();this.menuBackdrop=new MenuBackdrop(theme);}
      this.menuBackdrop.update(document.hidden?0:dt,this.camera.aspect,this.reducedMotion.matches);
      this.renderer.render(this.menuBackdrop.scene,this.menuBackdrop.camera);
    }else this.renderer.render(this.campaign.scene, this.camera);
    if (time - this.lastStatus > 150) {
      this.publishStatus();
      this.lastStatus = time;
    }
    this.frame = requestAnimationFrame(this.animate);
  };

  dispose() {
    if(this.switchingFloor&&!this.campaign){this.disposeAfterFloor=true;return;}
    this.disposed = true;
    cancelAnimationFrame(this.frame); this.resizeObserver.disconnect();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.canvas.removeEventListener('wheel',this.onWeaponWheel);
    document.removeEventListener('keydown', this.onAction); document.removeEventListener('mousedown', this.onAttack); document.removeEventListener('mouseup',this.onAttackEnd);
    document.removeEventListener('pointerlockchange', this.onPlayState);
    document.removeEventListener('visibilitychange', this.onPlayState);
    window.removeEventListener('blur', this.onWindowBlur);
    this.menuBackdrop?.dispose();this.campaign.dispose(); this.audio.dispose(); this.items.dispose(); this.flashlight.dispose();
    this.controller.dispose(); this.billboards.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    for (const scene of [this.scene, this.campaign.train.scene, this.campaign.apartment.scene, this.campaign.forest.scene, this.campaign.store.scene,...(this.campaign.lab?[this.campaign.lab.scene]:[])]) scene.traverse(object => {
      if (!(object instanceof THREE.Mesh||object instanceof THREE.Line||object instanceof THREE.Points)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      material.dispose();
    }
    textures.forEach(texture => texture.dispose()); geometries.forEach(geometry => geometry.dispose());
    this.scene.traverse(object => { if (object instanceof THREE.DirectionalLight) object.shadow.dispose(); });
    this.renderer.dispose(); this.canvas.remove(); this.scene.clear();
  }
}
