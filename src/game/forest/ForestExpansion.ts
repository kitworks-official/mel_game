import {PumpLever} from './PumpLever';
import {BreakableBoards} from './BreakableBoards';
import * as THREE from 'three';
import {CollisionWorld} from '../collision';
import {StaticBatch} from '../district/StaticBatch';
import {addMapSign} from '../district/InteriorSystem';
import {ForestPalette} from './ForestMaterials';
import type {ForestSave} from './ForestState';
export const EXTRA_CLEARINGS=[[-29,-25],[-12,-40],[20,-29],[25,-29],[51,-29],[-14,17],[-31,-52]] as const;
export const EXTRA_PATHS=[[[ -26,-4],[-34,-28]],[[-34,-28],[-40,-44]],[[-40,-44],[-31,-52]],[[-31,-52],[-8,-58]],[[-8,-58],[0,-72]],[[26,-14],[20,-29]],[[20,-29],[25,-29]],[[-15,-13],[-12,-40]],[[36,-36],[51,-29]]] as const;
/** Compact set pieces within the current map bounds; no new scene, interaction or save system. */
export class ForestExpansion{
 readonly pumpStarter:PumpLever;readonly root=new THREE.Group();readonly rabbitGate:THREE.Mesh;readonly pumpGate:THREE.Mesh;readonly flood:THREE.Mesh;readonly cart=new THREE.Group();readonly valves:THREE.Mesh[]=[];readonly signal:THREE.Mesh;readonly niche:THREE.Mesh;readonly orderBoards:THREE.Group;readonly boards:BreakableBoards;
 private rabbitBlock;private pumpBlock;private cartBlock;
 constructor(scene:THREE.Scene,world:CollisionWorld,palette:ForestPalette){
  scene.add(this.root);this.root.name='Optional technical sites';
  const wood=palette.material('wood',1),metal=palette.material('metal',1),rust=palette.material('rust',1),concrete=palette.material('concrete',2);
  const batch=new StaticBatch(this.root,{wood,metal,rust,concrete},world);
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,material='metal',solid=false)=>batch.box({x,y,z,w,h,d,material,solid});
  // Pump service bay: open south, same old infrastructure and no invented actors.
  box(-29,.06,-25,9,.12,7,'concrete');box(-29,1.4,-28,9,2.8,.25,'concrete',true);box(-33.4,1.4,-27.6,.25,2.8,.8,'concrete',true);box(-24.6,1.4,-26,.25,2.8,4,'concrete',true);box(-29,3,-26,9.4,.16,4.5,'rust');
  for(let i=0;i<3;i++){const x=-31+i*2;box(x,1.3,-27.6,.18,2.4,.18,'rust');const wheel=new THREE.Mesh(new THREE.TorusGeometry(.27,.035,6,16),metal);wheel.position.set(x,1.4,-27.3);this.root.add(wheel);this.valves.push(wheel);wheel.add(new THREE.Mesh(new THREE.BoxGeometry(.48,.04,.04),metal));const indicator=new THREE.Mesh(new THREE.SphereGeometry(.05,6,4),new THREE.MeshBasicMaterial({color:'#b37b68'}));indicator.position.z=.04;indicator.name='valve-indicator';wheel.add(indicator);}
  this.pumpStarter=new PumpLever(metal,rust);this.root.add(this.pumpStarter.root);
  const glass=new THREE.MeshBasicMaterial({color:'#33483b',transparent:true,opacity:.42,depthWrite:false});this.flood=new THREE.Mesh(new THREE.PlaneGeometry(22,1.7),glass);this.flood.rotation.x=-Math.PI/2;this.flood.name='Drain water / horizontal surface contained by rails';this.flood.position.set(-20,.035,-55);this.root.add(this.flood);
  for(const z of [-54,-56])box(-20,.1,z,24,.15,.15,'rust');
  this.rabbitGate=new THREE.Mesh(new THREE.BoxGeometry(5.5,1.5,.16),wood);this.rabbitGate.position.set(-32.7,.75,-20.3);this.root.add(this.rabbitGate);this.rabbitBlock=world.addBox(-32.7,.75,-20.3,5.5,1.5,.16,'rabbit shortcut latch');
  this.pumpGate=new THREE.Mesh(new THREE.BoxGeometry(.2,1.7,4.5),rust);this.pumpGate.position.set(-30,.85,-52.5);this.root.add(this.pumpGate);this.pumpBlock=world.addBox(-30,.85,-52.5,.2,1.7,4.5,'drain service gate');
  this.pumpGate.name='Drain sluice / gate retained inside guide frame';
  // The existing raised gate is a sluice, not a floating blank sign. Fixed guides stay out of its opening.
  for(const z of [-54.95,-50.05]){box(-30,2.4,z,.32,4.8,.28,'metal',true);box(-30,.13,z,.9,.26,.9,'concrete');}
  box(-30,4.85,-52.5,.4,.24,5.35,'metal');box(-30,4.45,-52.5,.07,.65,.07,'metal');
  for(const z of [-1.95,-.65,.65,1.95]){const rib=new THREE.Mesh(new THREE.BoxGeometry(.27,1.6,.055),metal);rib.position.z=z;this.pumpGate.add(rib);}
  for(const y of [-.78,.78]){const rim=new THREE.Mesh(new THREE.BoxGeometry(.28,.09,4.5),metal);rim.position.y=y;this.pumpGate.add(rim);}

