import * as THREE from 'three';
import {CollisionWorld} from '../collision';
import {StaticBatch} from '../district/StaticBatch';
import {addStoreSign as addMapSign} from './StoreSigns';
import {boxPart,pipe} from '../forest/ForestModels';
import {StoreModels} from './StoreModels';
import {dressStore} from './StoreDressing';
import {createStoreBarriers} from './StoreBarriers';
import {StoreMaterials} from './StoreMaterials';
import logo from '../../../assets/static/лого_светофор.png';
export const STORE_SPAWN={x:0,y:0,z:6};
export const STORE_AREAS=[{id:'hall',name:'Торговый зал',x:0,z:-10},{id:'warehouse',name:'Склад',x:-30,z:-55},{id:'cold',name:'Холодильные камеры',x:30,z:-53},{id:'tech',name:'Техническая',x:-42,z:-23},{id:'checkout',name:'Кассы',x:35,z:0},{id:'receiving',name:'Приёмка',x:0,z:-92},{id:'upper',name:'Верхние полки',x:-20,z:-77},{id:'office',name:'Директорская',x:41,z:-22}] as const;
export function makeCart(p:StoreMaterials){
 const g=new THREE.Group();g.name='Warehouse trolley / steer by facing and W';const m=p.material('steel'),wood=p.material('wood','#a7946b');
 boxPart(g,0,.38,0,1.7,.14,2.2,m);for(const x of [-.7,.7])for(const z of [-.85,.85]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.11,12),p.material('rubber','#343a36'));wheel.rotation.z=Math.PI/2;wheel.position.set(x,.19,z);g.add(wheel);}
 for(const x of [-.73,.73])pipe(g,new THREE.Vector3(x,.45,1),new THREE.Vector3(x,1.25,1),.035,m);pipe(g,new THREE.Vector3(-.73,1.25,1),new THREE.Vector3(.73,1.25,1),.035,m);boxPart(g,0,.57,-.2,1.35,.25,1.5,wood);return g;
}
export function createStoreLayout(scene:THREE.Scene,world:CollisionWorld,p:StoreMaterials){
 const root=new THREE.Group();root.name='Svetofor / authored warehouse environment';scene.add(root);
 const mats={floor:p.material('floor','#d4d5ca',4),wall:p.material('wall','#bdc0ac',3),steel:p.material('steel'),rust:p.material('steel','#86644b'),card:p.material('cardboard'),wood:p.material('wood'),goods:p.material('plastic'),dark:p.material('steel','#45584f'),frost:p.material('frost')};
 const models=new StoreModels(p);const barriers=createStoreBarriers(root,world,mats);
 const b=new StaticBatch(root,mats,world),box=(x:number,y:number,z:number,w:number,h:number,d:number,m='steel',solid=false)=>b.box({x,y,z,w,h,d,material:m,solid});
 box(0,-.1,-47,104,.2,122,'floor');for(const x of [-52,52])box(x,4,-47,.5,8,122,'wall',true);for(const z of [14,-108])box(0,4,z,104,8,.5,'wall',true);
 box(0,8.15,-47,104,.3,122,'dark',true);
 // Steel roof trusses and rain-damaged services remain legible in the flashlight.
 for(let z=7;z> -108;z-=12){box(0,7.4,z,103,.22,.22,'steel');for(let x=-48;x<50;x+=12){b.beam(new THREE.Vector3(x,6.65,z),new THREE.Vector3(x+6,7.85,z),.1,'steel');b.beam(new THREE.Vector3(x+6,7.85,z),new THREE.Vector3(x+12,6.65,z),.1,'steel');}}
 for(const x of [-48,0,48])for(const z of [-14,-42,-78])box(x,3.8,z,.36,7.6,.36,'steel',true);
 const shelf=(x:number,z:number,length=12,height=3.1,goods=true,target:THREE.Group=root,solid=true)=>{
  if(solid)world.addBox(x,height/2,z,2.4,height,length,'stock shelving');
  const batch=target===root?b:new StaticBatch(target,mats);
  const part=(px:number,py:number,pz:number,w:number,h:number,d:number,m:string)=>batch.box({x:px,y:py,z:pz,w,h,d,material:m});
  for(const xx of [-1.15,1.15])for(let zz=-length/2;zz<=length/2;zz+=3){part(x+xx,height/2,z+zz,.085,height,.085,'steel');for(let yy=.4;yy<height;yy+=.7)part(x+xx,yy,z+zz,.14,.07,.14,'rust');}
  const contents=target===root?models:new StoreModels(p);
  const retail=height<3.2,assortments=[['tin','jar','carton'],['packet','milk','carton'],['bottle','packet','carton'],['jar','tin','crate']] as const,department=[-24,-12,12,24].indexOf(x);
  let level=0;for(let y=.32;y<height-.45;y+=.75,level++){part(x,y,z,2.45,.07,length,'steel');let slot=0;for(let zz=-length/2+.5;goods&&zz<length/2-.3;zz+=retail?.54:1.1,slot++){
   if((slot+level*3+Math.abs(x))%19===0)continue; // small, intentional sold-out spaces
   for(const side of [-1,1]){const kind=retail?assortments[Math.max(0,department)][(level+Math.floor(slot/4))%3]:'carton';contents.place(kind,x+side*.66,y+.036,z+zz,retail&&kind!=='carton'?1.22:1,side*Math.PI/2,(slot+level+Math.abs(x))%4);}
  }}
  if(target!==root)contents.flush(target);
  for(const zz of [-length/2,length/2]){batch.beam(new THREE.Vector3(x-1.15,.3,z+zz),new THREE.Vector3(x+1.15,height-.2,z+zz),.04,'steel');}
  if(target!==root)batch.flush(false);
 };
 // Long shop aisles, cross aisles and different merchandise heights, never random obstacles.
 for(const x of [-24,-12,12,24])for(const z of [-10,-26])shelf(x,z,10,2.8);
 for(const x of [-43,-24])for(const z of [-56,-74])shelf(x,z,12,z===-56?3.5:5.6);
 const pallet=(x:number,z:number,w=2.4,d=2.2,load=true)=>{
  box(x,.14,z,w,.12,d,'wood');for(const xx of [-w*.35,0,w*.35])box(x+xx,.24,z,.18,.15,d,'wood');for(let zz=-d*.45;zz<d*.5;zz+=.32)box(x,.36,z+zz,w,.08,.23,'wood');
  if(load){world.addBox(x,.9,z,w,1.8,d,'pallet cargo');for(let i=0;i<4;i++){let base=.41;for(let j=0;j<2;j++){const v=(i+j)%4;models.place('carton',x+(i%2-.5)*w*.48,base,z+(Math.floor(i/2)-.5)*d*.48,1.35,0,v);base+=[.38,.62,.32,.5][v]*1.35;}}}
 };
 for(const [x,z]of [[-33,-48],[-16,-53],[-46,-92],[39,-88],[30,-94],[-17,-94]])pallet(x,z);
 // Technical corridor: locked shutter to warehouse, broad alternate route after shelf collapse.
 for(const x of [-45,-39]){box(x,.45,-28,3,.9,1.3,'steel',true);box(x,1,-28,3.2,.12,1.5,'dark');}
 const generator=new THREE.Group();generator.name='Diesel generator / independent fuel supply';generator.position.set(-44,0,-23);root.add(generator);
 boxPart(generator,0,.25,0,4,.3,2.1,mats.dark);boxPart(generator,.4,.95,0,2.6,1.1,1.65,mats.steel);
 const engine=new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,1.4,16),mats.rust);engine.rotation.z=Math.PI/2;engine.position.set(-1.1,1,0);generator.add(engine);
 for(let i=0;i<9;i++)boxPart(generator,.1+i*.25,1,.85,.09,.8,.08,mats.dark);
 pipe(generator,new THREE.Vector3(1.1,1.4,0),new THREE.Vector3(1.1,3.4,-.5),.09,mats.rust);pipe(generator,new THREE.Vector3(1.1,3.4,-.5),new THREE.Vector3(0,3.4,-.5),.09,mats.rust);
 world.addBox(-44,.8,-23,4.1,1.6,2.2,'generator');
 for(let i=0;i<3;i++){box(-40+i,1.3,-28,.6,1,.2,'dark');box(-40+i,1.3,-27.8,.08,.5,.2,'rust');addMapSign(root,['I','II','III'][i],'',-40+i,2,-27.8,.5);}
 addMapSign(root,'II → I → III','ПУСК / ПОСЛЕ УСТАНОВКИ ПРЕДОХРАНИТЕЛЯ',-43,2.6,-29.84,3);
 // Cold rooms. Their walls have physical door openings and readable freezer hardware.
 for(const x of [18,35,51])box(x,2.6,-56,.25,5.2,38,'frost',true);
 for(const z of [-37,-56,-75])for(const x of [21.5,31.5,38.5,48.5])box(x,2.6,z,6.5,5.2,.22,'frost',true);
 for(const z of [-37,-56,-75])for(const x of [26.5,43.5]){box(x,4.6,z,3.4,1.2,.4,'steel');for(const side of [-1,1]){box(x+side*1.5,2,z,.15,4,.3,'steel');box(x+side*1.2,1.6,z+.19,.05,.6,.08,'rust');}}
 for(const x of [21,31,39,49]){world.addBox(x,.93,-65,1.2,1.86,12,'cold storage rack');for(const dx of [-.54,.54])for(const z of [-70.7,-65,-59.3])box(x+dx,.94,z,.065,1.88,.065,'steel');for(const y of [.4,1.1,1.8])box(x,y,-65,1.2,.08,12,'frost');}
 for(const x of [24,44]){const unit=new THREE.Mesh(new THREE.BoxGeometry(3,.9,1.1),mats.steel);unit.position.set(x,4.4,-73);root.add(unit);for(const dx of [-.75,.75]){const fan=new THREE.Mesh(new THREE.TorusGeometry(.3,.04,6,16),mats.dark);fan.position.set(x+dx,4.4,-72.43);root.add(fan);}}
 // Pickup fixtures keep the plan and service key on real surfaces rather than hovering in the aisle.
 box(-5,.8,1,1.5,.1,1,'steel');for(const x of [-5.6,-4.4])box(x,.4,1,.06,.8,.8,'steel');box(32,.6,-2,1.2,1.2,1,'steel',true);
 // Checkouts with conveyor rollers, scanners, register displays and basket rails.
 for(const x of [30,37,44]){box(x,.6,-1,2,1.2,5,'steel',true);box(x,1.23,-1,1.7,.08,4.5,'dark');for(let z=-2.8;z<1;z+=.3)box(x,1.29,z,1.6,.035,.06,'steel');box(x+.4,1.45,-2,.7,.35,.55,'goods');box(x+.5,1.85,-2,.65,.45,.08,'dark');box(x+.5,1.85,-1.94,.5,.3,.02,'frost');addMapSign(root,'КАССА','НЕ РАБОТАЕТ',x,2.8,-3.2,1.4);}
 for(const z of [3,6])for(let x=29;x<48;x+=3)box(x,.7,z,.04,1.4,.04,'steel');
 box(33,2,-27.5,.22,4,9,'wall',true);box(33,2,-17.5,.22,4,3,'wall',true);for(const z of [-32,-16])box(42,2,z,18,4,.22,'wall',true);
 box(47,.45,-85,1.5,.9,1,'dark');box(47,.93,-85,1.55,.08,1.05,'steel');box(47,.6,-84.47,.18,.3,.06,'rust');addMapSign(root,'? × 5','',47,.7,-84.43,.6);
 // Office: safe, CCTV bank and PA microphone, all actual interaction fixtures.
 box(44,.8,-23,2,1.6,1.4,'dark',true);box(44,1.1,-22.25,1.6,1.2,.12,'steel');
 for(let i=0;i<3;i++){box(38+i*3,1.6,-28,2,1.4,.3,'dark');addMapSign(root,`КАМЕРА 0${i+1}`,'E — ЗАПИСЬ',38+i*3,1.6,-27.82,1.8);}
 box(36,.7,-21,2.5,1.4,1.2,'steel',true);pipe(root,new THREE.Vector3(36,1.4,-21),new THREE.Vector3(36,1.9,-21),.025,mats.steel);box(36,1.95,-21,.13,.23,.13,'dark');
 for(const [x,z]of [[-10,-8],[10,-70]]){box(x,5.7,z,.8,1.2,.5,'dark');for(let y=5.3;y<6.2;y+=.12)box(x,y,z+.28,.7,.025,.03,'steel');}
 // Upper level: stairs with <= .18 m risers, full collidable deck and railings (not a teleport).
 for(let i=0;i<24;i++)box(-35,(i+1)/12,-34-i*.5,3,(i+1)/6,.52,'steel',true);
 box(-35,3.9,-50,3,.2,8,'steel',true);box(-25,3.9,-55,23,.2,3,'steel',true);box(-15,3.9,-70,3,.2,30,'steel',true);box(-9,3.9,-84,15,.2,3,'steel',true);
 for(const z of [-53.5,-56.5]){if(z===-53.5)box(-23,4.65,z,19,.08,.06,'rust',true);else box(-27,4.65,z,19,.08,.06,'rust',true);for(let x=-36;x<-13;x+=2)box(x,4.35,z,.055,.9,.055,'steel');}
 for(const x of [-16.5,-13.5]){box(x,4.65,-70,.06,.08,26,'rust',true);for(let z=-58;z>-82;z-=3)box(x,4.35,z,.055,.9,.055,'steel');}
 for(const z of [-82.5,-85.5])box(z===-82.5?-7:-9,4.65,z,z===-82.5?11:15,.08,.06,'rust',true);
 box(-32.6,1.5,-65.5,.2,3,5,'steel',true);box(-27.4,1.5,-65.5,.2,3,5,'steel',true);box(-30,1.5,-68,5.4,3,.2,'steel',true);
 box(-30,.55,-65,1.8,.1,1.1,'steel');for(const x of [-30.8,-29.2])box(x,.25,-65,.055,.5,1,'steel');box(29,.65,-71,.6,.1,.5,'steel');for(const x of [28.75,29.25])box(x,.3,-71,.04,.6,.45,'steel');
 // Waist-high and full-height stock cover along the upper encounter, leaving a walkable lane.
 for(const z of [-63,-75]){world.addBox(-15.8,4.9,z,1.1,1.8,1.5,'upper strapped cases');box(-15.8,4.1,z,1.25,.2,1.7,'steel');}
 // Exit rails and shutter frames, loading dock bumpers, cable tray.

 for(const x of [-3,3])box(x,.14,-89,.12,.18,15,'rust');
 for(const x of [-47,47])pipe(root,new THREE.Vector3(x,6,7),new THREE.Vector3(x,6,-104),.1,mats.rust);
 // Split crates above the arrival aisle: one authored, harmless introductory collapse.
 const fallingBoxes=new THREE.Group();fallingBoxes.name='Arrival falling boxes';fallingBoxes.position.set(5.5,6,-5);root.add(fallingBoxes);
 for(let i=0;i<5;i++){const c=boxPart(fallingBoxes,(i%2-.5)*.8,Math.floor(i/2)*.6,Math.sin(i)*.5,.75,.55,.65,mats.card);c.rotation.y=i*.27;}
 const fallenBoxesBlock=world.addBox(5.5,.65,-5,1.8,1.3,1.8,'fallen arrival cartons');fallenBoxesBlock.enabled=false;
 // Meat-room nest, hanging cold-room cuts and frost-coated utility pipes.
 const flesh=p.material('meat'),nest=new THREE.Group();nest.name='Cold room ceiling nest';nest.position.set(28,0,-70);root.add(nest);
 for(let i=0;i<9;i++){const mass=new THREE.Mesh(new THREE.SphereGeometry(.45+i%3*.12,12,8),flesh);mass.scale.set(1,.45,1);mass.position.set(Math.sin(i*2.4)*1.4,.12+i*.015,Math.cos(i*2.4)*1.2);nest.add(mass);}
 for(let i=0;i<6;i++){const x=20.5+i*.5,z=-59;pipe(root,new THREE.Vector3(x,4.9,z),new THREE.Vector3(x,3.3,z),.025,mats.steel);const meat=new THREE.Mesh(new THREE.CapsuleGeometry(.24,.65,4,10),flesh);meat.position.set(x,2.9,z);meat.rotation.z=Math.sin(i)*.13;root.add(meat);}
 dressStore(root,world,p,models);models.flush(root);b.flush(true);
 const collapse=new THREE.Group();collapse.position.set(-28,0,-42);collapse.name='Falling warehouse rack';root.add(collapse);shelf(0,0,6,4.8,true,collapse,false);
 const collapseBlock=world.addBox(-28,2,-42,2.5,4,6,'fallen shelf detour');collapseBlock.enabled=false;
 const carts=[makeCart(p),makeCart(p),makeCart(p)];carts.forEach((g,i)=>{g.position.set(...([[-28,0,-35],[-8,0,-45],[0,0,-84]][i] as [number,number,number]));root.add(g);});
 const cartBlocks=carts.map(g=>world.addBox(g.position.x,.7,g.position.z,1.7,1.4,2.2,'movable trolley'));
 const cage=new THREE.Mesh(new THREE.BoxGeometry(5,3,.12,18,10,1),new THREE.MeshStandardMaterial({map:mats.steel.map,color:'#82998a',wireframe:true}));cage.position.set(-30,1.5,-63);root.add(cage);const cageBlock=world.addBox(-30,1.5,-63,5,3,.12,'tool cage');
 const palletDrop=new THREE.Group();palletDrop.position.set(-6,4,-84);root.add(palletDrop);for(let i=0;i<7;i++)boxPart(palletDrop,0,.15,i*.25-.75,2.4,.15,.17,mats.wood);const palletBlock=world.addBox(-6,4.4,-84,2.4,.8,1.9,'pallet over gate control');
 const lamps:{light:THREE.PointLight;material:THREE.MeshStandardMaterial;section:number}[]=[];
 for(const [i,x,z]of [[0,-12,-12],[1,20,-22],[2,-32,-56],[3,32,-56],[4,0,-88],[5,-42,-24]]){const mat=new THREE.MeshStandardMaterial({color:'#d0cba8',emissive:'#e8deb1',emissiveIntensity:0});const fixture=boxPart(root,x,i===5?3.7:7.3,z,3,.12,.8,mats.dark);boxPart(fixture,0,-.08,0,2.8,.05,.65,mat);const light=new THREE.PointLight(i===3?'#b8ced2':'#e6d5a5',0,33,2);light.position.set(x,i===5?3.4:6.8,z);scene.add(light);lamps.push({light,material:mat,section:i});}
 const ready=new THREE.TextureLoader().loadAsync(logo).then(t=>{t.colorSpace=THREE.SRGBColorSpace;for(const [x,z,yaw]of [[0,12.8,Math.PI],[-1,-32,0]]){const height=9*t.image.height/t.image.width;const sign=new THREE.Mesh(new THREE.PlaneGeometry(9,height),new THREE.MeshStandardMaterial({map:t,roughness:.8,transparent:true,alphaTest:.02}));sign.position.set(x,5.5,z);sign.rotation.y=yaw;root.add(sign);const backing=new THREE.Mesh(new THREE.BoxGeometry(9.3,height+.3,.07),p.material('wall','#eee4b8'));backing.position.set(x,5.5,z-Math.cos(yaw)*.05);backing.rotation.y=yaw;root.add(backing);}});
 for(const a of STORE_AREAS){addMapSign(root,a.name.toUpperCase(),'СВЕТОФОР',a.x,a.id==='tech'?2.7:3.4,a.z-4,a.id==='tech'?2.4:3.5);for(const dx of [-1.35,1.35])pipe(root,new THREE.Vector3(a.x+dx,4.27,a.z-4),new THREE.Vector3(a.x+dx,7.5,a.z-4),.012,mats.steel);}
 return {root,ready,models,...barriers,fallingBoxes,fallenBoxesBlock,collapse,collapseBlock,carts,cartBlocks,cage,cageBlock,palletDrop,palletBlock,lamps,generator};
}
