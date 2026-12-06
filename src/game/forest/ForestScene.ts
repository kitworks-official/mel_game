import {CompanionLocomotion,CompanionAssist} from '../campaign/CompanionBehaviour';
import {randomSeed} from '../textures';
import {inRabbitHome,rabbitHomePoint,rabbitReturnPoint,supportedRabbitPoint,RABBIT_HOME_POINTS} from './RabbitHabitat';
import {SWEET_ROOT_SLOT} from './GreenhouseLayout';
import {RabbitLocomotion} from './RabbitLocomotion';
import {questEntries,trackedEntry,selectQuest,navigationGoal} from './ForestQuestLog';
import {ForestNavigation} from './ForestNavigation';
import {CHASM} from './RavineGeometry';
import {revealMap,mapStatus,unlockForestMap} from './ForestMap';
import {ForestJourney,mainPreparation} from './ForestJourney';
import {CollisionNavigator} from '../campaign/CollisionNavigator';
import {canHearRabbitClue,tameRabbit,feedPet,tickPet,PET_CONFIG} from './ForestPet';
import {ForestExpansion} from './ForestExpansion';
import {FOREST_REWARDS,cancelUnfinishedChallenges,grantForestReward,reconcileForestRewards,brewInfusion,useInfusion,forestJournal,type RewardId,type RewardNotice} from './ForestRewards';
import { steamMaterial } from './SteamMaterial';
import { Achievements } from './Achievements';
import { RestSequence, REST_CONFIG } from './RestSequence';
import { BillboardCollectible } from './BillboardCollectible';
import { BuriedCache, CACHE_POSITION, CACHE_DIG_SECONDS } from './BuriedCache';
import { IndustrialCabinet } from './ForestModels';
import { BillboardSystem } from '../BillboardSystem';
import { ItemSystem } from '../ItemSystem';
import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { FOREST_ASSETS as A, ASSETS } from '../assets';
import { createForestGeometry } from './ForestLayout';
import { ForestQuest, FOREST_CONFIG as C, DOD_RUMORS, type ForestSave, type Mushroom } from './ForestState';
import { Elevator } from '../campaign/Elevator';
import { DoorSystem } from '../district/DoorSystem';
import { VideoCharacter, ScriptedPath } from '../campaign/VideoCharacter';
import { DialogueSequence } from '../campaign/DialogueSequence';
import { InteractionTrigger } from '../campaign/InteractionTrigger';
import { FogCombat } from './FogCombat';
import type { PlayerStats } from '../PlayerStats';
import type { Inventory } from '../Inventory';
import type { FlashlightBattery } from '../FlashlightBattery';
import type { AudioManager } from '../AudioManager';
interface Options { stats:PlayerStats; inventory:Inventory; battery:FlashlightBattery; audio:AudioManager; save:()=>void; recover:()=>void }
interface Pickup { id:string; mesh:THREE.Object3D; trigger:InteractionTrigger; available:()=>boolean }
export class ForestScene {
  readonly navigation:ForestNavigation;private questTimer=0;questNotice:{title:string;text:string}|null=null;private questNoticeTime=0;
  get objective(){const q=trackedEntry(this.s);return this.s.completed?this.quest.objective:q?`${q.title} · ${q.objective}`:'J — журнал заданий · отслеживание выключено';}
  get quests(){return questEntries(this.s);}
  trackQuest(id:string|null){const ok=selectQuest(this.s,id);if(ok){this.options.save();this.navigation.update(0,this.player,navigationGoal(this.s),this.s.secrets.join('|')+this.s.bridgeProgress,true);}return ok;}
  private reconcileQuests(quiet=false){const entries=this.quests,updates:{title:string;text:string}[]=[];let changed=false;if(this.s.trackedQuest&&!entries.some(e=>e.id===this.s.trackedQuest&&!e.done)){this.s.trackedQuest=null;changed=true;}for(const q of entries){const key=q.id+':'+q.steps.map(s=>s.done?1:0).join('')+':'+q.objective;if(!this.s.questSeen.includes(key)){this.s.questSeen.push(key);changed=true;if(!quiet){updates.push({title:q.done?'Завершено: '+q.title:'Обновлено: '+q.title,text:q.objective});}}}if(updates.length){this.questNotice=updates.length===1?updates[0]:{title:`Обновлены задания: ${updates.length}`,text:updates.map(u=>u.title).join(' · ')};this.questNoticeTime=7;}this.s.questSeen=this.s.questSeen.slice(-160);if(changed&&!quiet)this.options.save();}
  readonly journey:ForestJourney;private petNavigator:CollisionNavigator;private petCooldown=8;private petRetreat=0;
  readonly expansion:ForestExpansion;
  private rewards:RewardNotice[]=[];private rewardTime=0;
  get rewardNotice(){return this.achievements.notification?null:this.rewards[0]??null;}
  get journal(){return [`ЦЕЛЬ · ${this.quest.objective}`,...forestJournal(this.s)];}
  minimap(yaw:number){return mapStatus(this.s,this.player.x,this.player.z,yaw);}
  private reward(id:RewardId){if(!grantForestReward(this.s,id))return false;this.enqueueReward(id);return true;}
  private enqueueReward(id:RewardId){const r=FOREST_REWARDS[id];this.rewards.push({id,title:r.title,description:r.description});if(this.rewards.length===1)this.rewardTime=6;}
  private syncRewards(notify=true){const earned=reconcileForestRewards(this.s);if(notify)earned.forEach(id=>this.enqueueReward(id));this.options.inventory.supplyMultiplier=this.s.secrets.includes('reward-pouch')?1.2:1;this.options.battery.efficiency=this.s.secrets.includes('reward-battery')?.8:1;if(notify&&earned.length)this.options.save();}
  useSupply(kind:'chequshka'|'infusion'){
    const stats=this.options.stats;let used=false;
    if(kind==='chequshka'&&this.s.chequshki>0){this.s.chequshki--;stats.activateSecondChance();used=true;}
    if(kind==='infusion')used=useInfusion(this.s,stats.health,stats.stamina,n=>stats.heal(n),n=>stats.restoreStamina(n));
    if(used){this.message(kind==='infusion'?'Настой · +25 HP / +30 сил':'Второй шанс · +50 HP · регенерация 15 с · расход сил −50% на 30 с');this.options.save();}return used;
  }
  readonly rest=new RestSequence();readonly achievements:Achievements;
  readonly collectibles:BillboardCollectible[]=[];
  readonly cache:BuriedCache;readonly towerPanel:IndustrialCabinet;readonly freightPanel:IndustrialCabinet;
  readonly billboards:BillboardSystem;readonly items:ItemSystem;
  private assetReady:Promise<void>[]=[];
  private updateVegetation:(camera:THREE.Camera)=>void;
  private camera?:THREE.Camera;
  readonly scene=new THREE.Scene(); readonly world=new CollisionWorld(); readonly quest:ForestQuest;
  readonly arrival:Elevator; readonly freight:Elevator; readonly doors:DoorSystem;
  readonly dod:VideoCharacter; readonly combat:FogCombat;
  readonly dialogue=new DialogueSequence(); readonly pickups:Pickup[]=[];
  readonly triggers:InteractionTrigger[]=[]; readonly ready:Promise<void>;
  readonly rabbit=new THREE.Group(); readonly warmLights:THREE.PointLight[]=[];
  readonly steam:THREE.InstancedMesh; readonly trees:number;
  private arrivalGate:ReturnType<CollisionWorld['addBox']>;
  private rabbitVoice=new Audio(A.rabbitVoice);
  private rumorAudio= A.rumors.map(url=>{const a=new Audio(url);a.preload='auto';return a;});
  private mediaDisconnects:(()=>void)[]=[]; private connected=false;
  private rumor=-1; private rumorStarted=false; private rumorFailed=false; warning='';
  private player=new THREE.Vector3();private companionPath?:ScriptedPath;
  private pickupFlicker=0;
  get flickering(){return this.pickupFlicker>0 && Math.floor(this.pickupFlicker*18)%2===0;}
  private druunMotion=new CompanionLocomotion();private druunAssist=new CompanionAssist();
  private clock=0;private restCooldown=0;private hint='';private hintTime=0;
  private rabbitLocomotion=new RabbitLocomotion();
  private rabbitPath?:ScriptedPath;private rabbitRoute='';
  private homeRandom=randomSeed(341);private homePause=1;private homeTarget?:THREE.Vector3;private rabbitStuck=0;private petStuck=0;
  private bam=new Audio(ASSETS.druun);private bamPlayed=false;
  private pickupMaterial=new THREE.MeshStandardMaterial({color:'#8ca28d',roughness:.8});
  private iconTextures = new Map<string,THREE.Texture>();
  constructor(readonly s:ForestSave, readonly options:Options){
    this.petNavigator=new CollisionNavigator(this.world,.24,.8);this.quest=new ForestQuest(s);this.navigation=new ForestNavigation(this.scene,this.world);this.scene.name='Лес Бурмалды';this.scene.background=new THREE.Color('#17241f');this.scene.fog=new THREE.FogExp2('#263c32',.028);
    this.scene.add(new THREE.HemisphereLight('#9cb5a8','#334437',1.1));const moon=new THREE.DirectionalLight('#afc5bd',1.4);moon.position.set(-20,35,10);this.scene.add(moon);
    const geometry=createForestGeometry(this.scene,this.world);this.trees=geometry.trees;this.updateVegetation=geometry.updateVegetation;
    let storage:Storage|undefined;try{storage=window.localStorage;}catch{/* optional history */}
    this.achievements=new Achievements(storage,s.secrets);
    this.journey=new ForestJourney(this.scene,this.world,geometry.palette);this.expansion=new ForestExpansion(this.scene,this.world,geometry.palette);
    this.cache=new BuriedCache(this.scene,geometry.palette);
    this.towerPanel=new IndustrialCabinet(this.scene,37,-32,geometry.palette);this.towerPanel.restore(s.panel);
    this.freightPanel=new IndustrialCabinet(this.scene,3.8,-72,geometry.palette,true);this.freightPanel.restore(s.installed);
    this.billboards=new BillboardSystem(this.scene);this.items=new ItemSystem(this.billboards,this.world,options.inventory,ASSETS.items,[
      {id:'meat',key:'forest-shed-meat',position:[-29.35,.57,-9]},
      {id:'vkusnost',key:'forest-shed-vkusnost',position:[-29.35,1.27,-10.8]},
    ]);
    this.assetReady.push(this.items.ready);

    this.arrival=new Elevator(this.scene,this.world,0,0,45,'ЛЕС БУРМАЛДЫ',geometry.materials);this.arrival.setOpen(1);
    // Invisible only after cabin has physically closed. An empty shaft cannot be entered.
    this.arrivalGate=this.world.addBox(0,1.5,45,3,3,.2,'departed arrival lift');this.arrivalGate.enabled=false;
    this.freight=new Elevator(this.scene,this.world,0,0,-77,'●',geometry.materials,false,1);
    this.doors=new DoorSystem(this.scene,this.world);this.doors.add({id:'forest-shed',label:'Дедова бытовка',x:-26,y:0,z:-6,width:2.8,height:2.7,locked:!s.key});
    if(s.shed)this.doors.openById('forest-shed');
    this.dod=new VideoCharacter('Дод',[{url:A.dod,width:1.45,height:2.58,center:1.3,muted:true}]);this.dod.root.position.set(4.8,0,-1);this.scene.add(this.dod.root);
    for(const x of [-4,4]){const l=new THREE.PointLight('#ffc787',0,15,2);l.position.set(x,2.8,0);this.scene.add(l);this.warmLights.push(l);}
    const steam=steamMaterial();
    this.steam=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1,.75),steam,24);this.scene.add(this.steam);
    this.combat=new FogCombat(this.scene,this.world,s,this.quest,n=>{if(!this.inSafeZone){options.stats.damage(n);if(options.stats.health<=0)this.recover();}},()=>options.audio.playCombat('crowbar'),geometry.palette);
    this.combat.strikeWorld=camera=>this.strikeWorld(camera);this.combat.spendEnergy=n=>this.options.stats.spendStamina(n);
    this.rabbit.position.fromArray(s.rabbitPosition);this.restoreRabbit();this.scene.add(this.rabbit);
    const loader=new THREE.TextureLoader();
    const rabbitReady=loader.loadAsync(A.rabbit).then(t=>{t.colorSpace=THREE.SRGBColorSpace;const ratio=t.image.width/t.image.height;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.25*ratio,1.25),new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.1,side:THREE.DoubleSide}));mesh.position.y=.65;this.rabbit.add(mesh);});
    const iconReady=Promise.all([rabbitReady,...(['ordinary','golden','universal','chequshka'] as const).map(k=>loader.loadAsync(A[k]).then(t=>{t.colorSpace=THREE.SRGBColorSpace;this.iconTextures.set(k,t);}))]).then(()=>{});
    this.buildPickups(); this.buildInteractions();this.buildExpansionInteractions();this.buildJourneyInteractions();this.ready=Promise.all([iconReady,...this.assetReady]).then(()=>{});
    this.bam.preload='none';this.bam.volume=.35;this.syncRewards(false);this.expansion.update(s);this.journey.update(s);this.reconcileQuests(true);
  }
  get inSafeZone(){return Math.abs(this.player.x)<9&&Math.abs(this.player.z)<10;}
  get cinematic(){return this.rest.active||this.dialogue.active||(this.s.arrival<7)||this.s.departure>0;}
  get subtitle(){return this.dialogue.active?{speaker:this.dialogue.speaker,text:this.dialogue.text}:null;}
  get notice(){return this.combat.feedbackTime>0?this.combat.feedback:this.hintTime>0?this.hint:'';}
  get status(){const s=this.s,e=s.effect;return `${s.crowbar?(s.equipped?'[3] Монтировка ✓':'[3] Монтировка'):'Монтировка —'} · [7] Чекушка ×${s.chequshki} · [8] Настой ×${s.infusions}${e?` · Эффект ${Math.ceil(e.remaining)}с`:''} · J журнал`;}
  message(text:string){this.hint=text;this.hintTime=4;}
  enterGesture(){if(!this.connected){this.mediaDisconnects.push(this.options.audio.connectMedia(this.rabbitVoice,.33),...this.rumorAudio.map((a,i)=>this.options.audio.connectMedia(a,[.32,.35,.4][i])),this.options.audio.connectMedia(this.bam,.6));this.connected=true;}}
  pause(){if(this.dialogue.recorded&&!this.s.rabbitClue)this.s.rabbitClueTime=this.rabbitVoice.currentTime;if(this.camera)this.rest.interrupt(this.camera);this.options.audio.setResting(false);this.dod.pause();this.dialogue.pause();this.rumorAudio.forEach(a=>a.pause());this.bam.pause();this.options.audio.setNarrating(false);}
  private pickup(id:string,label:string,x:number,z:number,kind:string,apply:()=>void,available=()=>true,y=.3){
    let mesh:THREE.Object3D;
    if(['ordinary','golden','universal'].includes(kind)){
      const billboard=new BillboardCollectible(A[kind as Mushroom],kind==='universal'?.5:.85,.14);this.collectibles.push(billboard);this.assetReady.push(billboard.ready);mesh=billboard.root;
    }else if(kind==='meat'||kind==='vkusnost'){
      const billboard=new BillboardCollectible(ASSETS.items[kind],.44,0);this.collectibles.push(billboard);this.assetReady.push(billboard.ready);mesh=billboard.root;
    }else if(kind==='wood'){
      const group=new THREE.Group();for(let i=0;i<5;i++){const log=new THREE.Mesh(new THREE.CylinderGeometry(.07,.085,.8,7),this.towerPanel.palette.material('bark',.5));log.rotation.z=Math.PI/2;log.position.set(0,(i%2)*.13,Math.floor(i/2)*.14);group.add(log);}mesh=group;
    }else if(['button','fuse','battery','water'].includes(kind)){
      const group=new THREE.Group();
      if(kind==='button'){
        const plate=new THREE.Mesh(new THREE.BoxGeometry(.25,.28,.055),new THREE.MeshStandardMaterial({color:'#8b928a',metalness:.7,roughness:.5}));group.add(plate);
        const button=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.045,12),new THREE.MeshStandardMaterial({color:'#b8b588',metalness:.65,roughness:.4}));button.rotation.x=Math.PI/2;button.position.z=.045;group.add(button);
      }else if(kind==='water'){
        const bucket=new THREE.Mesh(new THREE.CylinderGeometry(.19,.14,.4,12,1,true),this.pickupMaterial);group.add(bucket);
        const water=new THREE.Mesh(new THREE.CircleGeometry(.17,12),new THREE.MeshStandardMaterial({color:'#466f67',roughness:.25,metalness:.2}));water.rotation.x=-Math.PI/2;water.position.y=.12;group.add(water);
        const handle=new THREE.Mesh(new THREE.TorusGeometry(.18,.012,5,12,Math.PI),this.pickupMaterial);handle.position.y=.18;group.add(handle);
      }else{
        const cell=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.3,10),new THREE.MeshStandardMaterial({color:kind==='fuse'?'#d1d0b9':'#455b57',metalness:.25,roughness:.5}));group.add(cell);
        for(const sign of [-1,1]){const cap=new THREE.Mesh(new THREE.CylinderGeometry(.069,.069,.05,10),new THREE.MeshStandardMaterial({color:'#a1ada7',metalness:.85,roughness:.35}));cap.position.y=sign*.145;group.add(cap);}
      }mesh=group;
    }else if(kind==='chequshka'){
      const texture=new THREE.TextureLoader().load(A.chequshka,t=>{mesh.scale.set(.55*t.image.width/t.image.height,.55,1);});texture.colorSpace=THREE.SRGBColorSpace;mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true}));mesh.scale.set(.4,.55,1);
    }else if(kind==='belt'){mesh=new THREE.Mesh(new THREE.TorusGeometry(.23,.04,6,18),new THREE.MeshStandardMaterial({color:'#2f3328',roughness:1}));
    }else if(kind==='root'){const plant=new THREE.Group(),root=new THREE.Mesh(new THREE.CylinderGeometry(.04,.13,.55,7),new THREE.MeshStandardMaterial({color:'#c4a778'}));root.rotation.z=.22;plant.add(root);for(const side of [-1,1]){const leaf=new THREE.Mesh(new THREE.SphereGeometry(.15,6,4),new THREE.MeshStandardMaterial({color:'#76904f'}));leaf.scale.set(1,.18,2.2);leaf.position.set(side*.1,.3,0);leaf.rotation.z=side*.5;plant.add(leaf);}mesh=plant;
    }else if(kind==='crowbar'){
      mesh=this.combat.weapon.clone(true);mesh.scale.setScalar(1.5);mesh.rotation.z=Math.PI/2;
    }else { mesh=new THREE.Mesh(new THREE.BoxGeometry(kind==='button'?.26:.35,kind==='fuse'?.4:.5,.28),this.pickupMaterial); }
    mesh.position.set(x,['ordinary','golden','universal'].includes(kind)?0:kind==='wood'?.08:y,z);mesh.name=label;mesh.userData.collectibleKind=kind;this.scene.add(mesh);
    const point=new THREE.Vector3(x,y+.25,z), trigger=new InteractionTrigger(point,`Подобрать · ${label}`,()=>{
      const result=this.quest.collect(id,apply);if(result){if(id.startsWith('cache-')&&!this.s.secrets.includes('cache'))this.discover('cache');mesh.visible=false;this.message(label);this.options.save();}return result;
    },()=>!this.s.collected.includes(id)&&available(),id==='courier-order'?1.4:2.5,.65);
    this.pickups.push({id,mesh,trigger,available});
  }
  private mushroom(id:string,type:Mushroom,x:number,z:number,available=()=>true){this.pickup(id,type==='ordinary'?'Обычная Шляпность':type==='golden'?'Золотая Шляпность':'Вселенусная Шляпность',x,z,type,()=>{this.s.mushrooms[type]++;if(!this.s.varieties.includes(type))this.s.varieties.push(type);if(this.s.varieties.length===3&&!this.s.secrets.includes('collection')){this.s.secrets.push('collection');this.message('Коллекция Шляпностей · рецепт настоя доступен у скамьи');}},()=>available()&&(type==='ordinary'||this.s.crowbar));}
  private buildPickups(){const s=this.s;
    for(const [i,x,z] of [[0,-11,16],[1,13,13],[2,-15,-10]])this.pickup(`wood-${i}`,'Охапка дров',x,z,'wood',()=>s.wood++);
    this.pickup('water','Вода',5,12,'water',()=>s.water=true);
    this.pickup('button','Кнопка вызова',-40,-44,'button',()=>s.button=true,()=>s.crowbar&&s.secrets.includes('pump-running')&&s.enemies.some(e=>e.id==='lowland'&&e.hp<=0));
    this.pickup('fuse','Предохранитель',36.9,-31.6,'fuse',()=>s.fuse=true,()=>s.panel&&(s.secrets.includes('legacy-components')||['tower','tower-mixed'].every(id=>s.enemies.some(e=>e.id===id&&e.hp<=0))),.95);
    this.pickup('crowbar','Монтировка · 3 — экипировать · ЛКМ — удар',-25,-11,'crowbar',()=>{s.crowbar=true;s.equipped=true;this.pickupFlicker=.55;},()=>s.shed,.65);
    [[2,28],[-8,16],[12,9],[-16,-19],[-39,-29],[25,-21]].forEach(([x,z],i)=>this.mushroom(`ordinary-${i}`,'ordinary',x,z));
    this.mushroom('cache-ordinary-1','ordinary',-21.3,19,()=>s.friendly&&s.cacheDig>=CACHE_DIG_SECONDS);this.mushroom('cache-ordinary-2','ordinary',-20.7,19.4,()=>s.friendly&&s.cacheDig>=CACHE_DIG_SECONDS);
    this.pickup('cache-battery','Запасная батарейка',-21,19,'battery',()=>this.options.battery.spares++,()=>s.friendly&&s.cacheDig>=CACHE_DIG_SECONDS);
    this.mushroom('golden-path','golden',23,-55);this.mushroom('golden-final','golden',2,-64,()=>this.quest.both);
    this.mushroom('golden-farewell','golden',.6,-75,()=>s.friendly&&this.defenseDone);
    this.mushroom('universal-hidden','universal',-48,-40);this.mushroom('universal-secret','universal',49,20);
    this.pickup('chequshka-1','Чекушка',2,32,'chequshka',()=>s.chequshki++);this.pickup('chequshka-2','Чекушка',46,19,'chequshka',()=>s.chequshki++);
    this.pickup('branches','Веник для Дода',55,12,'wood',()=>{s.secrets.push('branches');},()=>s.rested);
    this.pickup('strange-supplies','Припасы на странной поляне',46,17,'wood',()=>{this.options.battery.spares++;s.mushrooms.ordinary++;s.secrets.push('strange');},()=>s.firstFog);
  }
  private add(point:number[],label:string,action:()=>boolean,enabled=()=>true,range=2.6){this.triggers.push(new InteractionTrigger(new THREE.Vector3(...point as [number,number,number]),label,()=>{const r=action();if(r)this.options.save();return r;},enabled,range,.85));}
  private buildInteractions(){const s=this.s;
    this.add([4.8,1.3,-.8],'Поговорить · Дод',()=>{
      s.metDod=true;if(unlockForestMap(s))this.options.save();
      if(s.secrets.includes('branches')&&!s.secrets.includes('branches-delivered')){this.reward('hammam');this.message('Веник передан Доду · отдых усилен');return true;}
      if(s.collected.includes('courier-order')&&!s.secrets.includes('order-returned')){s.secrets.push('order-returned');this.syncRewards();return true;}
      if(canHearRabbitClue(s)){this.options.audio.setNarrating(true);return this.dialogue.startRecorded('Дод',['Дод рассказывает о Зайце Бурмалдаеце.','Подсказка: Сладкий корешок растёт в заброшенной теплице.','Принесите корешок зайцу. Тайник искать не обязательно.'],this.rabbitVoice,()=>{s.rabbitClue=true;s.rabbitClueTime=0;this.options.audio.setNarrating(false);this.options.save();},s.rabbitClueTime);}
      if(!s.heated){this.dialogue.start('Хаммам',['Для отдыха нужно прогреть хаммам: три охапки дров и вода.'],5,()=>this.options.save());return true;}
      if(!s.rested){this.message('Сначала отдохните у прогретой печи');return false;}
      if(!s.key){this.dialogue.start('Задание',['За оврагом — грузовой лифт. Не хватает кнопки вызова и предохранителя. Ключ Дода открывает старую бытовку.'],8,()=>{s.key=true;this.doors.setLocked('forest-shed',false);this.options.save();});return true;}
      const index=[0,1,2].find(i=>!s.rumors.includes(i));if(index===undefined){this.message('Все три байки уже услышаны');return false;}
      this.rumor=index;this.rumorStarted=false;this.rumorFailed=false;const duration=[8.83,9.823,8.334][index];
      this.dialogue.start('Дод',[DOD_RUMORS[index]],duration,()=>{s.rumors.push(index);this.rumorAudio[index].pause();this.rumor=-1;this.options.audio.setNarrating(false);this.options.save();});return true;
    });
    this.add([-3,1,-3.4],'Разжечь печь · 3 дров + вода',()=>{if(!this.quest.heat()){this.message('Нужны три охапки дров и вода');return false;}return true;},()=>!s.heated);
    this.add([-3,1,-3.4],'Бурмалдить · отдых',()=>{if(this.restCooldown>0){this.message('Отдых восстанавливается');return false;}if(!this.camera)return false;return this.rest.start(this.camera,s.secrets.includes('branches-delivered'));},()=>s.heated);
    this.add([-4.7,1,-1.7],'Бурмалдить · отдых на скамье',()=>this.restCooldown<=0&&!!this.camera&&this.rest.start(this.camera,s.secrets.includes('branches-delivered')),()=>s.heated);

    this.add([3.8,1.5,-71.5],'Установить кнопку и предохранитель',()=>{s.installed=true;cancelUnfinishedChallenges(s);s.enemies.forEach(e=>e.hp=0);this.combat.resetTransient();s.waveGap=4;s.companion='panel';this.companionPath=undefined;return true;},()=>this.quest.both&&s.reunion&&s.companion==='panel'&&mainPreparation(s)&&!s.installed);
    this.add([1,1.4,-75.6],'Отправиться вместе с Друном · ●',()=>{if(!this.freight.contains(this.player)){this.message('Войдите в кабину');return false;}if(!this.freight.contains(new THREE.Vector3(...s.companionPosition))){this.message('Дождитесь Друна в кабине');return false;}s.departure=.01;s.companion='departed';return true;},()=>this.defenseDone&&!s.completed,3);
  }
  private buildExpansionInteractions(){const s=this.s;
    for(let i=0;i<3;i++)this.add([-31+i*2,1.4,-27.3],`Вентиль ${i+1} · подача / перекрыть`,()=>{s.pumpValves[i]=!s.pumpValves[i];this.message(`Вентиль ${i+1}: ${s.pumpValves[i]?'открыт':'закрыт'}`);return true;},()=>!s.secrets.includes('pump-running'));
    this.triggers.push(new InteractionTrigger(this.expansion.pumpStarter.root.position,'Запустить насос · крайние трубы подают, средняя сливает',()=>{if(!s.secrets.includes('pump-belt')){this.message('Нужен ремень из секции снабжения теплицы');return false;}if(!s.pumpValves[0]||s.pumpValves[1]||!s.pumpValves[2]){this.message('Нет давления · откройте крайние трубы, перекройте слив');return false;}s.secrets.push('pump-running');this.syncRewards();this.message('Вода уходит · сухой сервисный переход у низины открыт');return true;},()=>!s.secrets.includes('pump-running'),2.6,.2,this.expansion.pumpStarter.root));

    this.add([25.4,1.1,-29],'Подключить кабель · перемотать аккумулятор',()=>{s.secrets.push('cable-connected');this.syncRewards();return true;},()=>s.cartProgress>=5&&!s.secrets.includes('cable-connected'));
    this.pickup('courier-order','Потерянный заказ · вернуть Доду',-12,-42,'button',()=>this.message('Посылка найдена · верните Доду в хаммаме'),()=>s.crowbar&&s.secrets.includes('order-open'),2);

    this.add([51,1,-23],'Начать испытание Фоговой поляны · два фога',()=>{s.secrets.push('clearing-started');this.combat.spawn('clearing-pursuer',48,-30);this.combat.spawn('clearing-mixed',54,-33);return true;},()=>s.firstFog&&!s.installed&&!s.secrets.includes('clearing-started'));
    this.add([-14,1,20],'Защитить подходы · две короткие встречи',()=>{s.secrets.push('approach-started');this.combat.spawn('approach-0',-17,17);return true;},()=>s.firstFog&&(s.button||s.fuse)&&!s.installed&&!s.secrets.includes('approach-started'));
    this.add([-.5,1.1,-4.7],'Приготовить настой · обычная + золотая / смола',()=>{const ok=brewInfusion(s);this.message(ok?'Настой готов · [8] выпить':'Нужен рецепт, обычная и золотая Шляпности (либо смола); максимум 2 настоя');return ok;},()=>s.heated&&s.secrets.includes('reward-recipe'));
    this.add([-32,1,-27],'Открыть нишу с повторяющимся номером',()=>this.reward('echo'),()=>s.secrets.includes('window')&&s.secrets.includes('bam')&&s.rumors.length>=2&&!s.secrets.includes('reward-echo')&&s.infusions<2);
    this.add([-29,.5,-24.4],'Осмотреть сухие следы в мокром лотке',()=>{s.secrets.push('dry-footprints');this.message('Сухие следы обрываются у самой воды · запись в журнале');return true;},()=>!s.secrets.includes('dry-footprints'));
    this.add([-31,1.3,-52],'Заглянуть в глухую трубу',()=>{s.secrets.push('pipe-mirror');this.message('В трубе отражается свет, хотя дальний конец заглушён · запись в журнале');return true;},()=>s.secrets.includes('reward-pump')&&!s.secrets.includes('pipe-mirror'));
    this.add([3.8,1.5,-71.5],'Сбросить защиту щитка · продолжить запуск',()=>{s.panelFault=false;s.secrets.push('panel-serviced');this.message('Защита сброшена · запуск продолжается');return true;},()=>s.installed&&s.panelFault);
    for(const [i,x,z]of [[0,1,4],[1,1.6,4],[2,2.2,4],[3,2.8,4]])this.pickup(`base-food-${i}`,i<2?'Запас базы · Вкусность':'Запас базы · мясо',x,z,i<2?'vkusnost':'meat',()=>this.options.inventory.collect(i<2?'vkusnost':'meat'),()=>s.secrets.includes('reward-base'),.55);
    this.pickup('marked-resin','Смола у заячьей отметки',-35,-30,'button',()=>s.resin++,()=>s.secrets.includes('reward-mark'),.3);
  }
  private toolTarget(camera:THREE.Camera){const s=this.s;if(!s.crowbar)return null;
    if(!s.secrets.includes('order-open')&&this.expansion.boards.target(camera,this.world))return {id:'boards',point:this.expansion.boards.point,label:`Хрупкие доски · ЛКМ монтировкой · ${s.orderBoardHits}/4`};
    const dir=new THREE.Vector3();camera.getWorldDirection(dir);for(const t of [{id:'panel',point:new THREE.Vector3(36.9,1.4,-31.3),label:'Защёлка щитка · ЛКМ монтировкой',enabled:s.secrets.includes('ravine-power')&&!s.panel},{id:'brake',point:new THREE.Vector3(19.4,.7,-29),label:'Заклинивший тормоз · ЛКМ монтировкой',enabled:!s.secrets.includes('cart-released')}])if(t.enabled&&camera.position.distanceTo(t.point)<2.9&&new THREE.Ray(camera.position,dir).distanceToPoint(t.point)<.4&&t.point.clone().sub(camera.position).dot(dir)>0&&this.world.hasLineOfSight(camera.position,t.point))return t;return null;
  }
  private strikeWorld(camera:THREE.Camera){const target=this.toolTarget(camera);if(!target)return false;if(target.id==='boards')this.expansion.boards.hit(this.s);if(target.id==='panel')this.s.panel=true;if(target.id==='brake')this.s.secrets.push('cart-released');this.options.audio.playCombat('crowbar');this.combat.vfx.burst(target.point,'dust');if(target.id==='boards'&&this.s.secrets.includes('order-open'))this.options.audio.playDoor();this.message(target.id==='boards'?(this.s.orderBoardHits>=4?'Доски сломаны · проход свободен':'Доски трескаются · продолжайте удары'):target.id==='panel'?'Защёлка сбита · щиток открывается':'Тормоз освобождён · толкайте W');this.options.save();return true;}
  private buildJourneyInteractions(){const s=this.s;
    for(let i=0;i<2;i++)this.add([-83,1.3,[-13,-24][i]+.12],`Полив секции ${i+1} · открыть`,()=>{s.secrets.push(`irrigation-${i}`);this.message('Вода пошла в грядки · проход к снабжению свободен');return true;},()=>!s.secrets.includes(`irrigation-${i}`));
    this.pickup('pump-belt','Приводной ремень насоса',-74,-26,'belt',()=>{s.secrets.push('pump-belt');this.message('Ремень найден · восстановите насосы в низине');},()=>s.crowbar&&s.secrets.includes('irrigation-0')&&s.secrets.includes('irrigation-1'),1.6);
    this.pickup('sweet-root','Сладкий корешок',SWEET_ROOT_SLOT.x,SWEET_ROOT_SLOT.z,'root',()=>s.sweetRoot=true,()=>s.rabbitClue,.98);
    for(const [i,x,z]of [[0,-91,-10],[1,-76,-21],[2,-81,-64],[3,62,-117],[4,111,-78]])this.mushroom(`journey-food-${i}`,'ordinary',x,z);
    this.pickup('greenhouse-food','Запас теплицы · Вкусность',-74,-11,'vkusnost',()=>this.options.inventory.collect('vkusnost'),()=>true,.6);
    this.pickup('service-battery','Запас службы · батарейка',-75,-69,'battery',()=>this.options.battery.spares++,()=>s.crowbar,.8);
    for(let i=0;i<3;i++)this.add([-83.5+i*1.5,1.3,-72.5],`Реле ${i+1} · замкнуть последовательно`,()=>{if(i>0&&!s.secrets.includes(`relay-${i-1}`)){this.message('Сначала замкните предыдущее реле · слева направо');return false;}s.secrets.push(`relay-${i}`);if(i===2){s.secrets.push('service-power');this.message('Привод моста под напряжением · путь через овраг');}return true;},()=>s.crowbar&&!s.secrets.includes(`relay-${i}`));
    this.add([72,1,-91.4],'Привод моста · толкайте противовес вперёд (W)',()=>{this.message('Смотрите вдоль направляющей и двигайтесь вперёд · W');return true;},()=>s.secrets.includes('service-power')&&s.bridgeProgress<4);
    this.add([113.6,1.35,-52.5],'Дальний рубильник · питание вышки',()=>{if(!['ravine-pursuer','ravine-mixed'].every(id=>s.enemies.some(e=>e.id===id&&e.hp<=0))){this.message('Сначала отбейтесь от фогов у рубильника');return false;}s.secrets.push('ravine-power');this.message('Линия вышки запитана · предохранитель доступен');return true;},()=>s.secrets.includes('service-power')&&s.bridgeProgress>=4&&!s.secrets.includes('ravine-power'));
  }
  private updatePet(dt:number){const s=this.s;if(this.cinematic||dt<=0)return;tickPet(s,dt);this.petCooldown-=dt;this.petRetreat=Math.max(0,this.petRetreat-dt);
    const enemies=s.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-this.player.x,e.z-this.player.z)<7&&this.world.hasLineOfSight(this.rabbit.position.clone().setY(1),{x:e.x,y:1,z:e.z}));
    const enemy=enemies.sort((a,b)=>Math.hypot(a.x-this.rabbit.position.x,a.z-this.rabbit.position.z)-Math.hypot(b.x-this.rabbit.position.x,b.z-this.rabbit.position.z))[0];
    let target=this.player.clone();const gap=this.rabbit.position.distanceTo(target);
    if(enemy&&s.rabbitSatiety>0&&this.petCooldown<=0&&!this.inSafeZone){target.set(enemy.x,0,enemy.z);if(this.rabbit.position.distanceTo(target)<1.3){this.combat.petHelp(enemy,PET_CONFIG.helpDamage,PET_CONFIG.helpStun);this.petCooldown=PET_CONFIG.helpCooldown;this.petRetreat=3;this.message('Бурмалдаец отвлёк Фога · отступает к вам');}}
    if(this.petRetreat>0)target=this.player.clone();
    if(gap>2||target!==this.player&&enemy&&this.petCooldown<=0)this.petNavigator.move(this.rabbit.position,target,3.7,dt);
    s.rabbitPosition=this.rabbit.position.toArray() as [number,number,number];
  }
  private updateExpansion(dt:number,camera:THREE.Camera,advancing:boolean){const s=this.s;
    if(s.secrets.includes('service-power')&&s.bridgeProgress<4&&advancing&&Math.hypot(this.player.x-72,this.player.z+92+s.bridgeProgress)<2.4){const d=new THREE.Vector3();camera.getWorldDirection(d);if(d.z<-.6&&this.options.stats.spendStamina(dt*4)){s.bridgeProgress=Math.min(4,s.bridgeProgress+dt*.6);if(s.bridgeProgress>=4){this.message('Мост опущен · переход через овраг открыт');this.options.save();}}}
    if(s.secrets.includes('service-power')&&!s.secrets.includes('ravine-power')&&this.player.x>104&&this.player.z> -77&&Math.hypot(this.player.x-113,this.player.z+63)<18){this.combat.spawn('ravine-pursuer',108,-65);this.combat.spawn('ravine-mixed',118,-61);}
    if(s.friendly&&Math.hypot(this.player.x+35,this.player.z+30)<5&&!s.secrets.includes('rabbit-path')){s.secrets.push('rabbit-path');this.syncRewards();this.options.save();}
    if(s.secrets.includes('reward-mark')&&!s.collected.includes('marked-resin')&&Math.hypot(this.player.x+35,this.player.z+30)<6)this.message('Заячья отметка · под листьями рядом есть смола');
    if(s.secrets.includes('cart-released')&&s.cartProgress<5&&advancing){const x=20+s.cartProgress,dir=new THREE.Vector3();camera.getWorldDirection(dir);if(this.player.x<x&&Math.abs(this.player.x-x)<2&&Math.abs(this.player.z+29)<1.2&&dir.x>.6&&this.options.stats.spendStamina(dt*5)){s.cartProgress=Math.min(5,s.cartProgress+dt*.9);if(s.cartProgress>=5){this.message('Тележка у гнезда · подключите кабель');this.options.save();}}}
    for(const [prefix,flag]of [['clearing-','clearing-cleared'],['approach-','approach-cleared']] as const){const enemies=s.enemies.filter(e=>e.id.startsWith(prefix));if(enemies.length&&!enemies.some(e=>e.hp>0)&&!s.secrets.includes(flag)){
      if(prefix==='approach-'&&enemies.length===1){this.combat.spawn('approach-1',-18,15);this.options.save();}
      else if(enemies.length>=2){s.secrets.push(flag);this.syncRewards();this.options.save();}
    }}
  }
  get defenseDone(){return !this.s.panelFault&&this.s.installed&&this.s.wave>=3&&!this.s.enemies.some(e=>e.hp>0);}
  private rabbitTarget(camera:THREE.Camera){const point=this.rabbit.position.clone().add(new THREE.Vector3(0,.7,0)),direction=new THREE.Vector3();camera.getWorldDirection(direction);return this.rabbit.visible&&camera.position.distanceTo(point)<3.8&&new THREE.Ray(camera.position,direction).distanceToPoint(point)<.8&&this.world.hasLineOfSight(camera.position,point);}
  target(camera:THREE.Camera){return this.triggers.find(t=>t.target(camera,this.world))??this.pickups.find(p=>p.trigger.target(camera,this.world))?.trigger;}
  interaction(camera:THREE.Camera){
    const tool=this.toolTarget(camera);if(tool)return tool.label;
    if(this.rabbitTarget(camera)&&this.s.rabbitTamed)return 'Покормить питомца · еда / обычная / золотая';
    if(this.rabbitTarget(camera)&&this.s.sweetRoot&&this.s.rabbitClue)return 'Дать Сладкий корешок · приручить';
    if(this.rabbitTarget(camera)&&!this.s.friendly)return 'Угостить · Заяц Бурмалдаец';
    const door=this.doors.target(camera);if(door)return this.s.key?'Открыть · Дедова бытовка':'Заперто · нужен ключ Дода';
    const item=this.items.targetName(camera);return this.target(camera)?.label??(item?`Подобрать · ${this.options.inventory.definitions[item].name}`:null);
  }
  interact(camera:THREE.Camera){
    if(this.rabbitTarget(camera)&&this.s.rabbitTamed){const ok=feedPet(this.s,()=>this.options.inventory.shareOne());this.message(ok?'Заяц сыт · помощь восстановлена':'Нет угощений или заяц уже сыт');if(ok)this.options.save();return ok;}
    if(this.rabbitTarget(camera)&&tameRabbit(this.s)){this.rabbitRoute='';this.message('Заяц Бурмалдаец приручён · теперь следует за вами');this.options.save();return true;}
    if(this.rabbitTarget(camera)&&!this.s.friendly){if(this.options.inventory.shareOne()){this.s.friendly=true;this.syncRewards();this.message('Заяц Бурмалдаец доверяет вам · тайник у развилки слева');this.options.save();return true;}this.message('Нужна Вкусность или консерва · кормление необязательно');return false;}
    if(this.doors.target(camera)){if(this.s.key){this.doors.interact(camera);this.options.audio.playDoor();this.s.shed=true;this.options.save();return true;}return false;}
    const trigger=this.target(camera);if(trigger){const done=trigger.action();if(done)this.syncRewards();return done;}const item=this.items.pickup(camera);if(item){this.options.save();return true;}return false;
  }
  companionInteraction(companion:THREE.Vector3,camera:THREE.Camera){return companion.distanceTo(new THREE.Vector3(camera.position.x,0,camera.position.z))<2.6;}
  talkCompanion(){const s=this.s;if(this.quest.both&&!s.reunion){s.reunion=true;s.companion='reunion';this.companionPath=undefined;this.message('Друн готов · грузовой лифт за оврагом');}
    else if(s.secrets.includes('branches')&&!s.secrets.includes('branches-delivered')){this.reward('hammam');this.message('Веник передан Доду · отдых усилен');}
    else if(!s.heated&&s.wood>=3&&s.water){this.quest.heat();this.message('Ресурсы переданы · хаммам прогрет');}
    else this.message(s.heated?'Друн поддерживает печь':'Друн ждёт у хаммама · нужны дрова и вода');this.options.save();return true;}
  update(dt:number,active:boolean,camera:THREE.Camera,companion:VideoCharacter,flashlight:boolean,advancing=false){
    this.camera=camera;this.updateVegetation(camera);
    const companionBefore=companion.root.position.clone();
    this.player.copy(camera.position);this.player.y-=1.64;
    const tick=active?dt:0,s=this.s;this.clock+=tick;if(active&&!this.cinematic&&this.player.y<CHASM.killY){this.options.stats.damage(this.options.stats.health);this.recover();this.player.set(0,0,6);return;}if(active)revealMap(s,this.player.x,this.player.z);this.pickupFlicker=Math.max(0,this.pickupFlicker-tick);this.hintTime-=tick;this.questNoticeTime-=tick;if(this.questNoticeTime<=0)this.questNotice=null;this.questTimer-=tick;if(this.questTimer<=0){this.questTimer=.25;this.reconcileQuests();}this.restCooldown=Math.max(0,this.restCooldown-tick);
    const attacking=this.druunAssist.update(tick,active&&s.crowbar&&!this.cinematic&&!this.inSafeZone&&!s.completed&&!(Math.abs(companion.root.position.x)<10&&Math.abs(companion.root.position.z)<11),companion.root.position,this.player,s.enemies,this.world,companion.videos[3],id=>this.combat.companionStrike(companion.root.position,id));
    const companionTick=attacking?0:tick;
    this.syncRewards();
    if(this.rewards.length&&!this.achievements.notification){this.rewardTime-=tick;if(this.rewardTime<=0){this.rewards.shift();this.rewardTime=6;}}
    this.options.stats.actionCostsEnabled=active&&!this.cinematic;
    const threatened=s.enemies.some(e=>e.hp>0&&Math.hypot(e.x-this.player.x,e.z-this.player.z)<28);
    this.options.stats.recoveryMultiplier=this.inSafeZone?(s.secrets.includes('branches-delivered')?1.65:1.35):threatened?.65:1;
    if(active&&!this.cinematic)this.updateExpansion(tick,camera,advancing);
    this.expansion.update(s,tick);this.journey.update(s);this.navigation.update(tick,this.player,navigationGoal(s),s.secrets.join('|')+(s.bridgeProgress>=4?1:0)+s.orderBoardHits,active&&!this.cinematic);
    if(active&&this.dialogue.active){
      if(this.rumor>=0){const a=this.rumorAudio[this.rumor];this.options.audio.setNarrating(true);
        if(a.paused&&!this.rumorStarted&&!this.rumorFailed){this.rumorStarted=true;void a.play().catch(()=>{this.rumorFailed=true;this.warning='Не удалось воспроизвести запись Дода';});}
        if(a.paused&&this.rumorStarted&&!a.ended&&!this.rumorFailed)void a.play().catch(()=>{});
        if(a.readyState>=2&&!this.rumorFailed){this.dialogue.elapsed=a.currentTime; if(a.ended)this.dialogue.update(this.dialogue.duration);}
        else if(this.rumorFailed)this.dialogue.update(tick);
      }else{if(this.dialogue.recorded){this.dialogue.resume();s.rabbitClueTime=this.rabbitVoice.currentTime;this.options.audio.setNarrating(true);}this.dialogue.update(tick);}
    }
    if(this.dialogue.mediaError)this.warning=this.dialogue.mediaError;
    if(!active)this.pause();
    if(active&&this.rest.active){this.options.audio.setResting(true);if(this.rest.update(tick,camera,n=>this.options.stats.heal(n),n=>this.options.stats.restoreStamina(n))){s.rested=true;this.restCooldown=REST_CONFIG.cooldown;this.options.audio.setResting(false);this.options.save();}}
    this.achievements.update(tick);for(const secret of s.secrets)if(secret in {cache:1,window:1,bam:1,eyes:1})this.achievements.unlock(secret as 'cache'|'window'|'bam'|'eyes');
    this.towerPanel.update(tick,s.panel);this.freightPanel.update(tick,s.installed);
    this.billboards.update(camera);this.collectibles.forEach(b=>b.update(camera));

    this.dod.update(camera,0,active);this.doors.update(tick,camera.position);
    this.doors.setLocked('forest-shed',!s.key);
    for(const p of this.pickups)p.mesh.visible=!s.collected.includes(p.id)&&p.available();
    this.warmLights.forEach(l=>l.intensity=s.heated?(this.rest.active?28:25):0);this.steam.visible=s.heated;
    if(s.heated){const o=new THREE.Object3D();for(let i=0;i<24;i++){o.position.set(Math.sin(i*6.2)*4,.5+(this.clock*(this.rest.active?.4:.22)+i*.13)%2.7,Math.cos(i*7.1)*4);o.scale.setScalar(.8+(i%4)*.2);o.quaternion.copy(camera.quaternion);o.updateMatrix();this.steam.setMatrixAt(i,o.matrix);}this.steam.instanceMatrix.needsUpdate=true;}
    if(s.arrival<7){s.arrival+=tick;this.arrival.setOpen(s.arrival<3?Math.min(1,s.arrival/1.8):Math.max(0,1-(s.arrival-3)/1.8));this.arrival.root.position.y=-Math.max(0,s.arrival-4.8)*3;this.arrivalGate.enabled=s.arrival>4.8;}
    else {this.arrival.root.visible=false;this.arrivalGate.enabled=true;}
    if(s.arrival<7){companion.root.position.set(.9,0,47-Math.min(4,s.arrival));s.companion='arrival';}
    else if(!s.reunion){
      if(s.companion!=='hammam'){
        this.companionPath??=this.resumePath(companion.root.position,[[1,0,40],[4,0,27],[0,0,12],[2,0,8],[2,0,3]]);
        if(this.companionPath.update(companion.root.position,3.1,companionTick)){s.companion='hammam';s.companionPosition=[2,0,3];this.companionPath=undefined;}
      }else companion.root.position.set(2,0,3);
    } else if(s.companion!=='panel'&&s.companion!=='departed'){
      this.companionPath??=this.resumePath(companion.root.position,[[2,0,8],[14,0,8],[26,0,-14],[36,0,-36],[23,0,-59],[4.8,0,-71]]);
      if(companion.root.position.distanceTo(this.player)<16&&this.companionPath.update(companion.root.position,3.4,companionTick)){s.companion='panel';this.companionPath=undefined;}
    }else if(s.companion==='panel'&&!this.defenseDone)companion.root.position.set(4.8,0,-71);
    if(this.defenseDone){this.freight.setOpen(Math.min(1,this.freight.openness+tick/1.8));if(s.companion==='panel'){this.companionPath??=this.resumePath(companion.root.position,[[4.5,0,-79],[0,0,-79],[-.7,0,-75]]);this.companionPath.update(companion.root.position,3.1,companionTick);}}
    if(s.departure>0){s.departure+=tick;this.freight.setOpen(Math.max(0,1-s.departure/1.8));companion.root.position.set(-.7,0,-75);if(s.departure>=6&&!s.completed){s.completed=true;this.options.save();}}
    if(!s.completed)s.companionPosition=companion.root.position.toArray() as [number,number,number];
    const motion=this.druunMotion.clip(companionBefore.distanceTo(companion.root.position),tick);
    companion.update(camera,attacking?3:motion,active);this.updateRabbit(tick,camera,flashlight);
    if(active&&!this.cinematic){
      this.quest.tickEffect(tick,n=>this.options.stats.heal(n));
      if(s.crowbar&&!s.firstFog&&this.player.distanceTo(new THREE.Vector3(-23,0,-2))<7){this.combat.spawn('first',-19,2);}
      if(s.enemies.some(e=>e.id==='first'&&e.hp<=0))s.firstFog=true;
      if(s.firstFog&&!s.installed){if(this.player.distanceTo(new THREE.Vector3(-40,0,-39))<20)this.combat.spawn('lowland',-44,-31);if(this.player.distanceTo(new THREE.Vector3(36,0,-36))<19){this.combat.spawn('tower',31,-39);this.combat.spawn('tower-mixed',40,-40);}}
      if(s.installed&&!s.completed){
        if(!s.panelFault&&!s.enemies.some(e=>e.hp>0)){s.waveGap-=tick;if(s.wave<3&&s.waveGap<=0){const wave=s.wave;for(let i=0;i<C.waveSizes[wave];i++)this.combat.spawn(`wave-${wave}-${i}`,[-10,10,-9][i]??10,-64+(i%2)*-10);s.wave++;if(s.wave===2&&!s.secrets.includes('panel-serviced')){s.panelFault=true;this.message('Друн у щитка · перегрузка! Сбросьте защиту у лифта.');}s.waveGap=C.waveGap;this.options.save();}}
      }
      this.combat.update(tick,camera,this.inSafeZone);this.updateSecrets(tick,camera,flashlight);
    }else this.combat.weapon.visible=false;
  }
  private resumePath(position:THREE.Vector3,points:number[][],radius=.28,height=1.8) {
    const path=new ScriptedPath(points,this.world,radius,height);let nearest=Infinity;
    points.forEach((p,i)=>{const d=position.distanceTo(new THREE.Vector3(...p as [number,number,number]));if(d<nearest){nearest=d;path.index=i;}});
    return path;
  }
  /** Restore the one existing rabbit, never construct a second NPC or reset taming flags. */
  restoreRabbit(player?:{x:number;y:number;z:number},force=false){
    let safe=supportedRabbitPoint(this.world,this.rabbit.position);
    if(!this.s.rabbitTamed){if(force||!safe||!inRabbitHome(safe))safe=rabbitHomePoint(this.world);}
    else if(player&&(force||!safe||Math.hypot(this.rabbit.position.x-player.x,this.rabbit.position.z-player.z)>32))safe=rabbitReturnPoint(this.world,player)??safe;
    if(!safe)safe=rabbitHomePoint(this.world);
    this.rabbit.position.set(safe.x,safe.y,safe.z);this.s.rabbitPosition=this.rabbit.position.toArray() as [number,number,number];
    this.petNavigator=new CollisionNavigator(this.world,.24,.8);this.rabbitPath=undefined;this.rabbitRoute='';this.homeTarget=undefined;this.homePause=1;this.petStuck=0;
  }
  private updateRabbit(dt:number,camera:THREE.Camera,_flashlight:boolean){
    const s=this.s;this.rabbit.visible=true;
    this.rabbit.rotation.y=Math.atan2(camera.position.x-this.rabbit.position.x,camera.position.z-this.rabbit.position.z);
    if(dt<=0||this.cinematic)return;
    if(!supportedRabbitPoint(this.world,this.rabbit.position))this.restoreRabbit(this.player,true);
    const before=this.rabbit.position.clone();
    if(s.rabbitTamed){
      this.updatePet(dt);
      const gap=Math.hypot(this.rabbit.position.x-this.player.x,this.rabbit.position.z-this.player.z);
      this.petStuck=gap>6&&this.rabbit.position.distanceToSquared(before)<.00001?this.petStuck+dt:0;
      const view=this.rabbit.position.clone().add(new THREE.Vector3(0,.6,0)).project(camera);
      const visible=Math.abs(view.x)<1.15&&Math.abs(view.y)<1.15&&view.z<1&&this.world.hasLineOfSight(camera.position,this.rabbit.position.clone().setY(.6));
      if((gap>32||this.petStuck>6)&&(!visible||gap>55||this.petStuck>12)){
        const e=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ'),safe=rabbitReturnPoint(this.world,this.player,e.y);
        if(safe){this.rabbit.position.set(safe.x,safe.y,safe.z);this.petNavigator=new CollisionNavigator(this.world,.24,.8);this.petStuck=0;}
      }
      // Preserve the old optional cache digging, independently of whether taming happened first.
      if(s.friendly&&s.cacheDig<CACHE_DIG_SECONDS&&this.player.distanceTo(CACHE_POSITION)<3){
        this.petNavigator.move(this.rabbit.position,CACHE_POSITION,3,dt);
      }
    }else if(s.friendly&&s.cacheDig<CACHE_DIG_SECONDS){
      // The existing nearby cache demonstration is a purposeful excursion within the habitat, not roaming into the lowland.
      if(!inRabbitHome(this.rabbit.position))this.restoreRabbit();
      if(this.rabbitRoute!=='cache'){this.rabbitRoute='cache';this.rabbitPath=this.resumePath(this.rabbit.position,[[-12,0,13],[-17,0,15],[-21.8,0,19]],.24,.8);}
      if(this.rabbit.position.distanceTo(this.player)<15)this.rabbitPath?.update(this.rabbit.position,2.2,dt);
    }else{
      if(!inRabbitHome(this.rabbit.position)||!supportedRabbitPoint(this.world,this.rabbit.position))this.restoreRabbit();
      this.homePause-=dt;
      if(this.homePause<=0){
        if(!this.homeTarget){const options=RABBIT_HOME_POINTS.filter(p=>Math.hypot(p.x-this.rabbit.position.x,p.z-this.rabbit.position.z)>3);const p=options[Math.floor(this.homeRandom()*options.length)];if(p)this.homeTarget=new THREE.Vector3(p.x,p.y,p.z);}
        if(this.homeTarget){const arrived=this.petNavigator.move(this.rabbit.position,this.homeTarget,1.35,dt);
          this.rabbitStuck=this.rabbit.position.distanceToSquared(before)<.00001?this.rabbitStuck+dt:0;
          if(arrived||this.rabbitStuck>3){this.homeTarget=undefined;this.homePause=2+this.homeRandom()*4;this.rabbitStuck=0;}
        }
      }
    }
    const moved=Math.hypot(this.rabbit.position.x-before.x,this.rabbit.position.z-before.z);
    const lift=this.rabbitLocomotion.update(moved>2?0:moved,dt);if(this.rabbit.children[0])this.rabbit.children[0].position.y=.65+lift;
    const digging=s.friendly&&this.rabbit.position.distanceTo(CACHE_POSITION)<1.1&&this.player.distanceTo(CACHE_POSITION)<8&&s.cacheDig<CACHE_DIG_SECONDS;
    if(digging){s.cacheDig=Math.min(CACHE_DIG_SECONDS,s.cacheDig+dt);if(s.cacheDig>=CACHE_DIG_SECONDS&&!s.secrets.includes('cache')){this.discover('cache');this.options.save();}}
    this.cache.update(s.cacheDig,this.clock,this.rabbit,digging);
    const ground=this.world.surfaceHeight(this.rabbit.position.x,this.rabbit.position.z,Math.max(.3,before.y+.2,this.rabbit.position.y+.2));
    if(!digging)this.rabbit.position.y=ground;
    s.rabbitPosition=[this.rabbit.position.x,Number.isFinite(ground)?ground:0,this.rabbit.position.z];
  }
  private discover(secret:'cache'|'window'|'bam'|'eyes'){
    if(!this.s.secrets.includes(secret))this.s.secrets.push(secret);
    this.achievements.unlock(secret);this.syncRewards();this.options.save();
  }
  private updateSecrets(_dt:number,camera:THREE.Camera,flashlight:boolean){
    const s=this.s;
    if(s.firstFog&&camera.position.distanceTo(new THREE.Vector3(48,1.6,18))<12&&!s.secrets.includes('bam')){
      if(!this.bamPlayed){this.bamPlayed=true;void this.bam.play().catch(()=>{this.warning='Не удалось воспроизвести дальнее «Бэм»';});this.discover('bam');}
    }if(this.bam.currentTime>3)this.bam.pause();
    if(s.firstFog&&flashlight&&camera.position.distanceTo(new THREE.Vector3(48,1.6,-3))<12){const direction=new THREE.Vector3();camera.getWorldDirection(direction);if(direction.y>.25&&!s.secrets.includes('window')){this.discover('window');this.message('Окно среди деревьев');}}
    if(s.firstFog&&!flashlight&&!s.secrets.includes('eyes')&&camera.position.distanceTo(new THREE.Vector3(-40,1.6,-44))<9&&Math.sin(this.clock*.23)>.98){this.discover('eyes');const eyes=new THREE.Group();for(const x of [-.3,.3]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.065,6,4),new THREE.MeshBasicMaterial({color:'#d2dec4'}));eye.position.set(x-52,2,-56);eyes.add(eye);}this.scene.add(eyes);setTimeout(()=>{eyes.removeFromParent();eyes.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});},1800);}
  }
  private recover(){this.options.stats.heal(55);this.options.stats.restoreStamina(60);this.s.effect=null;this.combat.resetTransient();this.options.recover();this.restoreRabbit({x:0,y:0,z:6},true);this.options.save();this.message('Контрольная точка · хаммам · HP восстановлено');}
  dispose(){this.navigation.dispose();this.pause();this.collectibles.forEach(b=>b.dispose());this.items.dispose();this.billboards.dispose();this.mediaDisconnects.forEach(d=>d());this.rabbitVoice.pause();this.rabbitVoice.removeAttribute('src');this.rabbitVoice.load();this.rumorAudio.forEach(a=>{a.removeAttribute('src');a.load();});this.bam.removeAttribute('src');this.bam.load();this.dod.dispose();this.combat.dispose();this.iconTextures.forEach(t=>t.dispose());}
}
