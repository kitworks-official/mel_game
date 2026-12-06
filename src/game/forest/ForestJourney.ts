import {GREENHOUSE_BAYS,GREENHOUSE_SLOTS,DECORATIVE_SPROUTS} from './GreenhouseLayout';
import {CHASM} from './RavineGeometry';
import * as THREE from 'three';
import {CollisionWorld} from '../collision';
import {ForestPalette} from './ForestMaterials';
import {StaticBatch} from '../district/StaticBatch';
import type {ForestSave} from './ForestState';
export const JOURNEY_LANDMARKS={greenhouse:[-83,-17],service:[-82,-69],ravine:[87,-89]} as const;
export const JOURNEY_PATHS=[[[ -26,-4],[-57,-8]],[[-57,-8],[-83,-7]],[[-83,-7],[-83,-17]],[[-83,-29],[-82,-60]],[[-82,-60],[-82,-69]],[[-82,-75],[-65,-114]],[[-65,-114],[54,-118]],[[54,-118],[70,-98]],[[70,-98],[72,-86]],[[72,-86],[104,-86]],[[104,-86],[113,-80]],[[113,-80],[114,-56]],[[72,-86],[62,-64]],[[62,-64],[36,-36]],[[-57,-8],[-40,-31]]] as const;
export const JOURNEY_CLEARINGS=[[-83,-17],[-82,-69],[73,-86],[106,-86],[105,-58],[-65,-114],[54,-118]] as const;
export function journeyComplete(s:ForestSave){return s.secrets.includes('ravine-power');}
export function mainPreparation(s:ForestSave){return journeyComplete(s)&&s.secrets.includes('cable-connected')&&s.firstFog&&(s.secrets.includes('legacy-components')||['lowland','tower','tower-mixed'].every(id=>s.enemies.some(e=>e.id===id&&e.hp<=0)));}
/** Main-route infrastructure. Uses existing flags, inventory and interaction triggers, not a parallel quest engine. */
export class ForestJourney{
 readonly root=new THREE.Group();readonly irrigation:THREE.Mesh[]=[];readonly relays:THREE.Mesh[]=[];readonly bridge:THREE.Mesh;private bridgeBlock;readonly counterweight:THREE.Mesh;readonly bridgeHandle=new THREE.Group();private handleBlock;private rope:THREE.Mesh;private rails:ReturnType<CollisionWorld['addBox']>[]=[];
 constructor(scene:THREE.Scene,world:CollisionWorld,p:ForestPalette){
  scene.add(this.root);this.root.name='Greenhouse, service grounds and deep ravine';
  const wood=p.material('wood',1.5),metal=p.material('metal',1),rust=p.material('rust',1),stone=p.material('rock',2),earth=p.material('ground',2),glass=new THREE.MeshStandardMaterial({color:'#89aba2',transparent:true,opacity:.19,roughness:.4,side:THREE.DoubleSide,depthWrite:false}),b=new StaticBatch(this.root,{wood,metal,rust,stone,earth},world),box=(x:number,y:number,z:number,w:number,h:number,d:number,m='metal',solid=false)=>b.box({x,y,z,w,h,d,material:m,solid});
  // Three open greenhouse bays: propagation beds, irrigation aisle and a collapsed supplies bay.
  for(const x of GREENHOUSE_BAYS){box(x,.055,-18,7,.11,22,'stone');for(const xx of [x-3.4,x+3.4])for(const z of [-28,-20,-12,-7])box(xx,2,z,.09,4,.09,'rust',true);for(const z of [-28,-20,-12,-7]){b.beam(new THREE.Vector3(x-3.5,4,z),new THREE.Vector3(x,5.2,z),.09,'metal');b.beam(new THREE.Vector3(x,5.2,z),new THREE.Vector3(x+3.5,4,z),.09,'metal');}for(const xx of [x-3.5,x+3.5]){const pane=new THREE.Mesh(new THREE.PlaneGeometry(6,3.1),glass);pane.position.set(xx,2.3,-16);pane.rotation.y=Math.PI/2;this.root.add(pane);}
   for(const xx of [x-2.1,x+2.1]){box(xx,.35,-19,1.5,.7,14,'wood',true);box(xx,.71,-19,1.3,.025,13.8,'earth');for(const slot of GREENHOUSE_SLOTS.filter(s=>s.x===xx)){box(xx,.75,slot.z,.6,.05,.6,'earth');if(DECORATIVE_SPROUTS.includes(slot))box(xx,.9,slot.z,.12,.38,.12,'wood');}}
   box(x,2.8,-28,7,.1,.1);box(x,.25,-28,7,.5,.2,'stone',true);
  }
  for(const z of [-13,-24]){box(-83,1,z,.12,2,.12,'rust');const wheel=new THREE.Mesh(new THREE.TorusGeometry(.28,.035,6,16),metal);wheel.position.set(-83,1.3,z+.12);this.root.add(wheel);this.irrigation.push(wheel);box(-83,.12,z,7,.09,.09,'metal');}
  box(-74,.7,-26,2.3,1.4,1,'wood',true);box(-74,1.43,-26,2.5,.06,1.2,'wood');
  // Surviving roof panes alternate with missing ones; young leaves still grow in the irrigated beds.
  const leaves=new THREE.InstancedMesh(new THREE.SphereGeometry(.14,5,4),new THREE.MeshStandardMaterial({color:'#66804e',roughness:1}),DECORATIVE_SPROUTS.length*3),leafTransform=new THREE.Object3D();let leafCount=0;
  for(const x of GREENHOUSE_BAYS){for(const side of [-1,1])for(let section=0;section<3;section++)if((section+(x===-83?1:0)+(side===1?1:0))%3!==0){const pane=new THREE.Mesh(new THREE.PlaneGeometry(3.65,5.8),glass);pane.position.set(x+side*1.75,4.6,-24+section*7);pane.rotation.set(-Math.PI/2,side*-.33,0);this.root.add(pane);}for(const {x:plantX,z} of DECORATIVE_SPROUTS.filter(s=>s.bay===x))for(const branch of [-1,0,1]){leafTransform.position.set(plantX+branch*.13,.98,z);leafTransform.rotation.set(branch*.4,z*.7,branch*.6);leafTransform.scale.set(.9,.25,1.8);leafTransform.updateMatrix();leaves.setMatrixAt(leafCount++,leafTransform.matrix);}}
  leaves.name='Greenhouse leaves / three per planted slot';leaves.count=leafCount;leaves.computeBoundingSphere();this.root.add(leaves);
  const tank=new THREE.Mesh(new THREE.CylinderGeometry(1,1,2.5,12),metal);tank.position.set(-97,1.25,-26);this.root.add(tank);world.addBox(-97,1.25,-26,2,2.5,2,'greenhouse water tank');box(-95,.14,-26,2,.16,.16,'rust');
  // Abandoned service grounds with real cover, a relay bank and narrow/outer approaches.
  for(const [x,z,w,d]of [[-89,-65,5,4],[-74,-72,6,3],[-86,-78,4,3],[-77,-62,2,6]]){box(x,.9,z,w,1.8,d,'rust',true);box(x,1.85,z,w+.2,.1,d+.2,'metal');}
  box(-82,1.5,-73,5,3,.25,'metal',true);for(let i=0;i<3;i++){const mesh=new THREE.Mesh(new THREE.BoxGeometry(.22,.65,.16),rust);mesh.position.set(-83.5+i*1.5,1.3,-72.7);this.root.add(mesh);this.relays.push(mesh);box(-83.5+i*1.5,.8,-72.7,.6,.08,.3,'wood');}
  // A genuine terrain cut, not two raised blocks above an invisible ground plane.
  const vertices:number[]=[],uv:number[]=[];
  const quad=(a:number[],b:number[],c:number[],d:number[])=>{for(const p of [a,b,c,a,c,d]){vertices.push(...p);uv.push(p[0]*.16,p[2]*.16+p[1]*.1);}};
  for(let z=CHASM.minZ;z<CHASM.maxZ;z+=8){const end=Math.min(CHASM.maxZ,z+8),j=Math.sin(z*.37)*.6,k=Math.sin(end*.37)*.6;
   quad([76,0,z],[76,0,end],[81+k,-24,end],[81+j,-24,z]);
   quad([100,0,end],[100,0,z],[95-j,-24,z],[95-k,-24,end]);
  }
  const cliff=new THREE.BufferGeometry();cliff.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));cliff.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));cliff.computeVertexNormals();const cliffMaterial=stone.clone();cliffMaterial.side=THREE.DoubleSide;const slopes=new THREE.Mesh(cliff,cliffMaterial);slopes.name='Open chasm / 24m exposed rock walls';this.root.add(slopes);
  const bottom=new THREE.Mesh(new THREE.PlaneGeometry(24,222),new THREE.MeshStandardMaterial({color:'#111a17',roughness:1}));bottom.rotation.x=-Math.PI/2;bottom.position.set(88,-24.2,-29);this.root.add(bottom);
  // Deep retaining ledges are below the fall-recovery threshold, never an invisible y=0 floor.
  world.addBox(77.2,-17,-29,2.4,18,222,'west deep cliff');world.addBox(98.8,-17,-29,2.4,18,222,'east deep cliff');
  this.bridge=new THREE.Mesh(new THREE.BoxGeometry(34,.24,3.6),wood);this.bridge.position.set(87,0,-86);this.root.add(this.bridge);this.bridgeBlock=world.addBox(87,0,-86,34,.24,3.6,'ravine bridge');
  for(const x of [73.5,102.5]){box(x,-.6,-86,3,1.2,4.4,'stone',true);for(const z of [-88.1,-83.9])box(x,.85,z,.22,1.7,.22,'wood',true);}
  // Rails and slats belong to the moving bridge, so no invisible guard rail spans an unrepaired gap.
  for(const z of [-1.8,1.8]){const rail=new THREE.Mesh(new THREE.BoxGeometry(34,.09,.1),metal);rail.position.set(0,1.05,z);this.bridge.add(rail);this.rails.push(world.addBox(87,.7,-86+z,34,1.4,.1,'bridge guard rail'));}
  for(let x=-16;x<=16;x+=2){const post=new THREE.Mesh(new THREE.BoxGeometry(.08,1,.08),rust);post.position.set(x,.58,1.8);this.bridge.add(post);const other=post.clone();other.position.z=-1.8;this.bridge.add(other);}
  this.counterweight=new THREE.Mesh(new THREE.BoxGeometry(1.2,1.5,1.2),stone);this.counterweight.position.set(71,3,-90);this.root.add(this.counterweight);
  for(const x of [70,73.5])box(x,1.7,-90,.16,3.4,.16,'wood');box(71.75,3.4,-90,4,.15,.2,'metal');
  // Wide far-bank encounter, 5.5m minimum from the void, with a buffered approach from the bridge.
  for(const z of [-76,-69,-62,-55,-48]){box(102,1,z,1.4,2,5.8,'stone',true);box(121.8,1,z,1,2,5.8,'stone',true);}
  box(114,1.1,-53,2,2.2,.4,'metal',true);box(113.6,1.35,-52.75,.25,.6,.15,'rust');
  for(const [x,z]of [[109,-72],[118,-55]])box(x,.5,z,1.5,1,1,'stone',true);
  this.rope=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1,6),metal);this.rope.position.set(71,3.3,-90);this.root.add(this.rope);
  // Ground-level winch trolley moves with W; its collider keeps the pushing player behind the handle.
  this.bridgeHandle.name='Bridge winch trolley';this.root.add(this.bridgeHandle);
  const frame=new THREE.Mesh(new THREE.BoxGeometry(1.2,.8,1),rust);frame.position.y=.4;this.bridgeHandle.add(frame);const handle=new THREE.Mesh(new THREE.TorusGeometry(.3,.035,6,16),metal);handle.position.set(0,1,.52);this.bridgeHandle.add(handle);this.handleBlock=world.addBox(72,.45,-92,1.2,.9,1,'bridge winch trolley');
  for(const x of [71.3,72.7])box(x,.06,-94, .1,.12,7,'metal');
  for(const [x,z]of [[-63,-109],[-30,-116],[18,-117],[58,-111]])box(x,.6,z,2,1.2,1.2,'stone',true);
  b.flush(false);
 }
 update(s:ForestSave){this.irrigation.forEach((m,i)=>m.rotation.z=s.secrets.includes(`irrigation-${i}`)?Math.PI/2:0);this.relays.forEach((m,i)=>m.rotation.z=s.secrets.includes(`relay-${i}`)?-.8:.8);const deployed=s.bridgeProgress>=4;const angle=(1-s.bridgeProgress/4)*Math.PI*.4;this.bridge.rotation.z=angle;this.bridge.position.set(70+17*Math.cos(angle),17*Math.sin(angle),-86);this.bridge.visible=true;this.bridgeBlock.enabled=deployed;this.rails.forEach(c=>c.enabled=deployed);this.counterweight.position.y=2.5-s.bridgeProgress*.3;const top=this.counterweight.position.y+.75;this.rope.position.y=(3.4+top)/2;this.rope.scale.y=Math.max(.05,3.4-top);this.bridgeHandle.position.set(72,0,-92-s.bridgeProgress);this.handleBlock.min.z=-92.5-s.bridgeProgress;this.handleBlock.max.z=-91.5-s.bridgeProgress;}
}
