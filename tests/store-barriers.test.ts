import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CollisionWorld,type Body} from '../src/game/collision';
import {createStoreBarriers,poseRoller,STORE_SHELL} from '../src/game/store/StoreBarriers';

function fixture(){const world=new CollisionWorld(),root=new THREE.Group(),m=new THREE.MeshBasicMaterial();const barriers=createStoreBarriers(root,world,{wall:m,steel:m,dark:m,rust:m});return {world,root,...barriers};}
function move(world:CollisionWorld,x:number,y:number,z:number,dx:number,dy:number,dz:number){const body:Body={position:{x,y,z},radius:.32,height:1.78,grounded:y===0};world.move(body,dx,dy,dz);return body.position;}

test('Technical room entire outside perimeter resists entry at floor and jump heights before key',()=>{
 const {world}=fixture();
 for(const y of [0,.18,.7,1.3,2.1]){
  for(let z=-29.5;z<=-16.5;z+=.25){assert.ok(move(world,-34,y,z,-3,0,0).x> -35.6,`east ${y}/${z}`);assert.ok(move(world,-53,y,z,3,0,0).x< -52,`west ${y}/${z}`);}
  for(let x=-51.5;x<=-36.5;x+=.25){assert.ok(move(world,x,y,-14,0,0,-3).z> -15.6,`north ${y}/${x}`);assert.ok(move(world,x,y,-32,0,0,3).z< -30.4,`south ${y}/${x}`);}
 }
});

test('Technical roof prevents top drop; unlocked doorway admits real body while shoulders remain solid',()=>{
 const {world,techDoor,techBlock}=fixture();
 for(let x=-51;x< -36;x+=1)for(let z=-29;z< -16;z+=1)assert.ok(move(world,x,5,z,0,-4,0).y>=4.19);
 poseRoller(techDoor,techBlock,1,3.3);
 for(const z of [-23.5,-22,-20.5])assert.ok(move(world,-34,0,z,-5,0,0).x< -38.9);
 for(const z of [-26,-18])assert.ok(move(world,-34,0,z,-5,0,0).x> -35.6);
});

test('Full 104m final partition has no floor, jumping, catwalk or outer-edge bypass before power',()=>{
 const {world}=fixture();
 // Include the actual external hall walls; no invisible test-only partition.
 for(const x of [-52,52])world.addBox(x,4,-47,.5,8,122,'external wall');
 for(const y of [0,.18,.8,1.4,3.9,4.2,5.8])for(let x=-51.5;x<=51.5;x+=.25){
  const p=move(world,x,y,-94,0,0,-6);assert.ok(p.z> -95.7,`crossed closed dock at ${x}/${y}: ${JSON.stringify(p)}`);
 }
});

test('Powered final opening permits player, side shoulders still close lift vestibule',()=>{
 const {world,gate,gateBlock}=fixture();poseRoller(gate,gateBlock,1,5.7);
 for(const x of [-2.4,0,2.4])assert.ok(move(world,x,0,-94,0,0,-8).z< -101.9);
 for(const x of [-50,-7,-5,5,7,50])assert.ok(move(world,x,0,-94,0,0,-8).z> -96.3);
 for(const x of [-5,5]){const p=move(world,x,0,-101,-x,0,0);assert.ok(Math.abs(p.x)>3.5);}
});

test('Roller visible bounds and collision track every intermediate pose',()=>{
 const {root,techDoor,techBlock,gate,gateBlock}=fixture();
 for(const [door,block,height]of [[techDoor,techBlock,3.3],[gate,gateBlock,5.7]] as const)for(const amount of [0,.1,.5,.9,1]){
  poseRoller(door,block,amount,height);root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(door);
  assert.ok(Math.abs(bounds.min.y-block.min.y)<.003);assert.ok(Math.abs(bounds.max.y-block.max.y)<.003);assert.equal(block.enabled,amount<1);
 }
 // Every sealed architectural component is authored as actual visible geometry.
 assert.ok(STORE_SHELL.every(b=>b.w>0&&b.h>0&&b.d>0));
});
