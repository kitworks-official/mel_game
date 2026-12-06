import * as THREE from 'three';
import {CollisionWorld} from '../collision';
import {ForestPalette} from './ForestMaterials';
import type {ForestSave} from './ForestState';
export const ORDER_BOARD_HITS=4;
export function damageOrderBoards(s:ForestSave){if(s.secrets.includes('order-open'))return false;s.orderBoardHits=Math.min(4,s.orderBoardHits+1);if(s.orderBoardHits===4)s.secrets.push('order-open');return true;}
/** Damage is serialized in ForestSave; debris is transient and never awards items. */
export class BreakableBoards{
 readonly root=new THREE.Group();readonly point=new THREE.Vector3(-12,1.1,-36.45);private planks:THREE.Mesh[]=[];private cracks:THREE.LineSegments[]=[];private collider;private shake=0;private debris=0;
 constructor(scene:THREE.Object3D,world:CollisionWorld,p:ForestPalette){
  this.root.name='Courier entrance / rotten breakable planks';scene.add(this.root);this.root.position.set(-12,0,-36.6);
  const material=p.material('wood',.8,'#ccbb9b'),cut=p.material('wood',.5,'#ddd0ae');
  for(let i=0;i<3;i++){
   const outline=new THREE.Shape();const edge=[[-2.5,-.12],[-2.2,-.18],[-.8,-.18],[-.65,-.1],[-.52,-.18],[1.9,-.18],[2.5,-.1],[2.44,.15],[1.25,.18],[1.1,.08],[.96,.18],[-1.8,.18],[-2.5,.12]];edge.forEach(([x,y],n)=>n?outline.lineTo(x,y+Math.sin(x*5+i)*.018):outline.moveTo(x,y));outline.closePath();
   const geometry=new THREE.ExtrudeGeometry(outline,{depth:.12,bevelEnabled:false});geometry.translate(0,0,-.06);
   const mesh=new THREE.Mesh(geometry,material);mesh.position.set(0,.45+i*.52,0);mesh.rotation.z=(i-1)*.045;this.root.add(mesh);this.planks.push(mesh);
   // Real branching cracks on the front, distinct from the texture grain; more appear after each blow.
   for(let hit=0;hit<4;hit++){const pts:THREE.Vector3[]=[];const x=(hit-1.5)*.85;for(let k=0;k<4;k++)pts.push(new THREE.Vector3(x+k*.11,-.13+k*.07,.065),new THREE.Vector3(x+(k+1)*.11,-.06+k*.06,.065));const line=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:hit%2?'#201e15':'#c5ae7f'}));line.userData.stage=hit;mesh.add(line);this.cracks.push(line);}
   for(const x of [-2.05,2.05]){const nail=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,.025),cut);nail.position.set(x,0,.075);mesh.add(nail);}
  }
  this.collider=world.addBox(-12,.9,-36.6,5,1.8,.16,'courier breakable boards');
 }
 target(camera:THREE.Camera,world:CollisionWorld,range=2.9){const direction=new THREE.Vector3();camera.getWorldDirection(direction);const end=camera.position.clone().addScaledVector(direction,range),box=new THREE.Box3(new THREE.Vector3(-14.5,0,-36.72),new THREE.Vector3(-9.5,1.8,-36.43));const ray=new THREE.Ray(camera.position,direction),hit=ray.intersectBox(box,new THREE.Vector3());return !!hit&&camera.position.distanceTo(hit)<range&&world.hasLineOfSight(camera.position,hit,this.collider)&&end.distanceTo(camera.position)>0;}
 hit(s:ForestSave){if(!damageOrderBoards(s))return false;this.shake=.22;if(s.orderBoardHits>=ORDER_BOARD_HITS){this.debris=1.3;this.collider.enabled=false;}return true;}
 update(s:ForestSave,dt=0){const open=s.secrets.includes('order-open');this.collider.enabled=!open;this.shake=Math.max(0,this.shake-dt);this.debris=Math.max(0,this.debris-dt);this.root.position.z=-36.6+Math.sin(this.shake*90)*this.shake*.18;
  this.planks.forEach((m,i)=>{m.visible=!open||this.debris>0;m.position.y=open?Math.max(.08,.45+i*.52-(1.3-this.debris)*3):.45+i*.52;m.position.z=open?(1.3-this.debris)*(i-1)*.8:0;m.rotation.x=open?(1.3-this.debris)*(i+1):0;});this.cracks.forEach(m=>m.visible=(m.userData.stage as number)<=s.orderBoardHits);
 }
}
