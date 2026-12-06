import * as THREE from 'three';
import type {StoreSave} from './StoreState';
import {has,spendSaw} from './StoreState';
import {StoreMaterials} from './StoreMaterials';
import {CollisionWorld,type Vec3} from '../collision';
const PLACES=[[-30,-65],[-9,-18],[26.5,-45],[43.5,-62],[-15,-70],[0,-89],[4,-99],[27,-8]];
export class CeilingCreatures {
 readonly targets:{id:string;root:THREE.Group;tongue:THREE.Mesh;body:THREE.Mesh;x:number;z:number;floor:number}[]=[];
 grab:{id:string;time:number;taps:number;position:Vec3}|null=null;private immunity=0;
 constructor(readonly scene:THREE.Scene,readonly world:CollisionWorld,readonly s:StoreSave,p:StoreMaterials,readonly damage:(n:number)=>void){
  const flesh=p.material('meat'),tongueMaterial=p.material('meat','#bd6b66');
  PLACES.forEach(([x,z],i)=>{const root=new THREE.Group();root.name=`Ceiling flesh / ${i}`;root.position.set(x,0,z);scene.add(root);
   // Asymmetric folded bell, paired anchoring membranes and a ridged central tendril, not a copied enemy asset.
   const points=[new THREE.Vector2(.12,0),new THREE.Vector2(.5,.18),new THREE.Vector2(.78,.65),new THREE.Vector2(.58,1.1),new THREE.Vector2(.34,1.55),new THREE.Vector2(.13,1.8)];
   const geometry=new THREE.LatheGeometry(points,18);const a=geometry.attributes.position;for(let j=0;j<a.count;j++){const v=new THREE.Vector3().fromBufferAttribute(a,j);v.x*=1+Math.sin(v.y*9+v.z*4)*.12;v.z*=.8+Math.cos(v.y*7+v.x*5)*.13;a.setXYZ(j,v.x,v.y,v.z);}geometry.computeVertexNormals();
   const body=new THREE.Mesh(geometry,flesh);body.position.y=5.8;root.add(body);for(const side of [-1,1]){const fold=new THREE.Mesh(new THREE.TorusGeometry(.48,.08,7,16,Math.PI),flesh);fold.rotation.z=side*.8;fold.position.set(side*.4,7,0);root.add(fold);}
   const tongue=new THREE.Mesh(new THREE.CylinderGeometry(.055,.095,1,8,6),tongueMaterial);root.add(tongue);
   const drip=new THREE.Mesh(new THREE.CircleGeometry(.7,18),new THREE.MeshStandardMaterial({color:'#4d2923',roughness:.2,transparent:true,opacity:.7,depthWrite:false}));drip.rotation.x=-Math.PI/2;const floor=world.surfaceHeight(x,z,4.1);drip.position.y=floor+.025;root.add(drip);
   this.targets.push({id:`ceiling-${i}`,root,tongue,body,x,z,floor});
  });
 }
 tap(){if(this.grab)this.grab.taps++;}
 private release(penalty:number){this.grab=null;this.immunity=4;if(!has(this.s,'tutorial-cut'))this.s.flags.push('tutorial-cut');if(penalty)this.damage(penalty);}
 saw(camera:THREE.Camera,dt:number){const d=new THREE.Vector3();camera.getWorldDirection(d);const ray=new THREE.Ray(camera.position,d);let hit=false;
  for(const t of this.targets){const state=this.s.creatures[t.id]??'sleep';if(state==='dead'||state==='sleep')continue;
   const point=new THREE.Vector3(t.x,state==='fallen'?t.floor+.6:camera.position.y,t.z);if(camera.position.distanceTo(point)>2.9||ray.distanceToPoint(point)>.8||point.clone().sub(camera.position).dot(d)<0)continue;
   if(!this.world.hasLineOfSight(camera.position,point))continue;const work=spendSaw(this.s,dt);if(!work)return false;this.s.cut[t.id]=(this.s.cut[t.id]??0)+work;hit=true;
   if(this.s.cut[t.id]>=(state==='fallen'?2:1.3)){this.s.cut[t.id]=0;this.s.creatures[t.id]=state==='fallen'?'dead':'fallen';if(this.grab?.id===t.id)this.release(0);}break;
  }return hit;
 }
 update(dt:number,time:number,player:Vec3){
  this.immunity=Math.max(0,this.immunity-dt);
  for(const [i,t]of this.targets.entries()){
   let state=this.s.creatures[t.id]??'sleep';if(has(this.s,'saw')&&state==='sleep'){state=i===0||has(this.s,'tutorial-cut')?'awake':'sleep';this.s.creatures[t.id]=state;}
   t.root.visible=state!=='dead';t.body.position.y=THREE.MathUtils.damp(t.body.position.y,state==='fallen'?t.floor+.12:5.8,3,dt);t.body.scale.set(1+Math.sin(time*1.7+i)*.035,1,1+Math.cos(time*1.3+i)*.03);t.root.rotation.z=Math.sin(time+i)*.018;
   const length=state==='sleep'?.4:state==='fallen'?0:5.7-t.floor;t.tongue.visible=length>0;t.tongue.position.y=t.floor+length/2+.08;t.tongue.scale.y=length;
   if(dt>0&&state==='awake'&&!this.grab&&this.immunity<=0&&Math.hypot(player.x-t.x,player.z-t.z)<.52&&Math.abs(player.y-t.floor)<.5)this.grab={id:t.id,time:0,taps:0,position:{...player}};
  }
  if(this.grab){this.grab.time+=dt;if(this.grab.taps>=9)this.release(this.s.fuel<.01?15:0);else if(this.grab.time>=4)this.release(35);}
 }
}
