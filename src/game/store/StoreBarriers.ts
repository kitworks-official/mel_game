import * as THREE from 'three';
import {CollisionWorld} from '../collision';
import {StaticBatch,type BoxSpec} from '../district/StaticBatch';

/** These exact visible building parts also create the physics: no remote quest-only walls. */
export const STORE_SHELL:BoxSpec[]=[
 {x:-44,y:2,z:-16,w:16,h:4,d:.28,material:'wall',name:'technical north wall'},
 {x:-44,y:2,z:-30,w:16,h:4,d:.28,material:'wall',name:'technical south wall'},
 {x:-51.85,y:2,z:-23,w:.3,h:4,d:14,material:'wall',name:'technical west wall'},
 {x:-36,y:2,z:-18,w:.28,h:4,d:4,material:'wall',name:'technical east north jamb'},
 {x:-36,y:2,z:-27,w:.28,h:4,d:6,material:'wall',name:'technical east south jamb'},
 {x:-36,y:3.65,z:-22,w:.32,h:.7,d:4,material:'steel',name:'technical door lintel'},
 {x:-44,y:4.1,z:-23,w:16.3,h:.2,d:14.3,material:'dark',name:'technical room roof'},
 // Floor-to-roof fire partition meets both external walls. Door opening is precisely 13 m.
 {x:-29.25,y:4,z:-96,w:45.5,h:8,d:.4,material:'wall',name:'dock west fire partition'},
 {x:29.25,y:4,z:-96,w:45.5,h:8,d:.4,material:'wall',name:'dock east fire partition'},
 {x:0,y:6.85,z:-96,w:13,h:2.3,d:.4,material:'dark',name:'dock shutter header'},
 // A visibly enclosed loading vestibule prevents walking around the three cut stages.
 {x:-3.1,y:4,z:-102,w:.3,h:8,d:12,material:'wall',name:'lift vestibule west wall'},
 {x:3.1,y:4,z:-102,w:.3,h:8,d:12,material:'wall',name:'lift vestibule east wall'},
 {x:-4.725,y:4,z:-96.3,w:3.55,h:8,d:.3,material:'steel',name:'vestibule west shoulder'},
 {x:4.725,y:4,z:-96.3,w:3.55,h:8,d:.3,material:'steel',name:'vestibule east shoulder'},
];
export const TECH_CONTROL=new THREE.Vector3(-35.72,1.45,-22);
export const GATE_CONTROL=new THREE.Vector3(-5.3,1.45,-95.65);
export const GATE_BATTERY=new THREE.Vector3(-5.3,.36,-94.8);
export const COURIER_BATTERY=new THREE.Vector3(10,.76,-43);

export function createStoreBarriers(root:THREE.Group,world:CollisionWorld,materials:Record<string,THREE.Material>){
 const batch=new StaticBatch(root,materials,world);
 for(const part of STORE_SHELL)batch.box({...part,solid:true});
 for(const x of [-6.6,6.6])batch.box({x,y:2.85,z:-95.72,w:.2,h:5.7,d:.22,material:'rust'});
 for(const z of [-24,-20])batch.box({x:-35.76,y:1.65,z,w:.12,h:3.3,d:.12,material:'rust'});
 batch.flush(false);
 const techDoor=new THREE.Group();techDoor.name='Keyed technical room roller shutter';techDoor.position.set(-36,0,-22);root.add(techDoor);
 const techBatch=new StaticBatch(techDoor,materials);
 for(let i=0;i<22;i++)techBatch.box({x:0,y:(i+.5)*.15,z:0,w:.16,h:.147,d:4,material:i%5===0?'dark':'steel'});
 techBatch.box({x:.105,y:1.45,z:0,w:.05,h:.24,d:.2,material:'dark'});techBatch.box({x:.135,y:1.45,z:0,w:.015,h:.08,d:.025,material:'rust'});
 techBatch.flush(false);
 const techBlock=world.addBox(-36,1.65,-22,.18,3.3,4,'technical key shutter');
 const gate=new THREE.Group();gate.name='Dock roller shutter with guarded inspection window';gate.position.set(0,0,-96);root.add(gate);
 const gateBatch=new StaticBatch(gate,materials);
 for(let i=0;i<38;i++){
  const y=(i+.5)*.15;
  if(y>1.1&&y<2.45){for(const x of [-3.9,3.9])gateBatch.box({x,y,z:0,w:5.2,h:.147,d:.16,material:'steel'});}
  else gateBatch.box({x:0,y,z:0,w:13,h:.147,d:.16,material:i%6===0?'dark':'steel'});
 }
 for(let x=-1.2;x<1.3;x+=.2)gateBatch.box({x,y:1.8,z:0,w:.025,h:1.45,d:.07,material:'dark'});
 for(const y of [1.1,1.8,2.45])gateBatch.box({x:0,y,z:0,w:2.6,h:.035,d:.08,material:'rust'});
 gateBatch.flush(false);
 const gateBlock=world.addBox(0,2.85,-96,13,5.7,.2,'powered dock shutter');
 return {techDoor,techBlock,gate,gateBlock};
}

/** Pivot-at-floor rolling geometry and AABB remain in agreement throughout opening. */
export function poseRoller(door:THREE.Group,block:ReturnType<CollisionWorld['addBox']>,amount:number,height:number){
 const a=Math.max(0,Math.min(1,amount));door.scale.y=1-a*.95;door.position.y=height*a;
 block.min.y=height*a;block.max.y=block.min.y+height*door.scale.y;block.enabled=a<1;
}
