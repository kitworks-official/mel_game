import type {Elevator} from './Elevator';
import {LabScene} from '../lab/LabScene';
import {freshLab} from '../lab/LabState';
import { StoreScene } from '../store/StoreScene';
import { freshStore } from '../store/StoreState';
import { ForestScene } from '../forest/ForestScene';
import { freshForest, INTRO_SEGMENTS } from '../forest/ForestState';
import {DruunFootage} from './DruunFootage';
import type {DruunRide} from './DruunBehaviour';
import { ASSETS, FOREST_ASSETS, DRUUN_ASSETS } from '../assets';
import { VideoCharacter, ScriptedPath } from './VideoCharacter';
import { DialogueSequence } from './DialogueSequence';
import * as THREE from 'three';
import { FPSController } from '../FPSController';
import { CollisionWorld } from '../collision';
import { Inventory } from '../Inventory';
import { PlayerStats } from '../PlayerStats';
import { Flashlight } from '../Flashlight';
import { FlashlightBattery } from '../FlashlightBattery';
import { AudioManager } from '../AudioManager';
import { ItemSystem } from '../ItemSystem';
import { DoorSystem } from '../district/DoorSystem';
import { BusSystem } from '../vehicle/BusSystem';
import { configureRadialFog } from '../VisualEffects';
import { CampaignState, CAMPAIGN_TIMING as T, type CampaignPhase, type CampaignSave, type PlayerSave } from './CampaignState';
import { TrainSequence } from './TrainSequence';
import { ApartmentScene } from './ApartmentScene';
import { ArrivalLifts } from './ArrivalLifts';
import { APARTMENT_SPAWN } from './ApartmentLayout';

interface CampaignSystems {
  scene: THREE.Scene; world: CollisionWorld; camera: THREE.PerspectiveCamera; controller: FPSController;
  inventory: Inventory; stats: PlayerStats; flashlight: Flashlight; audio: AudioManager;
  items: ItemSystem; doors: DoorSystem; bus: BusSystem;
}
const smooth = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

