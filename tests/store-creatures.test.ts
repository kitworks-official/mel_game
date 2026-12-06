import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CeilingCreatures} from '../src/game/store/CeilingCreatures';
import {freshStore,flag} from '../src/game/store/StoreState';
import type {StoreMaterials} from '../src/game/store/StoreMaterials';
import {CollisionWorld} from '../src/game/collision';
function setup(){const s=freshStore(),scene=new THREE.Scene(),world=new CollisionWorld(),damage:number[]=[];const materials={material:()=>new THREE.MeshStandardMaterial()} as unknown as StoreMaterials;const creatures=new CeilingCreatures(scene,world,s,materials,n=>damage.push(n));return {s,scene,world,creatures,damage};}

test('ceiling creatures sleep through dark exploration and wake only following saw acquisition/tutorial',()=>{
 const {s,creatures,damage}=setup();const p={x:-30,y:0,z:-65};creatures.update(10,10,p);assert.equal(creatures.grab,null);assert.deepEqual(damage,[]);
 flag(s,'saw');creatures.update(.01,10.01,p);assert.ok(creatures.grab);assert.equal(s.creatures['ceiling-0'],'awake');assert.equal(s.creatures['ceiling-1'],'sleep');
 for(let i=0;i<9;i++)creatures.tap();creatures.update(.01,10.02,p);assert.equal(creatures.grab,null);assert.deepEqual(damage,[15]);assert.ok(s.flags.includes('tutorial-cut'));
 creatures.update(.01,10.03,p);assert.equal(s.creatures['ceiling-1'],'awake');assert.equal(creatures.grab,null);
});

test('ceiling grab causes 35 damage after four seconds, with escape immunity and no repeated instant hits',()=>{
 const {s,creatures,damage}=setup();flag(s,'saw');s.fuel=60;const p={x:-30,y:0,z:-65};creatures.update(.01,0,p);creatures.update(3.8,3.8,p);assert.deepEqual(damage,[]);creatures.update(.2,4,p);assert.deepEqual(damage,[35]);assert.equal(creatures.grab,null);creatures.update(.01,4.01,p);assert.equal(creatures.grab,null);
});

test('saw severs a grabbed tongue, releases the player and can finish its fallen body with real fuel use',()=>{
 const {s,creatures,damage}=setup();flag(s,'saw');s.fuel=100;const p={x:-30,y:0,z:-65};creatures.update(.01,0,p);
 const camera=new THREE.PerspectiveCamera();camera.position.set(-30,2,-63.7);camera.lookAt(-30,2,-65);camera.updateMatrixWorld();
 assert.equal(creatures.saw(camera,1.3),true);assert.equal(s.creatures['ceiling-0'],'fallen');assert.equal(creatures.grab,null);assert.ok(Math.abs(s.fuel-96.1)<1e-8);assert.deepEqual(damage,[]);
 camera.position.set(-30,1.64,-63.7);camera.lookAt(-30,.6,-65);camera.updateMatrixWorld();assert.equal(creatures.saw(camera,2),true);assert.equal(s.creatures['ceiling-0'],'dead');assert.ok(Math.abs(s.fuel-90.1)<1e-8);
});

test('ceiling saw cannot cut through walls, cannot spend an empty tank, and mash with fuel has no penalty',()=>{
 const {s,world,creatures,damage}=setup();flag(s,'saw');s.fuel=12;creatures.update(.01,0,{x:-30,y:0,z:-65});for(let i=0;i<9;i++)creatures.tap();creatures.update(.01,.01,{x:-30,y:0,z:-65});assert.deepEqual(damage,[]);
 const camera=new THREE.PerspectiveCamera();camera.position.set(-30,2,-63);camera.lookAt(-30,2,-65);camera.updateMatrixWorld();world.addBox(-30,2,-64,2,4,.2);assert.equal(creatures.saw(camera,1),false);assert.equal(s.fuel,12);world.colliders.length=0;s.fuel=0;assert.equal(creatures.saw(camera,1),false);
});