  // Courier's abandoned service alcove: crowbar boards and three low jumpable steps.
  box(-12,.07,-40,7,.14,6,'concrete');box(-15,1,-40,.2,2,6,'concrete',true);box(-9,1,-40,.2,2,6,'concrete',true);box(-12,1,-43,6,2,.2,'concrete',true);
  this.boards=new BreakableBoards(this.root,world,palette);this.orderBoards=this.boards.root;
  box(-12,.75,-41,2,1.5,.65,'concrete',true);
  box(-12,.25,-38,3,.5,.6,'concrete',true);box(-12,.5,-40,2,1,.7,'concrete',true);box(-12,1.1,-42,.8,.5,.7,'wood');
  // Numbered inspection niche and a capped observation pipe, not invisible interaction points.
  const nicheFrame=new THREE.Mesh(new THREE.BoxGeometry(.9,.85,.22),metal);nicheFrame.position.set(-32,1,-27.75);this.root.add(nicheFrame);
  this.niche=new THREE.Mesh(new THREE.BoxGeometry(.74,.7,.06),rust);this.niche.position.set(-32,1,-27.6);this.root.add(this.niche);
  addMapSign(this.root,'17','',48,8.65,-4.25,.3,0);addMapSign(this.root,'17','→ ЛОТОК',47,.55,17,.5,0);
  addMapSign(this.root,'17','17 · 17',-32,1,-27.55,.55,0);
  const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,1.6,14,1,true),rust.clone());pipe.name='Capped inspection pipe / supported on concrete saddles';(pipe.material as THREE.Material).side=THREE.DoubleSide;pipe.rotation.x=Math.PI/2;pipe.position.set(-31,1.3,-52.9);this.root.add(pipe);
  const cap=new THREE.Mesh(new THREE.CircleGeometry(.33,16),metal);cap.position.set(-31,1.3,-53.6);this.root.add(cap);
  for(const z of [-53.4,-52.4]){box(-31,.48,z,.7,.96,.24,'concrete');const saddle=new THREE.Mesh(new THREE.TorusGeometry(.37,.04,6,18),metal);saddle.position.set(-31,1.3,z);this.root.add(saddle);}
  const mouth=new THREE.Mesh(new THREE.TorusGeometry(.35,.045,6,18),metal);mouth.position.set(-31,1.3,-52.1);this.root.add(mouth);

  // Cable cart has actual wheels, drum and frame. It moves five metres into a socket.
  const body=new THREE.Mesh(new THREE.BoxGeometry(1,.22,1),metal);this.cart.add(body);for(const x of [-.48,.48])for(const z of [-.4,.4]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.10,10),rust);wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.18,z);this.cart.add(wheel);}const drum=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.65,16),rust);drum.rotation.z=Math.PI/2;drum.position.y=.4;this.cart.add(drum);const brake=new THREE.Mesh(new THREE.BoxGeometry(.18,.35,.26),rust);brake.name='crowbar-brake';brake.position.set(-.6,.3,0);this.cart.add(brake);this.root.add(this.cart);this.cartBlock=world.addBox(20,.55,-29,1,1.1,1,'cable cart');
  for(const z of [-29.7,-28.3])box(22.5,.07,z,7,.12,.1,'metal');box(26,.7,-29,.5,1.4,1.4,'concrete',true);
  this.signal=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:'#8a3931'}));this.signal.position.set(25.7,1.4,-29);this.root.add(this.signal);
  // Arena cover deliberately leaves multiple exits. Medium throw props are added to FogCombat's existing pool.
  for(const [x,z]of [[48,-32],[54,-28],[49,-25],[-16,19],[-12,15]])box(x,.6,z,1.6,1.2,.9,'concrete',true);
  box(-.5,.7,-4.9,1.2,.1,.8,'wood',true);
  const kettle=new THREE.Mesh(new THREE.CylinderGeometry(.16,.22,.36,12),metal);kettle.position.set(-.5,.94,-4.8);this.root.add(kettle);const handle=new THREE.Mesh(new THREE.TorusGeometry(.23,.02,5,12,Math.PI),rust);handle.position.set(-.5,1.1,-4.8);this.root.add(handle);
  box(1.9,.48,4,3,.12,1,'wood',true);
  // Visual-only clues: repeated number and dry sole marks; no explanation of Fog origins.
  for(let i=0;i<9;i++)box(-29+i*.6,.081,-25+(i%2)*.26,.19,.015,.36,'wood');
  batch.flush(false);
  for(const [title,sub,x,z]of [['I · II · III','I + III · II — СЛИВ',-26,-27.5],['КАБЕЛЬ','ТОРМОЗ → ГНЕЗДО',26,-28.1],['ЗАКАЗ','ВЕРНУТЬ ДОДУ',-14,-42.75]] as const)addMapSign(this.root,title,sub,x,2.1,z,1.6,0);
 }
 update(s:ForestSave,dt=0){this.pumpStarter.update(s.secrets.includes('pump-running'));this.niche.rotation.y=s.secrets.includes('reward-echo')?1.3:0;this.boards.update(s,dt);const rabbit=s.secrets.includes('reward-rabbit'),pump=s.secrets.includes('reward-pump');this.rabbitGate.visible=!rabbit;this.rabbitBlock.enabled=!rabbit;this.pumpGate.position.y=pump?3.5:.85;this.pumpBlock.enabled=!pump;this.flood.visible=!pump;
 this.cart.getObjectByName('crowbar-brake')!.visible=!s.secrets.includes('cart-released');
 this.cart.position.set(20+s.cartProgress,.4,-29);this.cartBlock.min.x=19.5+s.cartProgress;this.cartBlock.max.x=20.5+s.cartProgress;
 for(let i=0;i<3;i++){const wheel=this.valves[i];wheel.rotation.z=s.pumpValves[i]?Math.PI/2:0;((wheel.getObjectByName('valve-indicator') as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(s.pumpValves[i]?'#a3ba85':'#b37b68');}
 (this.signal.material as THREE.MeshBasicMaterial).color.set(s.secrets.includes('reward-battery')?'#9dd4a1':'#8a3931');
 }
}