/** Scene/control/audio adapter around the pure persistent campaign state and reusable sequences. */
export class CampaignDirector {
  readonly campaign: CampaignState;
  readonly companion = new VideoCharacter('Друн', [
    { url: FOREST_ASSETS.idle, width: 1.1, height: .8, center: 1.4, muted: true },
    { url: FOREST_ASSETS.walk, width: 1.35, height: 1.95, center: .975, muted: true },
    { url: ASSETS.druun, width: 1.42, height: .8, center: 1.4, muted: true },
    { url: FOREST_ASSETS.companionStrike, width:1.35,height:1.95,center:.975,muted:true,loop:false },
    {url:DRUUN_ASSETS.afk,width:1.3,height:1.3*368/576,center:1.35,muted:true,loop:false},
    {url:DRUUN_ASSETS.cheer,width:1.1,height:1.1*1080/1084,center:1.35,muted:true,loop:false},
    {url:DRUUN_ASSETS.confused,width:1.4,height:2.2,center:1.48,muted:true,loop:false},
    {url:DRUUN_ASSETS.look,width:1.1,height:2,center:1.41,muted:true,loop:false},
    {url:ASSETS.druunFear,width:1.4,height:2.5,center:1.36,muted:true,loop:false},
    {url:DRUUN_ASSETS.smirk,width:1.2,height:1.2*640/720,center:1.35,muted:true,loop:false},
  ]);
  private introAudio=new Audio(FOREST_ASSETS.introVoice);
  private introDisconnect?:()=>void;
  readonly dialogue = new DialogueSequence();
  readonly forest: ForestScene;
  readonly store: StoreScene;
  lab?:LabScene;
  private companionPath?: ScriptedPath;
  private lastActivity=0;
  readonly battery = new FlashlightBattery();
  readonly train = new TrainSequence();
  readonly apartment: ApartmentScene;
  readonly arrivals: ArrivalLifts;
  readonly ready: Promise<void>;
  readonly hadSave: boolean;
  private phase: CampaignPhase;
  private fearDisconnect?:()=>void;
  private mediaDisconnect?: () => void;
  private timer = 0;
  private arriving = false;
  private disposed = false;
  private started = false;
  private restored = false;
  private storage?: Storage;
  private pagehide = () => this.save();
  constructor(readonly systems: CampaignSystems, readonly reducedMotion: boolean, selection?:{state:CampaignSave;arrivals:ArrivalLifts}) {
    try { this.storage = window.localStorage; } catch { /* a storage warning is shown below */ }
    this.campaign = new CampaignState(this.storage,selection?.state);
    this.campaign.state.forest ??= freshForest();
    const savedRabbitPosition=[...this.campaign.state.forest.rabbitPosition] as [number,number,number];
    this.forest = new ForestScene(this.campaign.state.forest, { ...systems, battery: this.battery, save: () => this.save(), recover: () => this.setPose({x:0,y:0,z:6}) });
    // Forest construction validates against forest terrain; retain the store pet checkpoint for its own world.
    if(['store','lab'].includes(this.campaign.state.phase))this.campaign.state.forest.rabbitPosition=savedRabbitPosition;
    this.campaign.state.lab ??= freshLab();
    this.campaign.state.store ??= freshStore();
    this.store = new StoreScene(this.campaign.state.store, this.campaign.state.forest, this.companion, this.forest.rabbit, { ...systems, battery:this.battery, save:()=>this.save(), recover:()=>this.setPose({x:0,y:0,z:6}) });
    this.companion.root.position.fromArray(this.campaign.state.forest.companionPosition);
    this.hadSave = !!this.campaign.state.player || this.campaign.state.elapsed > 0;
    this.started = this.hadSave;
    this.phase = this.campaign.state.phase;
    this.arrivals = selection?.arrivals ?? new ArrivalLifts(systems.scene, systems.world);
    this.apartment = new ApartmentScene(this.campaign, this.battery, systems.inventory, () => { this.applyPhase(); this.save(); });
    this.ready = Promise.all([this.train.ready, this.apartment.ready, this.forest.ready, this.store.ready, systems.items.ready]).then(async () => { await this.lab?.ready; if (!this.disposed) { this.restore(); this.restored = true; } });
    this.companion.expressions=new DruunFootage(this.companion,systems.audio);
    this.applyPhase();
    window.addEventListener('pagehide', this.pagehide);
  }
  get state() { return this.campaign.state; }
  get cinematic() { if(this.state.phase==='lab')return this.lab?.cinematic??true; return (this.state.phase === 'store' && this.store.cinematic) || this.campaign.cinematic || this.dialogue.active || this.state.forest?.companion === 'toLift' || (this.state.phase === 'forest' && this.forest.cinematic); }
  get subtitle() { const expression=this.companion.expressions?.subtitle;if(expression&&!this.systems.audio.otherVoiceBusy)return expression; if(this.state.phase==='lab')return this.lab!.subtitle; if(this.state.phase==='store')return this.store.subtitle; return this.dialogue.active ? {speaker:this.dialogue.speaker,text:this.dialogue.text} : this.state.phase === 'forest' ? this.forest.subtitle : null; }
  get objective() { if(this.state.phase==='lab')return this.lab!.objective; if(this.state.phase==='store')return this.store.objective; return this.state.phase === 'forest' ? this.forest.objective : this.state.phase === 'apartment' && !this.state.forest?.intro ? 'Поговорить с Друном · собрать снаряжение' : this.campaign.objective; }
  get forestStatus() { if(this.state.phase==='lab')return this.lab!.status; if(this.state.phase==='store')return this.store.status; return this.state.phase === 'forest' ? this.forest.status : ''; }
  get inDistrict() { return this.state.phase === 'chapter1' || this.arriving; }
  get scene() { if(this.state.phase==='lab')return this.lab!.scene; if(this.state.phase==='store')return this.store.scene; if (this.state.phase === 'forest' || (this.arriving && this.state.destination === 'forest')) return this.forest.scene; return this.state.phase === 'train' ? this.train.scene : this.inDistrict ? this.systems.scene : this.apartment.scene; }
  get blackout() {
    if(this.state.phase==='lab')return this.lab!.blackout;
    const t = this.state.elapsed;
    if(this.state.phase==='store'&&this.state.store!.departure>0)return smooth(2,5,this.state.store!.departure);
    if (this.state.phase === 'forest' && this.state.forest!.departure > 0) return smooth(2.5,5.5,this.state.forest!.departure);
    if (this.state.phase === 'train') return smooth(T.blackout - 0.3, T.blackout + 0.3, t);
    if (this.state.phase === 'awakening') return 1 - smooth(0.6, 4.7, t);
    if (this.state.phase === 'elevator') {
      const switchAt = T.closing + T.travel - 0.25;
      return smooth(switchAt - 0.3, switchAt, t) * (1 - smooth(T.closing + T.travel, T.closing + T.travel + 0.4, t));
    }
    return 0;
  }
  get mediaError() { if(this.state.phase==='lab')return this.lab!.dialogue.mediaError; if(this.state.phase==='store')return this.store.dialogue.mediaError || this.companion.error; return this.state.phase === 'train' ? this.train.mediaError : this.dialogue.mediaError || this.companion.error || this.forest.warning || this.forest.dod.error; }
  private setPose(position: { x: number; y: number; z: number }, yaw = 0, pitch = 0) {
    Object.assign(this.systems.controller.body.position, { x: position.x, y: position.y, z: position.z }); this.systems.controller.body.grounded = true;
    this.systems.controller.velocity.set(0, 0, 0); this.systems.controller.yaw = yaw; this.systems.controller.pitch = pitch;
    this.systems.camera.position.set(position.x, position.y + (this.systems.controller.body.height<1?.72:1.64), position.z); this.systems.camera.rotation.set(pitch, yaw, 0);
  }
  private applyPhase() {
    const s = this.systems, p = this.state.phase;
    this.phase = p;
    this.companion.expressions?.resetScene();
    if(p==='lab'&&!this.lab)this.lab=new LabScene(this.state.lab!,this.state.forest!,this.companion,{...s,rabbit:this.forest.rabbit,save:()=>this.save(),reducedMotion:this.reducedMotion});
    if (p === 'apartment' && this.state.forest?.companion === 'waiting') { this.apartment.liftCalled=true; this.apartment.elevator.setOpen(1); }
    this.arriving = p === 'elevator' && this.state.elapsed >= T.closing + T.travel - 0.25;
    s.controller.setControlLocked(this.cinematic);
    s.controller.world = p==='lab'?this.lab!.world:p === 'store' ? this.store.world : p === 'forest' || (this.arriving && this.state.destination === 'forest') ? this.forest.world : this.inDistrict ? s.world : this.apartment.world;
    s.audio.setMusicEnabled(p === 'chapter1' || p === 'forest' || p === 'store');
    s.flashlight.attach(this.scene);
    s.camera.fov = p === 'train' ? 74 : 68; s.camera.updateProjectionMatrix();
    if (p !== 'train') this.train.pause();
    if (p === 'awakening' || p === 'apartment') this.setPose(APARTMENT_SPAWN, 0.25, -0.08);
    if(p==='lab'){this.store.pause();this.forest.pause();this.setPose({x:0,y:0,z:6.1});this.lab!.restoreFollowers();}
    if(p==='store'){this.store.arrive();this.setPose({x:0,y:0,z:6});}
    if (p === 'forest') { this.setPose({x:0,y:0,z:44});this.forest.restoreRabbit(s.controller.body.position); this.companion.root.position.fromArray(this.state.forest!.companionPosition); }
    if (p !== 'train') this.scene.add(this.companion.root);
    this.companion.root.visible = p !== 'train' && p !== 'chapter1';
    if (p === 'chapter1') {
      const d = this.campaign.destination!;
      this.arrivals.cabins.get(d.id)!.setOpen(1);
      if (d.floor === 1) s.doors.openById(`${d.building}-Подъезд-0`);
      this.setPose(d);
    }
  }
  /** Invoked in the Start/Continue click, before awaiting pointer lock. No muted-autoplay workaround. */
  enterGesture() {
    this.started = true;
    this.companion.expressions?.connect();
    if (!this.mediaDisconnect) this.mediaDisconnect = this.systems.audio.connectMedia(this.train.video, 1.5);
    if (!this.fearDisconnect) this.fearDisconnect = this.systems.audio.connectMedia(this.train.fearVideo, .55);
    if (this.state.phase === 'train') void this.train.play(this.state.elapsed);
    if(!this.introDisconnect)this.introDisconnect=this.systems.audio.connectMedia(this.introAudio,.55);
    this.dialogue.resume();if(this.state.phase==='lab')this.lab!.enter();else if(this.state.phase==='store')this.store.enter();else this.forest.enterGesture();
    this.save();
  }
  pause() { this.companion.expressions?.pause();this.lab?.pause();this.store.pause(); if(this.dialogue.recorded&&this.state.phase==='apartment')this.state.forest!.introTime=this.introAudio.currentTime;this.dialogue.pause();this.train.pause(); this.companion.pause(); this.forest.pause(); this.save(); }
  private snapshot(): PlayerSave {
    const s = this.systems, b = s.bus.physics;
    return {
      position: { ...s.controller.body.position }, yaw: s.controller.yaw, pitch: s.controller.pitch,
      ...s.stats.snapshot(), inventory: s.inventory.counts, equipment: this.battery.snapshot(),
      items: [...s.items.collectedKeys(), ...this.apartment.items.collectedKeys(), ...this.forest.items.collectedKeys()],
      doors: [...s.doors.openedIds(), ...this.apartment.doors.openedIds()],
      bus: { position: { ...b.position }, yaw: b.yaw, speed: b.speed, occupied: b.occupied, engine: b.engineState },
      audio: s.audio.values,
    };
  }
  save() { if (!this.disposed && this.started && this.restored) this.campaign.persist(this.snapshot()); }
  private restore() {
    const p = this.state.player, s = this.systems;
    if (!p) return;
    s.stats.restore(p); s.inventory.restore(p.inventory); this.battery.restore(p.equipment); s.audio.setSettings(p.audio);
    s.items.restoreCollected(p.items); this.forest.items.restoreCollected(p.items); this.apartment.items.restoreCollected(p.items);
    // Starter flags are authoritative even if a page closed between pickup and its full snapshot.
    this.apartment.items.restoreCollected(['meat', 'vkusnost'].filter(id => this.state.flags[id as 'meat']).map(id => `apt-${id}`));
    this.apartment.doors.setLocked('apt-exit', !this.campaign.starterComplete || !this.state.forest?.intro);
    s.doors.restoreOpened(p.doors); this.apartment.doors.restoreOpened(p.doors);
    const b = s.bus.physics;
    Object.assign(b.position, p.bus.position); b.yaw = p.bus.yaw; b.speed = p.bus.speed;
    if (this.state.phase === 'chapter1' && p.bus.occupied) {
      b.enter(); if (p.bus.engine === 'off') b.stopEngine(); else if (p.bus.engine === 'running') b.engineState = 'running';
      s.controller.setMovementEnabled(false);
    }
    s.bus.sync();
    if (this.state.phase==='lab'||!this.cinematic || (this.state.phase==='store'&&this.state.store!.courierActive)) {
      const world = this.state.phase==='lab'?this.lab!.world:this.state.phase === 'store' ? this.store.world : this.state.phase === 'forest' ? this.forest.world : this.inDistrict ? s.world : this.apartment.world;
      const inBounds = this.state.phase==='lab'?Math.abs(p.position.x)<35&&p.position.z> -199&&p.position.z<8:this.state.phase === 'store' ? Math.abs(p.position.x)<51 && p.position.z> -107 && p.position.z<13 : this.state.phase === 'forest' ? Math.abs(p.position.x) < 122 && p.position.z > -137 && p.position.z < 79 : this.inDistrict ? Math.abs(p.position.x) <= 151 && p.position.z >= -105 && p.position.z <= 201
        : Math.abs(p.position.x) < 7.7 && p.position.z > -5.6 && p.position.z < 17.2;
      if(this.state.phase==='forest'&&(!Number.isFinite(world.surfaceHeight(p.position.x,p.position.z,p.position.y+.2))||(p.position.x>100&&this.state.forest!.bridgeProgress<4))){this.setPose({x:72,y:0,z:-90});this.forest.restoreRabbit(s.controller.body.position);return;}
      const restoredPosition=['forest','store'].includes(this.state.phase)&&p.position.y>0?{...p.position,y:world.surfaceHeight(p.position.x,p.position.z,p.position.y+.2)}:p.position;
      if(this.state.phase==='lab'&&!world.canOccupy(restoredPosition)&&world.canOccupy(restoredPosition,.32,.9))s.controller.body.height=.9;
      if (inBounds && world.canOccupy(restoredPosition,.32,this.state.phase==='lab'?s.controller.body.height:1.78)) this.setPose(restoredPosition, p.yaw, p.pitch);
      if(this.state.phase==='forest')this.forest.restoreRabbit(s.controller.body.position);
      if(this.state.phase==='store')this.store.restoreFollowers();
      if(this.state.phase==='lab')this.lab!.restoreFollowers();
    }
  }
  interact(): boolean {
    if (this.cinematic) return false;
    const camera = this.systems.camera;
    if(this.state.phase==='lab')return this.lab!.interact(camera);
    if(this.state.phase==='store')return this.store.interact(camera);
    if (this.state.phase === 'forest') {
      if (this.nearCompanion()) return this.forest.talkCompanion();
      const handled=this.forest.interact(camera);
      if (this.cinematic) this.systems.controller.setControlLocked(true);
      return handled;
    }
    if (this.state.phase !== 'apartment') return false;
    const f = this.state.forest!;
    if (!f.intro && this.nearCompanion()) return this.startIntro();
    const a = this.apartment;
    const target = a.target(camera);
    if (target) { const result = target.action(); if (result) this.save(); return true; }
    const door = a.doors.target(camera);
    if (door) {
      if (!door.definition.locked && !this.systems.audio.doorBusy && a.doors.interact(camera) === 'opened') this.systems.audio.playDoor();
      this.save(); return true;
    }
    const id = a.items.pickup(camera);
    if (id) { this.campaign.collect(id); this.save(); return true; }
    return false;
  }
  private startIntro(){
    const f=this.state.forest!;if(f.intro||this.dialogue.active)return false;
    this.systems.controller.setControlLocked(true);this.systems.audio.setNarrating(true);
    return this.dialogue.startRecorded('Друн',INTRO_SEGMENTS,this.introAudio,()=>{
      f.intro=true;f.introTime=0;f.companion='toLift';this.systems.audio.setNarrating(false);
      this.apartment.liftCalled=true;this.apartment.doors.openById('apt-living');this.apartment.doors.setLocked('apt-exit',false);this.apartment.doors.openById('apt-exit');
      this.companionPath=new ScriptedPath([[-3,0,.6],[-3,0,3.4],[0,0,4.2],[0,0,8.5],[.7,0,12.5],[.75,0,15.8]],this.apartment.world);
      this.save();
    },f.introTime);
  }
  private nearCompanion() {
    const camera=this.systems.camera,point=this.companion.root.position.clone().add(new THREE.Vector3(0,1.4,0)),direction=new THREE.Vector3();camera.getWorldDirection(direction);
    return camera.position.distanceTo(point)<2.6 && point.clone().sub(camera.position).dot(direction)>0 && new THREE.Ray(camera.position,direction).distanceToPoint(point)<.65 && this.systems.controller.world.hasLineOfSight(camera.position,point);
  }
  get interaction(): string | null {
    if(this.state.phase==='lab')return this.lab!.interaction(this.systems.camera);
    if(this.state.phase==='store')return this.store.interaction(this.systems.camera);
    if (this.state.phase === 'forest') return this.nearCompanion() ? 'Поговорить · Друн' : this.forest.interaction(this.systems.camera);
    if (this.state.phase === 'apartment' && !this.state.forest?.intro && this.nearCompanion()) return 'Talk · Друн';
    if (this.state.phase !== 'apartment') return null;
    const a = this.apartment, c = this.systems.camera;
    const trigger = a.target(c); if (trigger) return trigger.label;
    const door = a.doors.target(c); if (door) return door.definition.locked ? !this.state.forest?.intro ? 'Сначала поговорить с Друном' : 'Сначала собрать снаряжение · 4 предмета' : `Открыть · ${door.definition.label}`;
    const item = a.items.targetName(c); return item ? `Подобрать · ${this.systems.inventory.definitions[item].name}` : null;
  }
  update(dt: number, active: boolean) {
    const s = this.systems;
    if (active && (this.state.phase !== 'train' || this.state.elapsed >= T.crash || this.train.canAdvance)) this.campaign.update(dt);
    if (this.phase !== this.state.phase) { this.applyPhase(); this.save(); }
    const t = this.state.elapsed;
    if(active&&this.state.phase==='apartment'&&!this.state.forest!.intro&&!this.dialogue.active)this.startIntro();
    if(active&&this.dialogue.recorded)this.dialogue.resume();
    if (this.state.phase === 'train') this.train.update(t, s.camera, this.reducedMotion);
    else if (this.state.phase === 'awakening') {
      const lift = smooth(0.8, T.awakeningEnd, t);
      s.camera.position.set(APARTMENT_SPAWN.x + Math.sin(t * 1.2) * 0.025 * (1 - lift), 0.55 + lift * 1.09, APARTMENT_SPAWN.z);
      s.camera.rotation.set(-0.25 * (1 - lift) - 0.08 * lift, 0.25, 0.10 * (1 - lift));
    } else if (this.state.phase === 'elevator') {
      const arrived = t >= T.closing + T.travel - 0.25;
      if (arrived !== this.arriving) { this.arriving = arrived; s.controller.world = arrived ? s.world : this.apartment.world; s.flashlight.attach(this.scene); }
      this.apartment.elevator.setOpen(Math.max(0, 1 - t / T.closing));
      this.apartment.elevator.setDisplay(t < T.closing ? '—' : '···');
      if (this.state.destination === 'forest') {
        this.forest.arrival.setOpen(Math.max(0,(t-T.closing-T.travel)/T.opening));
        this.setPose(arrived ? {x:0,y:0,z:46.6} : {x:0,y:0,z:15.65});
        if (arrived) { s.controller.world=this.forest.world; this.forest.scene.add(this.companion.root); this.companion.root.position.set(.75,0,46.5); }
        else this.companion.root.position.set(.75,0,15.8);
      } else {
        const d = this.campaign.destination!, arrival = this.arrivals.cabins.get(d.id)!;
        arrival.setOpen(Math.max(0, (t - T.closing - T.travel) / T.opening));
        this.setPose(arrived ? d : { x: 0, y: 0, z: 15.65 });
        if (d.floor === 1 && arrived) s.doors.openById(`${d.building}-Подъезд-0`);
      }
      if (t > T.closing && t < T.closing + T.travel && !this.reducedMotion) s.camera.position.y += Math.sin(t * 35) * 0.007;
    }
    if(this.state.phase==='forest'&&this.state.forest!.completed){this.campaign.setPhase('store');this.applyPhase();if(active)this.store.enter();this.save();}
    if(this.state.phase==='store'&&this.state.store!.completed){this.campaign.setPhase('lab');this.applyPhase();if(active)this.lab!.enter();this.save();}
    this.prepareDruun(dt,active);
    if(this.state.phase==='lab')this.lab!.update(dt,active,s.camera);
    else if(this.state.phase==='store')this.store.update(dt,active,s.camera);
    else if (this.state.phase === 'forest') {
      this.forest.update(dt,active,s.camera,this.companion,this.battery.owned && this.battery.enabled,s.controller.keys.has('KeyW'));
      if (this.state.forest!.arrival < 7) { const t=this.state.forest!.arrival; this.setPose({x:0,y:0,z:46.6-Math.min(5,t)*.9}); }
      if (this.state.forest!.departure > 0) { this.setPose({x:0,y:0,z:-75.4}); if (!this.reducedMotion && this.state.forest!.departure>1.8 && !this.state.forest!.completed) s.camera.position.y+=Math.sin(this.state.forest!.departure*32)*.01; }
    } else if (this.state.phase !== 'train' && this.state.phase !== 'chapter1') {
      if (active) this.dialogue.update(dt);
      if(this.dialogue.recorded)this.state.forest!.introTime=this.introAudio.currentTime;
      const f=this.state.forest!;
      if (f.companion === 'toLift' && this.companionPath) {
        if (this.companionPath.update(this.companion.root.position,2.8,active?dt:0)) {
          f.companion='waiting'; this.companionPath=undefined; this.save();
        }
        s.camera.lookAt(this.companion.root.position.clone().add(new THREE.Vector3(0,1.4,0)));
        s.controller.yaw=s.camera.rotation.y; s.controller.pitch=s.camera.rotation.x;
      }
      f.companionPosition=this.companion.root.position.toArray() as [number,number,number];
      this.companion.update(s.camera,f.companion === 'toLift'?1:0,active);
    }
    if(this.state.phase!=='forest'&&this.state.phase!=='store'&&this.state.phase!=='lab'){s.stats.actionCostsEnabled=false;s.stats.recoveryMultiplier=1;}
    if (!s.bus.physics.occupied && s.controller.inputEnabled === this.cinematic) s.controller.setControlLocked(this.cinematic);
    if (this.apartment.update(active ? dt : 0, s.camera, s.controller.body.position)) s.flashlight.light.shadow.needsUpdate = true;
    if (active && !this.cinematic) this.battery.update(dt);
    s.flashlight.setEnabled((!this.cinematic || (this.state.phase==='store'&&!!this.store.creatures.grab)) && !(this.state.phase === 'forest' && this.forest.flickering) && this.battery.owned && this.battery.enabled);
    if (!this.inDistrict) this.scene.traverse(o => { if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) configureRadialFog(m); });
    if (active) { this.timer += dt; if (this.timer >= 1) { this.timer = 0; this.save(); } }
  }
  reset() { this.started = false; this.campaign.reset(); window.location.reload(); }
  private prepareDruun(dt:number,active:boolean){
    const phase=this.state.phase,f=this.state.forest!,store=this.state.store!,lab=this.state.lab!,s=this.systems;
    let ride:DruunRide|undefined;
    const inside=(lift:Elevator)=>lift.contains(s.controller.body.position)&&lift.contains(this.companion.root.position);
    if(phase==='elevator'&&this.state.destination==='forest'&&this.state.elapsed>=T.closing&&this.state.elapsed<T.closing+T.travel)
      ride={id:'apartment-forest',elapsed:this.state.elapsed-T.closing,remaining:T.closing+T.travel-this.state.elapsed,bothInside:inside(this.apartment.elevator)};
    if(phase==='forest'&&f.departure>=1.8&&!f.completed)
      ride={id:'forest-store',elapsed:f.departure-1.8,remaining:6-f.departure,bothInside:inside(this.forest.freight)};
    if(phase==='store'&&store.departure>=1.5&&!store.completed)
      ride={id:'store-lab',elapsed:store.departure-1.5,remaining:6-store.departure,bothInside:inside(this.store.exit)};
    const enemies=phase==='lab'?this.lab!.spiders.active:phase==='store'?store.enemies:phase==='forest'?f.enemies:[];
    const p=s.controller.body.position;
    const nearbyEnemies=enemies.filter(e=>e.hp>0&&Math.abs((e.y??0)-p.y)<3&&Math.hypot(e.x-p.x,e.z-p.z)<14);
    const from=this.companion.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,1.3,0));
    const nearby=from.distanceTo(s.camera.position)<=6&&s.controller.world.hasLineOfSight(s.camera.position,from);
    const activity=s.controller.activityVersion!==this.lastActivity||s.controller.keys.size>0||s.controller.actionButtons.size>0;
    this.lastActivity=s.controller.activityVersion;
    const free=['apartment','forest','store','lab'].includes(phase)&&!this.cinematic&&
      (phase!=='lab'||lab.stage==='ground')&&(phase!=='store'||store.paTime<=0&&!(store.flags.includes('gen-failed')&&!store.flags.includes('repaired')));
    this.companion.expressions?.prepare(dt,{active,free,boarding:phase==='lab'&&lab.stage==='boarding',voiceBusy:s.audio.otherVoiceBusy,
      nearby,activity,ride,danger:nearbyEnemies.length>0,imminent:nearbyEnemies.some(e=>Math.hypot(e.x-from.x,e.z-from.z)<3.5)},s.controller.world,s.camera);
  }
  dispose() { this.save(); this.disposed = true; window.removeEventListener('pagehide', this.pagehide); this.mediaDisconnect?.();this.fearDisconnect?.();this.introDisconnect?.();this.dialogue.cancel();this.introAudio.removeAttribute('src');this.introAudio.load(); this.lab?.dispose();this.train.dispose(); this.apartment.dispose(); this.store.dispose(); this.companion.expressions?.dispose();this.companion.dispose(); this.forest.dispose(); }
}
