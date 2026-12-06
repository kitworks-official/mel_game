import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CollisionWorld} from '../src/game/collision';
import {StoreModels} from '../src/game/store/StoreModels';
import type {StoreMaterials} from '../src/game/store/StoreMaterials';
import {createSawObstacle} from '../src/game/store/StoreObstacles';

function fixture(id:string){
 const material=new THREE.MeshStandardMaterial(),p={material:()=>material,label:()=>material} as unknown as StoreMaterials,models=new StoreModels(p),world=new CollisionWorld();
 const h=id==='cold-boards'?2.6:2.4,w=id==='cold-boards'?3.2:5.8,d=id==='cold-boards'?.16:.7;
 return {...createSawObstacle(id,0,h/2,0,w,h,d,p,models,world),world,models};
}
for(const id of ['cold-boards','final-0','final-1','final-2'])test(`${id}: visible supported geometry has finite bounds and real part collisions`,()=>{
 const f=fixture(id),bounds=new THREE.Box3().setFromObject(f.mesh);assert.ok(bounds.min.y>=-.005,JSON.stringify(bounds));assert.ok(bounds.min.y<.01,'not supported by floor');assert.ok(bounds.max.y>2.2);assert.ok(bounds.max.x<2.96&&bounds.min.x> -2.96);
 assert.ok(f.colliders.length>5);for(const c of f.colliders){assert.ok(c.min.y>=-.005);assert.ok(c.max.y>c.min.y);}
 const half=id==='cold-boards'?1.1:2.5;for(let x=-half;x<=half;x+=.2){const body={position:{x,y:0,z:2},radius:.32,height:1.78,grounded:true};f.world.move(body,0,0,-4);assert.ok(body.position.z>0,`body bypass at ${x}`);}
 f.colliders.forEach(c=>c.enabled=false);const body={position:{x:0,y:0,z:2},radius:.32,height:1.78,grounded:true};f.world.move(body,0,0,-4);assert.ok(body.position.z< -1.99);
 if(id.startsWith('final')){assert.ok(f.models.counts.carton!>30);assert.ok(f.mesh.children.some(c=>c instanceof THREE.InstancedMesh),'merchandise is not instanced');}
});
