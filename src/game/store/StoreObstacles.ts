import * as THREE from 'three';
import {CollisionWorld,type Collider} from '../collision';
import {boxPart} from '../forest/ForestModels';
import {StoreMaterials} from './StoreMaterials';
import {StoreModels} from './StoreModels';

/** Existing saw tasks, rebuilt as supported objects at authored scale.
 * Only coarse structural timber and carton bodies collide; nails/labels do not. */
export function createSawObstacle(id:string,x:number,y:number,z:number,w:number,h:number,d:number,p:StoreMaterials,models:StoreModels,world:CollisionWorld){
 const root=new THREE.Group();root.position.set(x,y,z);root.name=`Saw obstacle / ${id}`;
 const colliders:Collider[]=[],wood=p.material('wood','#9c8968',.8),edge=p.material('wood','#6d624a',.8),steel=p.material('steel','#77817a',.6),nail=p.material('steel','#545c52',.2);
 const piece=(cx:number,cy:number,cz:number,width:number,height:number,depth:number,material:THREE.Material,angle=0,solid=true)=>{
  const mesh=boxPart(root,cx,cy,cz,width,height,depth,material);mesh.rotation.z=angle;mesh.castShadow=mesh.receiveShadow=true;
  if(solid){const cs=Math.abs(Math.cos(angle)),sn=Math.abs(Math.sin(angle));colliders.push(world.addBox(x+cx,y+cy,z+cz,width*cs+height*sn,height*cs+width*sn,depth,`${id} / structural debris`));}
  return mesh;
 };
 const floor=-y;
 if(id==='cold-boards'){
  // Boards fastened to the already-built refrigerator jambs, not floating crossbars.
  for(const side of [-1,1])piece(side*(w/2-.09),floor+h/2,-.045,.14,h,.1,edge);
  for(let i=0;i<6;i++){
   const cy=floor+.23+i*.405,angle=(i%2?1:-1)*.018;
   piece(0,cy,.035,w,.24,.065,i%2?wood:edge,angle);
   for(const side of [-1,1]){const fastener=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,.009,7),nail);fastener.rotation.x=Math.PI/2;fastener.position.set(side*(w/2-.09),cy+side*(w/2-.09)*Math.sin(angle),.073);root.add(fastener);}
  }
  piece(0,floor+h*.5,.11,w*.89,.11,.055,wood,.47);
 }else{
  // Three short, joined freight pallets: runners on the floor, deck above them.
  for(const px of [-1.9,0,1.9]){
   for(const dx of [-.7,0,.7])piece(px+dx,floor+.065,0,.13,.13,.65,edge);
   for(let i=0;i<4;i++)piece(px-.7+i*.465,floor+.16,0,.37,.06,.68,wood);
  }
  // Cartons retain the catalogue's real proportions and are individually stacked on support.
  for(let column=0;column<8;column++){
   let base=.19;const px=-2.48+column*.71;
   for(let row=0;base<2.35;row++){
    const variant=(column+row+Number(id.slice(-1)))%3,scale=variant===2?.93:1;
    models.place('carton',px,floor+base,0,scale,0,variant);
    const height=[.38,.62,.32][variant]*scale,width=[.56,.42,.7][variant]*scale,depth=[.42,.38,.5][variant]*scale;
    colliders.push(world.addBox(x+px,base+height/2,z,width,height,depth,`${id} / stacked carton`));
    base+=height;
   }
  }
  models.flush(root);root.traverse(child=>{if(child instanceof THREE.InstancedMesh)child.castShadow=true;});
  // Splintered rack beam across the stock: short timber joints, straps and mounting plates.
  piece(0,floor+1.12,.285,w,.2,.12,wood);
  for(const px of [-2.5,-.8,.9,2.5]){
   piece(px,floor+1.12,.355,.21,.27,.025,steel,0,false);
   for(const dx of [-.055,.055])piece(px+dx,floor+1.12,.375,.018,.1,.016,nail,0,false);
  }
  for(const px of [-1.5,1.5])piece(px,floor+1.18,.3,.1,2.12,.065,edge,px<0?-.2:.2);
  // A loose slat is lying on the deck, not hovering above the pile.
  piece(-.7,floor+.225,.27,1.5,.07,.12,wood,.04);
 }
 // New cuts appear on the front, but supporting lower cartons never disappear mid-cut.
 const score=new THREE.Group();score.name='Progressive saw scoring';
 const contactY=id==='cold-boards'?floor+.23+3*.405:floor+1.12,faceZ=id==='cold-boards'?.0715:.349;score.position.set(0,contactY,faceZ);
 for(let i=0;i<5;i++){const mark=boxPart(score,0,-.04+i*.02,0,.46,.008,.006,edge);mark.rotation.z=-.08;}
 score.visible=false;root.add(score);root.userData.sawScore=score;
 return {mesh:root,colliders,collider:colliders[0],point:new THREE.Vector3(x,y+contactY,z+faceZ+.08)};
}
