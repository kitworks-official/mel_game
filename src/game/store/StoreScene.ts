import {createSawObstacle} from './StoreObstacles';
import {CompanionLocomotion,CompanionAssist} from '../campaign/CompanionBehaviour';
import * as THREE from 'three';
import {CollisionWorld,type Vec3} from '../collision';
import {FPSController} from '../FPSController';
import {PlayerStats} from '../PlayerStats';
import {Inventory} from '../Inventory';
import {FlashlightBattery} from '../FlashlightBattery';
import {AudioManager} from '../AudioManager';
import {ASSETS,FOREST_ASSETS} from '../assets';
import {VideoCharacter} from '../campaign/VideoCharacter';
import {DialogueSequence} from '../campaign/DialogueSequence';
import {InteractionTrigger} from '../campaign/InteractionTrigger';
import {Elevator} from '../campaign/Elevator';
import {CollisionNavigator} from '../campaign/CollisionNavigator';
import {ForestQuest,type ForestSave} from '../forest/ForestState';
import {FogCombat} from '../forest/FogCombat';
import {ForestNavigation} from '../forest/ForestNavigation';
import {RabbitLocomotion} from '../forest/RabbitLocomotion';
import type {ItemKind} from './StoreModels';
import {TECH_CONTROL,GATE_CONTROL,GATE_BATTERY,COURIER_BATTERY,poseRoller} from './StoreBarriers';
import {advanceCourierDeparture,courierExitPose,courierExitOpacity,COURIER_EXIT_LENGTH} from './CourierDeparture';
import {StoreMaterials} from './StoreMaterials';
import {createStoreLayout,STORE_SPAWN,STORE_AREAS} from './StoreLayout';
import {CeilingCreatures} from './CeilingCreatures';
import {StoreAudio} from './StoreAudio';
import {completedMissions,storeTransition,storeQuests,advanceStoreTracking,has,flag,take,refuel,spendSaw,tankCapacity,switchGenerator,type StoreSave} from './StoreState';
import courierImage from '../../../assets/static/курьер.png';
import courierMeet from '../../../assets/sounds/курьер_встреча.wav';
import courierDone from '../../../assets/sounds/курьер_после_квеста.wav';
import {boxPart} from '../forest/ForestModels';
import type {ForestMapStatus} from '../forest/ForestMap';
import {addStoreSign as addMapSign} from './StoreSigns';
interface Options {stats:PlayerStats;inventory:Inventory;battery:FlashlightBattery;audio:AudioManager;controller:FPSController;save:()=>void;recover:()=>void}
// The first recording contains only story lines 1, 3 and 5; omit unvoiced lines from subtitles.
const MEET=['Стой, не бей! Я курьер. Был бы я тварью, я бы чаевые не просил.','Нужны консервы с верхних стеллажей, батарейки у касс и термосумка из холодильника.','Принесёшь всё, отдам аккумулятор. Без него ваши ворота так и будут стоять.'];
const DONE=['Всё на месте. И даже почти не помято.','Держи аккумулятор. Не урони, он тяжёлый и обидчивый.','Ну всё, я побежал. Если спросят, заказ доставлен вовремя.'];
const CART_ROUTE=[[12,-45],[8,-58],[4,-68],[4,-82],[0,-89],[0,-93]];
export function deliveryPose(progress:number){let length=0;for(let i=1;i<CART_ROUTE.length;i++)length+=Math.hypot(CART_ROUTE[i][0]-CART_ROUTE[i-1][0],CART_ROUTE[i][1]-CART_ROUTE[i-1][1]);let left=THREE.MathUtils.clamp(progress,0,1)*length;for(let i=1;i<CART_ROUTE.length;i++){const a=CART_ROUTE[i-1],b=CART_ROUTE[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(left<=d||i===CART_ROUTE.length-1)return {x:a[0]+(b[0]-a[0])*Math.min(1,left/d),z:a[1]+(b[1]-a[1])*Math.min(1,left/d),yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),length};left-=d;}return {x:0,z:-93,yaw:Math.PI,length};}
export class StoreScene {
 readonly scene=new THREE.Scene();readonly world=new CollisionWorld();readonly materials=new StoreMaterials();readonly layout:ReturnType<typeof createStoreLayout>;
 readonly ready:Promise<void>;readonly dialogue=new DialogueSequence();readonly navigation:ForestNavigation;readonly combat:FogCombat;readonly creatures:CeilingCreatures;readonly sound=new StoreAudio();
 readonly courier=new THREE.Group();readonly saw=new THREE.Group();readonly arrival:Elevator;readonly exit:Elevator;
 private triggers:InteractionTrigger[]=[];private visibleRules:{object:THREE.Object3D;visible:()=>boolean}[]=[];private cuttables:{id:string;mesh:THREE.Group;point:THREE.Vector3;collider:ReturnType<CollisionWorld['addBox']>;colliders:ReturnType<CollisionWorld['addBox']>[];duration:number;enabled:()=>boolean;onCut:()=>void}[]=[];
 private druunMotion=new CompanionLocomotion();private druunAssist=new CompanionAssist();private missionSnapshot:boolean[]=[];private courierHop=new RabbitLocomotion();private companionStuck=0;private petStuck=0;private wetTimer=0;private time=0;private noticeText='';private noticeTime=0;private mouseHeld=false;private sawing=false;private captureOrigin?:Vec3;private lastQuest='';private mediaConnected=false;private disconnects:(()=>void)[]=[];
 private meeting=new Audio(courierMeet);private returning=new Audio(courierDone);private pa=new Audio(ASSETS.druun);
 private companionNavigator:CollisionNavigator;private rabbitNavigator:CollisionNavigator;private rabbitHop=new RabbitLocomotion();private druunLight=new THREE.SpotLight('#dfdcc0',0,16,.7,.45,1.5);private noiseTimer=0;
 readonly batteryCargo=new THREE.Group();private combatState:ForestSave;
 constructor(readonly s:StoreSave,readonly forest:ForestSave,readonly companion:VideoCharacter,readonly rabbit:THREE.Group,readonly options:Options){
  this.courierHop.phase=s.courierExit*COURIER_EXIT_LENGTH*7/2.2;
  this.scene.name='Светофор / floor 2';this.scene.background=new THREE.Color('#050a09');this.scene.fog=new THREE.FogExp2('#111a18',.009);this.scene.add(new THREE.HemisphereLight('#b8c8bd','#1b201c',.07));
  this.layout=createStoreLayout(this.scene,this.world,this.materials);this.companionNavigator=new CollisionNavigator(this.world);this.rabbitNavigator=new CollisionNavigator(this.world,.24,.8);
  // Same Fog engine and player's forest-owned inventory/effects; only this floor's enemy list is separate.
  this.combatState=Object.create(forest) as ForestSave;this.combatState.enemies=s.enemies;Object.defineProperty(this.combatState,'effect',{get:()=>forest.effect,set:value=>{forest.effect=value;}});Object.defineProperty(this.combatState,'equipped',{get:()=>forest.equipped&&s.tool==='crowbar'});
  this.combat=new FogCombat(this.scene,this.world,this.combatState,new ForestQuest(this.combatState),n=>this.damage(n),()=>options.audio.playCombat('crowbar'));this.combat.spendEnergy=n=>options.stats.spendStamina(n);
  this.navigation=new ForestNavigation(this.scene,this.world);this.creatures=new CeilingCreatures(this.scene,this.world,s,this.materials,n=>this.damage(n));
  this.arrival=new Elevator(this.scene,this.world,0,0,7,'СВЕТОФОР');this.arrival.setOpen(1);this.exit=new Elevator(this.scene,this.world,0,0,-104,'●',undefined,false,3,Math.PI);
  addMapSign(this.layout.root,'ГРУЗОВОЙ ЛИФТ','ДОК 02',0,3.35,-103.84,2.5);
  const liftStandby=new THREE.PointLight('#b9caba',14,8,2);liftStandby.position.set(0,3.4,-102.8);this.scene.add(liftStandby);boxPart(this.scene,0,3.8,-103.75,.65,.08,.25,new THREE.MeshStandardMaterial({color:'#c6d4ba',emissive:'#a8c49e',emissiveIntensity:.6}));
  this.scene.add(this.druunLight,this.druunLight.target);this.druunLight.position.set(-40,1.5,-21);this.druunLight.target.position.set(-43,1,-25);
  this.saw.scale.setScalar(.85);this.saw.name='Chainsaw / first-person fuel tool';this.scene.add(this.saw);const steel=this.materials.material('steel'),blade=new THREE.MeshStandardMaterial({color:'#58615a',normalMap:steel.normalMap,roughness:.82,metalness:.35}),paint=new THREE.MeshStandardMaterial({color:'#b35c24',normalMap:steel.normalMap,roughness:.65,metalness:.2}),rubber=new THREE.MeshStandardMaterial({color:'#1b221d',roughness:.95});
  boxPart(this.saw,0,0,0,.28,.24,.34,paint);boxPart(this.saw,0,-.11,-.04,.3,.045,.4,rubber);
  const starter=new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.07,20),paint);starter.rotation.z=Math.PI/2;starter.position.set(.16,0,.02);this.saw.add(starter);
  for(let i=0;i<6;i++)boxPart(this.saw,.202,-.065+i*.026,.02,.012,.009,.15,rubber);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.035,12),rubber);cap.position.set(.07,.14,.08);this.saw.add(cap);boxPart(this.saw,.18,.01,.14,.055,.04,.05,rubber);
  boxPart(this.saw,0,.04,-.2,.31,.24,.035,rubber);
  const bar=boxPart(this.saw,0,.02,-.49,.065,.11,.62,blade);bar.name='chain-bar';
  for(let i=0;i<15;i++)for(const side of [-1,1]){const tooth=boxPart(bar,0,side*.064,-.29+i*.041,.075,.014,.018,blade);tooth.rotation.x=side*.25;}
  const nose=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.065,14),blade);nose.rotation.z=Math.PI/2;nose.position.set(0,.02,-.8);this.saw.add(nose);
  const front=new THREE.Mesh(new THREE.TorusGeometry(.17,.025,8,18,Math.PI*1.6),rubber);front.position.set(0,.1,-.14);this.saw.add(front);
  for(const x of [-.075,.075])boxPart(this.saw,x,-.015,.29,.035,.07,.27,rubber);boxPart(this.saw,0,-.015,.42,.18,.07,.04,rubber);boxPart(this.saw,0,-.015,.2,.16,.05,.035,paint);
  this.batteryCargo.name='Courier traction battery / 48V';this.batteryCargo.add(this.layout.models.model('battery'));this.scene.add(this.batteryCargo);
  const courierReady=new THREE.TextureLoader().loadAsync(courierImage).then(t=>{t.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.9*t.image.width/t.image.height,1.9),new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.1,side:THREE.DoubleSide}));mesh.position.y=.96;this.courier.add(mesh);});this.courier.name='Курьер / original character asset';this.courier.position.set(8,0,-43);this.scene.add(this.courier);
  this.missionSnapshot=completedMissions(s);this.interactions();this.ready=Promise.all([this.layout.ready,courierReady,this.combat.ready]).then(()=>{});this.sync();
 }
 get cinematic(){return this.s.courierActive||this.dialogue.active||!!this.creatures.grab||this.s.departure>0;}
 get subtitle(){if(this.creatures.grab)return {speaker:'ЗАХВАТ',text:`Быстро E: ${this.creatures.grab.taps}/9 · или удерживайте ЛКМ с пилой. ${this.s.fuel<.01?'Без бензина освобождение стоит 15 HP.':''}`};return this.dialogue.active?{speaker:this.dialogue.speaker,text:this.dialogue.text}:null;}
 get notice(){return this.combat.feedbackTime>0?this.combat.feedback:this.noticeTime>0?this.noticeText:'';}
 get quests(){return storeQuests(this.s);}
 get objective(){const q=this.quests.find(q=>q.id===this.s.tracked&&!q.done);return this.s.completed?'Этаж завершён · герои продолжают путь':q?`${q.title} · ${q.objective}`:'J — журнал заданий';}
 get cutting(){return this.sawing;}
 get journal(){return ['Бензопила: [9], удерживать ЛКМ для резки; [R] — канистра. Двигатель сам выключается, холостой расход отсутствует.','Фоги: только монтировка [3]. Шум пилы привлекает их к последнему услышанному месту.','Язык: быстро нажимать E или перерезать пилой. Без бензина освобождение стоит 15 HP.','Порядок ремонта: сначала бензин и карта доступа, в любом порядке. Затем вернитесь к генератору.','Громкая связь: усилитель и два динамика. Друн поёт у микрофона, Фоги идут на звук.',`Канистры: ${this.s.sawCans}. Карта доступа: ${has(this.s,'access-card')?'есть':'нет'}. Аккумулятор: ${has(this.s,'courier-battery')?'получен':'не получен'}.`,...(has(this.s,'tag-reward')?['Жёлтые ценники: получены две обычные и одна золотая Шляпность.']:[]),...(has(this.s,'tank-upgrade')?['Директорская: бак увеличен до 130.']:[])];}
 get status(){return `[3] Монтировка · [9] Бензопила ${Math.floor(this.s.fuel)}/${tankCapacity(this.s)} · канистры ${this.s.sawCans} [R] · ${this.sawing?'ПИЛЕНИЕ':'двигатель выключен'}`;}
 get map():ForestMapStatus{const unlocked=has(this.s,'plan');return {floor:'store',x:this.options.controller.body.position.x,z:this.options.controller.body.position.z,yaw:this.options.controller.yaw,unlocked,cells:unlocked?Array.from({length:10*11},(_,i)=>`${i%10-5}:${Math.floor(i/10)-9}`):[],landmarks:unlocked?[...STORE_AREAS]:[],goal:unlocked?this.quests.find(q=>q.id===this.s.tracked&&!q.done)?.goal??null:null,shortcuts:[],activities:[],pet:this.forest.rabbitTamed?'Бурмалдаец рядом':null};}
 trackQuest(id:string|null){if(id!==null&&!this.quests.some(q=>q.id===id&&!q.done))return false;this.s.tracked=id;this.options.save();return true;}
 enter(){this.sound.unlock();if(!this.mediaConnected){this.disconnects.push(this.options.audio.connectMedia(this.meeting,.6),this.options.audio.connectMedia(this.returning,.6),this.options.audio.connectMedia(this.pa,.4));this.mediaConnected=true;}if(this.s.courierActive&&!this.dialogue.active)this.startCourier(this.s.courierReturning);}
 pause(){this.mouseHeld=false;this.dialogue.pause();this.options.audio.setNarrating(false);this.pa.pause();this.sound.update(false,false,false,0);}
 message(text:string){this.noticeText=text;this.noticeTime=4;}
 pressAttack(down:boolean,camera:THREE.Camera){this.mouseHeld=down;if(down&&this.s.tool==='crowbar'&&!this.cinematic)this.combat.attack(camera);}
 equip(tool:'crowbar'|'saw'){if(tool==='saw'&&!has(this.s,'saw'))return;this.s.tool=tool;this.forest.equipped=tool==='crowbar';this.mouseHeld=false;this.options.save();}
 private add(p:number[],label:string,action:()=>boolean,enabled=()=>true,range=2.5){this.triggers.push(new InteractionTrigger(new THREE.Vector3(...p as [number,number,number]),label,()=>{const ok=action();if(ok){this.sound.clank();this.options.save();}return ok;},enabled,range,.45));}
 private item(id:string,label:string,p:number[],action:()=>void,enabled=()=>true,kind='box'){
  const kinds:Record<string,ItemKind>={'lamp-cells':'batteries','gen-fuse':'fuse','gen-can':'diesel','access-card':'card','order-cans':'cans','order-cells':'batteries','order-bag':'bag'};
  let root:THREE.Group;
  if(id==='chainsaw'){root=this.saw.clone(true);root.scale.setScalar(.85);root.rotation.z=Math.PI/2;root.updateMatrixWorld(true);const bound=new THREE.Box3().setFromObject(root);const holder=new THREE.Group();root.position.y=-bound.min.y;holder.add(root);root=holder;}
  else root=this.layout.models.model(kinds[id]??(kind==='box'?'packet':kind==='can'?'diesel':kind) as ItemKind);
  root.position.set(...p as [number,number,number]);root.name=label;this.scene.add(root);
  const visible=()=>!this.s.collected.includes(id)&&enabled();this.visibleRules.push({object:root,visible});
  const height=id==='chainsaw'?.25:Math.max(.035,Math.min(.25,(root.userData.height??.3)*.5));
  this.add([p[0],p[1]+(kind==='tag'?.73:height),p[2]],`Подобрать · ${label}`,()=>{if(!take(this.s,id))return false;action();this.message(label);return true;},visible);
 }
 private obstruction(id:string,x:number,y:number,z:number,w:number,h:number,d:number,duration:number,onCut:()=>void,enabled=()=>true){
  const obstacle=createSawObstacle(id,x,y,z,w,h,d,this.materials,this.layout.models,this.world);this.scene.add(obstacle.mesh);
  this.cuttables.push({id,...obstacle,duration,enabled,onCut});
 }
 private interactions(){const s=this.s,h=(id:string)=>has(s,id),f=(id:string)=>flag(s,id),done=()=>completedMissions(s);
  this.item('store-plan','Схема магазина',[-5,.85,1],()=>f('plan'),()=>true,'plan');this.item('tech-key','Ключ техкоридора',[32,1.2,-2],()=>f('tech-key'),()=>true,'key');
  this.item('lamp-cells','Батарейки для фонарика',[5,.5,1],()=>{this.options.battery.spares+=8;if(this.options.battery.charge===0)this.options.battery.replace();});
  this.add(TECH_CONTROL.toArray(),'Отпереть техкоридор',()=>{if(!h('tech-key')){this.message('Нужен ключ от техкоридора');return false;}f('tech-door');return true;},()=>!h('tech-door'));
  this.add([-29,1.2,-35],'Тележка · у рукояти смотрите в свободный проход и толкайте W',()=>{this.message('Держитесь за рукоять и двигайтесь вперёд W');return true;},()=>s.cart[0]<1);
  this.item('gen-fuse','Предохранитель генератора',[-46,1.09,-28],()=>f('gen-fuse'),()=>done()[1]);this.item('gen-can','Дизель генератора',[-17,0,-48],()=>f('gen-can'),()=>done()[1],'can');
  for(let i=0;i<3;i++)this.add([-40+i,1.3,-27.7],`Рубильник ${['I','II','III'][i]}`,()=>{const ok=switchGenerator(s,i);this.message(ok?'Контакт замкнут':'Порядок сброшен · нужны предохранитель, дизель и последовательность II → I → III');return true;},()=>done()[1]&&!h('generator'));
  this.add([-30,1.3,-61.5],'Открыть клетку инструмента',()=>f('cage-open'),()=>h('generator')&&!h('cage-open'));
  this.item('chainsaw','Бензопила',[-30,.6,-65],()=>{f('saw');s.fuel=100;this.equip('saw');this.message('Язык: ЛКМ пилой; при захвате — быстро E. Фогов бьёт только монтировка.');},()=>h('cage-open'));
  for(const[id,p]of [['fuel-hall',[4,.1,-23]],['fuel-checkout',[42,.1,2]],['fuel-meat',[30,.1,-67]]] as [string,number[]][]){this.add([p[0],.4,p[2]],'Бензин · +40',()=>{const ok=refuel(s,id,true);if(!ok)this.message('Бак полон · канистра останется здесь');return ok;},()=>h('saw')&&(!s.collected.includes(id)||s.fuel<.01&&s.sawCans===0));const g=this.layout.models.model('fuel');g.name=id;g.position.set(p[0],0,p[2]);this.scene.add(g);this.visibleRules.push({object:g,visible:()=>h('saw')&&(!s.collected.includes(id)||s.fuel<.01&&s.sawCans===0)});}
  this.obstruction('cold-boards',26.5,1.3,-56,3.2,2.6,.16,5,()=>f('cold-cut'),()=>h('saw'));
  this.item('access-card','Карта доступа',[29,.7,-71],()=>f('access-card'),()=>h('cold-cut'));
  for(const[id,x,z]of [['reserve-cold',26.5,-53],['reserve-final',5,-91]] as const){this.add([x,.4,z],'Аварийная канистра · +40',()=>refuel(s,id,true),()=>h('saw')&&s.fuel<tankCapacity(s)&&(!s.collected.includes(id)||s.fuel<.01&&s.sawCans===0));const can=this.layout.models.model('fuel');can.position.set(x,0,z);this.scene.add(can);this.visibleRules.push({object:can,visible:()=>h('saw')&&(!s.collected.includes(id)||s.fuel<.01&&s.sawCans===0)});}
  this.add([-41,1.2,-22],'Ремонт генератора · удерживайте E, отбейте две волны',()=>{f('repair-start');return true;},()=>h('gen-failed')&&!h('repaired'));
  this.add([8,1,-43],'Поговорить · Курьер',()=>{if(!h('courier-met'))return this.startCourier(false);if(!['order-cans','order-cells','order-bag'].every(id=>s.collected.includes(id))){this.message('Нужны все три товара: консервы, батарейки и термосумка');return false;}return this.startCourier(true);},()=>h('repaired')&&!h('courier-battery'));
  this.item('order-cans','Ящик консервов',[-27,4.1,-55],()=>{},()=>h('courier-met'));
  this.item('order-cells','Упаковка батареек',[37,1.27,-1],()=>{},()=>h('courier-met'));
  this.item('order-bag','Термосумка',[43.5,.5,-69],()=>{},()=>h('courier-met'));
  this.add([-7.25,4.18,-84],'Сбросить паллету · открыть пульт',()=>{s.pallet=.001;return true;},()=>h('courier-battery')&&s.pallet===0);
  this.add([12,1.5,-43.8],'Положить аккумулятор на тележку',()=>{s.cartLoaded=true;return true;},()=>h('courier-battery')&&s.pallet>=1&&!s.cartLoaded);
  this.add(GATE_CONTROL.toArray(),'Подключить аккумулятор к воротам',()=>{s.gateBattery=true;return true;},()=>s.cart[2]>=1&&s.pallet>=1&&h('access-card')&&!s.gateBattery);
  for(let i=0;i<3;i++)this.obstruction(`final-${i}`,0,1.2,-97-i*1.6,5.8,2.4,.7,6,()=>{s.finalCuts=Math.max(s.finalCuts,i+1);},()=>s.gateBattery&&s.finalCuts===i);
  this.add([0,1.4,-102],'Отправиться с Друном на следующий этаж',()=>{if(s.enemies.some(e=>e.hp>0)){this.message('Сначала отбейтесь от засады');return false;}s.departure=.01;this.companion.root.position.set(.7,0,-105.5);if(this.forest.rabbitTamed)this.rabbit.position.set(-.7,0,-105.8);return true;},()=>s.finalCuts===3&&!s.completed,3.2);
  for(const [i,x,y,z]of [[0,-10.65,0,-8],[1,22.65,0,-27],[2,-44,0,-89],[3,30,0,-62],[4,-15,4,-74]])this.item(`tag-${i}`,'Странный жёлтый ценник',[x,y,z],()=>{if(!s.tags.includes(i))s.tags.push(i);},()=>true,'tag');
  this.add([47,1,-85],'Открыть тайник ценников',()=>{if(s.tags.length<5)return false;if(!f('tag-reward'))return false;this.forest.mushrooms.ordinary+=2;this.forest.mushrooms.golden++;return true;},()=>s.tags.length===5&&!h('tag-reward'));
  const digits=[4,1,7];for(let i=0;i<3;i++)this.add([38+i*3,1.6,-27.7],`Просмотреть запись камеры ${i+1}`,()=>{if(!s.safeDigits.includes(i))s.safeDigits.push(i);return this.dialogue.start(`КАМЕРА 0${i+1}`,[`Запись приёмки. На ящике у охранника крупная цифра ${digits[i]}.`,`Порядок записей: 01 → 02 → 03. Последняя накладная — код сейфа.`],5,()=>{});});
  for(let i=0;i<3;i++)this.add([43.55+i*.4,1.2,-22.15],`Сейф · разряд ${i+1}: ${(s.safeCode||'000')[i]??'0'} · E изменить`,()=>{let code=(s.safeCode||'000').padEnd(3,'0').split('');code[i]=String((Number(code[i])+1)%10);s.safeCode=code.join('');this.message(`Сейф: ${s.safeCode}`);return true;},()=>!h('tank-upgrade'),2.3);
  this.add([44,.55,-22.1],'Открыть сейф',()=>{if(s.safeCode!=='417'){this.message('Неверный код · порядок камер 01 → 02 → 03');return false;}return f('tank-upgrade');},()=>!h('tank-upgrade'));
  for(const [id,x,y,z]of [['pa-amplifier',36,1.5,-21],['pa-speaker-0',-10,1.4,-8],['pa-speaker-1',10,1.4,-70]] as const)this.add([x,y,z+(id.startsWith('pa-speaker')?.14:0)],'Подключить громкую связь',()=>f(id),()=>!h(id));
  this.add([36,1.6,-21],'Попросить Друна спеть в громкую связь',()=>{if(!['pa-amplifier','pa-speaker-0','pa-speaker-1'].every(h))return false;f('pa-used');s.paTime=22;this.pa.currentTime=0;void this.pa.play().catch(()=>this.message('Браузер не воспроизвёл запись громкой связи'));return true;},()=>h('repaired')&&s.paTime<=0);
  this.item('shop-food-0','Вкусность',[6,.83,-10.65],()=>this.options.inventory.collect('vkusnost'));
  this.item('shop-food-1','Вкусность',[-38,.7,-21],()=>this.options.inventory.collect('vkusnost'));
 }
 private startCourier(returning:boolean){
  const s=this.s;if(this.dialogue.active)return false;
  const offset=s.courierActive&&s.courierReturning===returning?s.courierTime:0;
  s.courierActive=true;s.courierReturning=returning;
  const started=this.dialogue.startRecorded('Курьер',returning?DONE:MEET,returning?this.returning:this.meeting,()=>{flag(s,returning?'courier-battery':'courier-met');s.courierActive=false;s.courierTime=0;this.options.audio.setNarrating(false);this.options.save();},offset);
  this.options.save();return started;
 }
 private target(camera:THREE.Camera){const direction=new THREE.Vector3();camera.getWorldDirection(direction);const ray=new THREE.Ray(camera.position,direction);return this.triggers.filter(t=>t.target(camera,this.world)).sort((a,b)=>ray.distanceSqToPoint(a.point)-ray.distanceSqToPoint(b.point))[0];}
 interaction(camera:THREE.Camera){if(this.creatures.grab)return 'Быстро E — освободиться; ЛКМ пилой — перерезать язык';const t=this.target(camera);return t?.label.startsWith('Сейф ·')?t.label.replace(/: \d ·/,`: ${(this.s.safeCode||'000')[Number(t.label.match(/разряд (\d)/)?.[1]??1)-1]} ·`):t?.label??null;}
 interact(camera:THREE.Camera){if(this.creatures.grab){this.creatures.tap();return true;}return this.target(camera)?.action()??false;}
 private damage(n:number){this.options.stats.damage(n);if(this.options.stats.health<=0){this.creatures.grab=null;this.captureOrigin=undefined;this.mouseHeld=false;this.options.stats.heal(55);this.combat.resetTransient();this.options.recover();this.options.save();}}
 private wave(prefix:string,positions:number[][]){const living=this.s.enemies.filter(e=>e.hp>0).length;positions.slice(0,Math.max(0,3-living)).forEach(([x,z,y],i)=>{const floor=y??0;const offsets=[[0,0],[2,0],[-2,0],[0,2],[0,-2]];const p=offsets.map(([dx,dz])=>({x:x+dx,y:floor,z:z+dz})).find(p=>this.world.canStand(p,.55,2.5));if(p)this.combat.spawn(`${prefix}-${i}`,p.x,p.z,y);});}
 private sync(){const s=this.s;
  this.layout.fallingBoxes.position.y=6-this.s.boxFall*5.85;this.layout.fallingBoxes.rotation.z=this.s.boxFall*.3;this.layout.fallenBoxesBlock.enabled=this.s.boxFall>=1;
  if(s.boxFall>=1){this.layout.fallingBoxes.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(this.layout.fallingBoxes);this.layout.fallingBoxes.position.y-=bounds.min.y;bounds.max.y-=bounds.min.y;bounds.min.y=0;Object.assign(this.layout.fallenBoxesBlock.min,bounds.min);Object.assign(this.layout.fallenBoxesBlock.max,bounds.max);}
  poseRoller(this.layout.techDoor,this.layout.techBlock,has(s,'tech-door')?1:0,3.3);
  this.layout.cage.visible=!has(s,'cage-open');this.layout.cageBlock.enabled=this.layout.cage.visible;
  this.layout.collapse.rotation.z=-s.collapse*1.25;this.layout.collapse.position.y=0;this.layout.collapse.updateWorldMatrix(true,true);const rackBounds=new THREE.Box3().setFromObject(this.layout.collapse);this.layout.collapse.position.y-=rackBounds.min.y;rackBounds.max.y-=rackBounds.min.y;rackBounds.min.y=0;Object.assign(this.layout.collapseBlock.min,rackBounds.min);Object.assign(this.layout.collapseBlock.max,rackBounds.max);this.layout.collapseBlock.enabled=s.collapse>.95;
  // Slide under the handrail, then drop OUTSIDE the deck; never fall through its steel floor.
  this.layout.palletDrop.position.z=-84-3*Math.min(1,s.pallet/.4);this.layout.palletDrop.position.y=4-Math.max(0,(s.pallet-.4)/.6)*3.49;this.layout.palletDrop.rotation.z=Math.max(0,(s.pallet-.4)/.6)*.5;
  this.layout.palletDrop.updateWorldMatrix(true,true);const palletBounds=new THREE.Box3().setFromObject(this.layout.palletDrop);Object.assign(this.layout.palletBlock.min,palletBounds.min);Object.assign(this.layout.palletBlock.max,palletBounds.max);this.layout.palletBlock.enabled=true;
  poseRoller(this.layout.gate,this.layout.gateBlock,s.gateBattery?1:0,5.7);this.exit.setOpen(s.departure>0?Math.max(0,1-s.departure/1.5):s.finalCuts===3?1:0);
  const c0=this.layout.carts[0];c0.position.set(-28+s.cart[0]*6,0,-35);c0.rotation.y=-Math.PI/2;this.layout.carts[1].position.set(-8+s.cart[1]*5,0,-45);this.layout.carts[1].rotation.y=-Math.PI/2;const p=deliveryPose(s.cart[2]);this.layout.carts[2].position.set(p.x,0,p.z);this.layout.carts[2].rotation.y=p.yaw+Math.PI;
  this.layout.carts.forEach((g,i)=>{const c=this.layout.cartBlocks[i],cs=Math.abs(Math.cos(g.rotation.y)),sn=Math.abs(Math.sin(g.rotation.y)),rx=cs*.85+sn*1.1,rz=cs*1.1+sn*.85;c.min.x=g.position.x-rx;c.max.x=g.position.x+rx;c.min.z=g.position.z-rz;c.max.z=g.position.z+rz;});
  this.batteryCargo.visible=has(s,'courier-battery');if(s.gateBattery){this.scene.attach(this.batteryCargo);this.batteryCargo.position.copy(GATE_BATTERY);this.batteryCargo.rotation.set(0,0,0);}else if(s.cartLoaded){this.layout.carts[2].add(this.batteryCargo);this.batteryCargo.position.set(0,.695,-.2);this.batteryCargo.rotation.set(0,0,0);}else{this.scene.add(this.batteryCargo);this.batteryCargo.position.copy(COURIER_BATTERY);this.batteryCargo.rotation.set(0,0,0);}this.courier.visible=has(s,'repaired')&&(!has(s,'courier-battery')||s.courierExit<1);const courierPose=courierExitPose(has(s,'courier-battery')?s.courierExit:0);this.courier.position.set(courierPose.x,0,courierPose.z);for(const child of this.courier.children){child.position.y=.96+this.courierHop.lift;const sprite=child as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>;sprite.material.opacity=has(s,'courier-battery')?courierExitOpacity(s.courierExit):1;}
  this.visibleRules.forEach(({object,visible})=>object.visible=visible());
  this.cuttables.forEach(t=>{const progress=(s.cut[t.id]??0)/t.duration,cut=progress>=1;
   // The obstruction exists before its quest. Sawing permission never spawns geometry.
   t.mesh.visible=!cut;t.colliders.forEach(c=>c.enabled=!cut);
   const score=t.mesh.userData.sawScore as THREE.Group;score.visible=progress>0&&!cut;score.scale.x=Math.max(.05,Math.min(1,progress));
  });
 }
 update(dt:number,active:boolean,camera:THREE.PerspectiveCamera){
  const s=this.s,body=this.options.controller.body.position,tick=active?dt:0;this.time+=tick;this.noticeTime-=tick;
  if(!active){this.pause();}else if(this.dialogue.active){this.dialogue.resume();this.dialogue.update(dt);}
  if(this.dialogue.recorded)s.courierTime=this.dialogue.elapsed;
  this.options.audio.setNarrating(active&&this.dialogue.recorded);
  const play=active&&!this.dialogue.active&&s.departure===0;
  this.combat.quest.tickEffect(play?dt:0,n=>this.options.stats.heal(n));
  const done=completedMissions(s);
  if(play&&s.boxFall===0&&body.z< -3&&Math.abs(body.x-5.5)<7){s.boxFall=.001;this.companion.expressions?.request('look','store-boxes',this.layout.fallingBoxes.getWorldPosition(new THREE.Vector3()));this.sound.clank();this.message('Коробки срываются с верхней полки. Держитесь подальше от штабелей.');}
  if(play&&s.boxFall>0&&s.boxFall<1)s.boxFall=Math.min(1,s.boxFall+dt*.8);
  this.wetTimer-=tick;if(play&&this.wetTimer<=0){const near=Math.min(...this.creatures.targets.filter(t=>s.creatures[t.id]!=='dead').map(t=>Math.hypot(body.x-t.x,body.z-t.z)));this.sound.wet(near);this.wetTimer=2.5;}
  if(play&&s.paTime>0&&this.pa.paused&&!this.pa.ended)void this.pa.play().catch(()=>{});
  if(play&&has(s,'tech-door')&&s.cart[0]>=1&&body.z< -38&&body.x< -20&&s.collapse===0){s.collapse=.001;this.companion.expressions?.request('fear','store-collapse',this.layout.collapse.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,2,0)));this.sound.clank();this.message('Стеллаж падает! Восточный проход свободен.');}
  if(s.collapse>0&&s.collapse<1&&play)s.collapse=Math.min(1,s.collapse+dt*.6);
  if(s.pallet>0&&s.pallet<1&&play)s.pallet=Math.min(1,s.pallet+dt*.8);
  if(play&&has(s,'generator')&&!has(s,'gen-failed')){s.lightTime=Math.min(12,s.lightTime+dt);s.generatorFuel=Math.max(0,s.generatorFuel-dt*.02);}
  if(done[4]&&done[5]&&!has(s,'repaired'))flag(s,'gen-failed');
  if(play&&has(s,'gen-failed')&&!has(s,'repaired')&&has(s,'repair-start')){
   const dead=(prefix:string)=>s.enemies.some(e=>e.id.startsWith(prefix))&&s.enemies.filter(e=>e.id.startsWith(prefix)).every(e=>e.hp<=0);
   if(s.repairWave===0){this.wave('store-repair-1',[[-32,-23],[-32,-14]]);s.repairWave=1;}
   if(s.repair>=12&&s.repairWave===1&&dead('store-repair-1')){this.wave('store-repair-2',[[-31,-20],[-33,-29],[-38,-12]]);s.repairWave=2;}
   if(this.options.controller.keys.has('KeyE')&&Math.hypot(body.x+41,body.z+22)<2.5)s.repair=Math.min(s.repairWave===1&&!dead('store-repair-1')?12:s.repairWave===2&&!dead('store-repair-2')?23.9:24,s.repair+dt);
   if(s.repair>=24&&s.repairWave===2&&dead('store-repair-2')){flag(s,'repaired');s.generatorFuel=100;this.message('Генератор восстановлен. В центральном проходе кто-то зовёт.');}
  }
  if(play&&has(s,'courier-met')&&!has(s,'checkout-spawned')&&body.x>25&&body.z> -10){flag(s,'checkout-spawned');this.wave('store-checkout',[[27,-5]]);}
  if(play&&has(s,'courier-battery')&&!has(s,'upper-ambush')&&body.y>3&&body.z< -60){flag(s,'upper-ambush');this.wave('store-upper',[[-15,-77,4],[-8,-84,4]]);}
  if(play&&s.cartLoaded&&s.cart[2]>.25&&!has(s,'delivery-ambush')){flag(s,'delivery-ambush');this.wave('store-delivery',[[-7,-65],[7,-75]]);}
  if(play&&s.gateBattery&&!has(s,'final-ambush')){flag(s,'final-ambush');this.wave('store-final',[[-8,-91],[8,-89]]);}
  this.sawing=false;
  if(play&&this.mouseHeld&&s.tool==='saw'&&has(s,'saw')&&s.fuel>0){
   this.sawing=this.creatures.saw(camera,dt);
   if(!this.sawing){const dir=new THREE.Vector3();camera.getWorldDirection(dir);const ray=new THREE.Ray(camera.position,dir);const t=this.cuttables.find(t=>t.enabled()&&(s.cut[t.id]??0)<t.duration&&camera.position.distanceTo(t.point)<3.6&&ray.distanceToPoint(t.point)<1.3&&t.point.clone().sub(camera.position).dot(dir)>0&&this.world.hasLineOfSight(camera.position,t.point,t.collider));
    if(t){const used=spendSaw(s,dt);s.cut[t.id]=(s.cut[t.id]??0)+used;this.sawing=used>0;if(s.cut[t.id]>=t.duration){t.onCut();this.sound.clank();this.options.save();}}
   }
   if(this.sawing){flag(s,'tutorial-cut');this.combat.vfx.burst(camera.position.clone().addScaledVector(new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),1.5),'dust');}
  }
  const previousGrab=this.creatures.grab;this.creatures.update(play?dt:0,this.time,body);
  if(this.creatures.grab){this.captureOrigin??={...this.creatures.grab.position};body.y=this.creatures.grab.position.y+Math.min(3.4,Math.max(.3,5.5-this.creatures.grab.position.y),this.creatures.grab.time*.85);camera.position.set(body.x,body.y+1.64,body.z);camera.rotation.z=Math.sin(this.time*7)*.025;}
  else if(previousGrab||this.captureOrigin){if(this.captureOrigin){Object.assign(body,this.captureOrigin);camera.position.set(body.x,body.y+1.64,body.z);}this.captureOrigin=undefined;camera.rotation.z=0;}
  // Player pushes, never a timed auto-delivery. Direction, proximity and collision all matter.
  if(play&&!this.creatures.grab&&this.options.controller.keys.has('KeyW')){
   const forward=new THREE.Vector3();camera.getWorldDirection(forward);
   for(let i=0;i<3;i++){
    if(i===2&&(!s.cartLoaded||s.pallet<1)||s.cart[i]>=1)continue;const g=this.layout.carts[i];if(Math.hypot(body.x-g.position.x,body.z-g.position.z)>2.9)continue;
    const p=i===2?deliveryPose(s.cart[2]):{x:g.position.x,z:g.position.z,yaw:Math.PI/2,length:6};const direction=new THREE.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw));if(forward.dot(direction)<.7)continue;
    if(!this.options.stats.spendStamina(dt*2))continue;const next=Math.min(1,s.cart[i]+dt*1.2/p.length);const pos=i===2?deliveryPose(next):{x:(i===0?-28:-8)+next*(i===0?6:5),z:i===0?-35:-45};const block=this.layout.cartBlocks[i];block.enabled=false;const free=this.world.canOccupy({x:pos.x,y:0,z:pos.z},.8,1.4);block.enabled=true;if(free)s.cart[i]=next;
   }
  }
  const repair=has(s,'gen-failed')&&!has(s,'repaired');this.druunLight.intensity=repair?25:0;
  const before=this.companion.root.position.clone(),companionTarget=s.paTime>0?new THREE.Vector3(36,0,-20):repair?new THREE.Vector3(-40,0,-20):new THREE.Vector3(body.x+1.5,body.y,body.z+2);
  const attacking=this.druunAssist.update(dt,play&&this.forest.crowbar&&!this.creatures.grab&&!repair&&s.paTime<=0,this.companion.root.position,body,s.enemies,this.world,this.companion.videos[3],id=>this.combat.companionStrike(this.companion.root.position,id));
  const scripted=repair||s.paTime>0,follow=scripted?this.companion.root.position.distanceTo(companionTarget)>1.5:this.druunMotion.follow(this.companion.root.position.distanceTo(new THREE.Vector3(body.x,body.y,body.z)));
  if(play&&!this.creatures.grab&&!attacking&&follow)this.companionNavigator.move(this.companion.root.position,companionTarget,3.6,dt);const moved=this.companion.root.position.distanceToSquared(before);
  if(play&&!repair&&s.paTime<=0){const gap=this.companion.root.position.distanceTo(new THREE.Vector3(body.x,body.y,body.z));this.companionStuck=gap>8&&moved<.00001?this.companionStuck+dt:0;if((gap>28||this.companionStuck>6)&&!this.inView(this.companion.root.position,camera)){const safe=this.returnSpot(body);if(safe){this.companion.root.position.set(safe.x,safe.y,safe.z);this.companionNavigator=new CollisionNavigator(this.world);this.companionStuck=0;}}}
  const singing=s.paTime>0&&this.companion.root.position.distanceTo(new THREE.Vector3(36,0,-20))<2;
  const locomotion=this.druunMotion.clip(Math.sqrt(moved),play?dt:0);
  this.companion.update(camera,singing?2:attacking?3:locomotion,active);if(singing){const clip=this.companion.videos[2];if(Number.isFinite(clip.duration)&&Math.abs(clip.currentTime-this.pa.currentTime)>.2)clip.currentTime=Math.min(this.pa.currentTime,Math.max(0,clip.duration-.01));}this.forest.companionPosition=this.companion.root.position.toArray() as [number,number,number];
  if(this.forest.rabbitTamed){this.rabbit.visible=true;if(play&&!this.creatures.grab){const prev=this.rabbit.position.clone();if(this.rabbit.position.distanceTo(new THREE.Vector3(body.x,body.y,body.z))>28){const spot=this.returnSpot(body);if(spot)this.rabbit.position.set(spot.x,spot.y,spot.z);}else if(this.rabbit.position.distanceTo(new THREE.Vector3(body.x,body.y,body.z))>2.3)this.rabbitNavigator.move(this.rabbit.position,body,3.8,dt);const moved=this.rabbit.position.distanceTo(prev),gap=this.rabbit.position.distanceTo(new THREE.Vector3(body.x,body.y,body.z));this.petStuck=gap>3&&moved<.00001?this.petStuck+dt:0;if(this.petStuck>6&&!this.inView(this.rabbit.position,camera)){const safe=this.returnSpot(body);if(safe){this.rabbit.position.set(safe.x,safe.y,safe.z);this.rabbitNavigator=new CollisionNavigator(this.world,.24,.8);this.petStuck=0;}}
   const lift=this.rabbitHop.update(moved>2?0:Math.min(.2,moved),dt);if(this.rabbit.children[0])this.rabbit.children[0].position.y=.65+lift;this.forest.rabbitPosition=this.rabbit.position.toArray() as [number,number,number];}this.rabbit.rotation.y=Math.atan2(camera.position.x-this.rabbit.position.x,camera.position.z-this.rabbit.position.z);}
  if(play)s.paTime=Math.max(0,s.paTime-dt);
  this.combat.distractAt(s.paTime>0?new THREE.Vector3(36,1.64,-21):null);
  this.combat.update(play&&!this.creatures.grab?dt:0,camera,false);
  this.combat.weapon.visible=s.tool==='crowbar'&&this.forest.equipped;this.saw.visible=s.tool==='saw'&&has(s,'saw');this.saw.position.set(.5,-.5,-.7).applyMatrix4(camera.matrixWorld);this.saw.quaternion.copy(camera.quaternion);if(this.sawing){this.saw.rotation.z+=Math.sin(this.time*80)*.02;this.noiseTimer-=tick;if(this.noiseTimer<=0){this.combat.attractNoise(camera.position,24);this.noiseTimer=1;}}
  this.layout.lamps.forEach(({light,material,section})=>{const on=has(s,'generator')&&!repair&&s.lightTime>section*1.3;const flicker=section===2?.84+Math.sin(this.time*19)*.12:1;light.intensity=on?95*flicker:0;material.emissiveIntensity=on?1.8*flicker:0;});
  this.sound.update(active,has(s,'generator')&&!repair,this.sawing,this.options.audio.values.muted?0:this.options.audio.values.effectsVolume);
  if(play&&!this.creatures.grab&&has(s,'courier-battery')&&s.courierExit<1){const before=s.courierExit;s.courierExit=advanceCourierDeparture(this.world,before,dt);this.courierHop.update((s.courierExit-before)*COURIER_EXIT_LENGTH,dt);if(s.courierExit===1)this.options.save();}
  this.courier.rotation.y=Math.atan2(camera.position.x-this.courier.position.x,camera.position.z-this.courier.position.z);this.options.stats.actionCostsEnabled=play;
  advanceStoreTracking(s);const q=this.quests.find(q=>q.id===s.tracked&&!q.done);this.navigation.update(tick,new THREE.Vector3(body.x,body.y,body.z),q?.goal??null,'',play&&!this.creatures.grab);
  const transition=storeTransition(this.missionSnapshot,s);this.missionSnapshot=completedMissions(s);if(transition){this.message(transition.title+' · '+transition.text);this.noticeTime=12;this.lastQuest=q?.id??'';}else if(q&&q.id!==this.lastQuest){this.message(q.title+' · '+q.objective);this.noticeTime=9;this.lastQuest=q.id;}
  if(s.departure>0&&active){s.departure+=dt;if(s.departure>6&&!s.completed){s.completed=true;this.options.save();}Object.assign(body,{x:0,y:0,z:-105.4});camera.position.set(0,1.64,-105.4);}
  this.sync();
 }
 private returnSpot(player:Vec3){for(const dx of [2.5,-2.5,0])for(const dz of [2.5,-2.5,4]){const p={x:player.x+dx,y:player.y,z:player.z+dz};if(Math.abs(p.x)<51&&p.z> -107&&p.z<13&&this.world.canStand(p,.32,1.8))return p;}return null;}
 private inView(position:THREE.Vector3,camera:THREE.Camera){const point=position.clone().add(new THREE.Vector3(0,.65,0)),ndc=point.clone().project(camera);return ndc.z>=-1&&ndc.z<1&&Math.abs(ndc.x)<1.1&&Math.abs(ndc.y)<1.1&&this.world.hasLineOfSight(camera.position,point);}
 restoreFollowers(){const body=this.options.controller.body.position;if(this.forest.rabbitTamed){const [x,y,z]=this.forest.rabbitPosition,p={x,y,z};const saved=Math.hypot(x-body.x,y-body.y,z-body.z)<12&&this.world.canStand(p,.24,.8);const safe=saved?p:this.returnSpot(body);if(safe)this.rabbit.position.set(safe.x,safe.y,safe.z);}}
 arrive(){this.forest.equipped=this.s.tool==='crowbar'&&this.forest.crowbar;this.scene.add(this.companion.root);const [x,y,z]=this.forest.companionPosition,p={x,y,z};const saved=has(this.s,'arrived')&&Math.abs(x)<51&&z> -107&&z<13&&this.world.canStand(p,.28,1.8);this.companion.root.position.set(saved?x:1.5,saved?y:0,saved?z:5);this.forest.companionPosition=this.companion.root.position.toArray() as [number,number,number];if(this.forest.rabbitTamed){this.scene.add(this.rabbit);this.rabbit.position.set(-1,0,5);}if(!has(this.s,'arrived')){flag(this.s,'arrived');this.options.battery.acquireFlashlight();this.options.battery.enabled=true;if(this.options.battery.charge<=0){this.options.battery.spares++;this.options.battery.replace();}}}

 dispose(){this.pause();this.disconnects.forEach(d=>d());this.dialogue.cancel();for(const a of [this.meeting,this.returning,this.pa]){a.pause();a.removeAttribute('src');a.load();}this.sound.dispose();this.combat.dispose();this.navigation.dispose();this.materials.dispose();}
}
