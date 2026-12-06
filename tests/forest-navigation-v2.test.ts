import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {freshForest,restoreForest} from '../src/game/forest/ForestState';
import {mapStatus,unlockForestMap,MAP_LANDMARKS,revealMap} from '../src/game/forest/ForestMap';
import {navigationGoal,selectQuest} from '../src/game/forest/ForestQuestLog';
import {ForestNavigation} from '../src/game/forest/ForestNavigation';
import {CollisionWorld} from '../src/game/collision';
import {CHASM} from '../src/game/forest/RavineGeometry';
import {inRabbitHome,rabbitHomePoint,rabbitReturnPoint,supportedRabbitPoint} from '../src/game/forest/RabbitHabitat';

test('no coordinates for exploration goals, including partially collected wood, water, root, cache, branches and order',()=>{
 const s=freshForest();s.metDod=true;s.mapUnlocked=true;
 for(const wood of [0,1,2,3]){s.wood=wood;assert.equal(navigationGoal(s),null);assert.equal(mapStatus(s,0,0,0).goal,null);}
 s.water=true;assert.equal(navigationGoal(s)?.name,'Печь');
 Object.assign(s,{crowbar:true,friendly:true,rabbitClue:true,rested:true});
 for(const id of ['pet','cache','branches','order','collection']){s.trackedQuest=id;assert.equal(navigationGoal(s),null,id);}
 s.collected.push('courier-order');s.trackedQuest='order';assert.equal(navigationGoal(s)?.name,'Дод');
 s.sweetRoot=true;s.trackedQuest='pet';assert.equal(navigationGoal(s)?.name,'Заяц');
});
test('map is initially blank at any position, unlocks once and migrates old Dod progress',()=>{
 const s=freshForest();revealMap(s,0,0);revealMap(s,-83,-17);
 assert.deepEqual(mapStatus(s,0,45,.5),{x:0,z:45,yaw:.5,unlocked:false,cells:[],landmarks:[],goal:null,shortcuts:[],activities:[],pet:null});
 assert.equal(unlockForestMap(s),true);assert.equal(unlockForestMap(s),false);
 const m=mapStatus(restoreForest(s),0,45,.5);assert.equal(m.unlocked,true);assert.equal(m.landmarks.length,MAP_LANDMARKS.length);assert.ok(m.cells.length>350);
 assert.equal(restoreForest({metDod:true,discovered:[]}).mapUnlocked,true);
 assert.equal(restoreForest({metDod:false,discovered:['0:0']}).mapUnlocked,false);
});
test('destination marker projects icon/name/distance only, updates distance, handles wall and behind-camera goals without geometry',()=>{
 const scene=new THREE.Scene(),world=new CollisionWorld(),nav=new ForestNavigation(scene,world),camera=new THREE.PerspectiveCamera(68,1,.1,220);camera.position.set(0,1.64,0);camera.lookAt(0,1.64,-10);camera.updateMatrixWorld();
 nav.update(1,new THREE.Vector3(0,0,0),{x:0,z:-20,name:'Лифт'},'',true);let m=nav.project(camera)!;assert.equal(m.name,'Лифт');assert.equal(m.distance,20);assert.ok(m.icon);assert.equal(m.edge,false);assert.equal(scene.children.length,0);
 nav.update(1,new THREE.Vector3(0,0,-5),{x:0,z:-20,name:'Лифт'},'',true);assert.equal(nav.project(camera)?.distance,15);
 world.addBox(0,1,-10,10,3,.4);m=nav.project(camera)!;assert.equal(m.occluded,true);assert.equal(m.edge,true);assert.equal(m.y,24);
 nav.update(1,new THREE.Vector3(),{x:0,z:20,name:'Дод'},'',true);assert.equal(nav.project(camera)?.edge,true);
 nav.update(1,new THREE.Vector3(),null,'',true);assert.equal(nav.project(camera),null);
});
test('wild rabbit restores to bathhouse habitat; taming and all quest progress survive restore',()=>{
 const wild=restoreForest({rabbitPosition:[110,0,-80],friendly:true,cacheDig:4.5,rabbitClue:true});assert.ok(inRabbitHome({x:wild.rabbitPosition[0],y:0,z:wild.rabbitPosition[2]}));assert.equal(wild.cacheDig,4.5);assert.equal(wild.friendly,true);
 const pet=restoreForest({...wild,rabbitTamed:true,rabbitPosition:[110,0,-80],rabbitSatiety:32});assert.equal(pet.rabbitTamed,true);assert.deepEqual(pet.rabbitPosition,[110,0,-80]);assert.equal(pet.rabbitSatiety,32);
});
test('habitat and return helpers avoid walls, edges, voids and unreachable opposite bank',()=>{
 const w=new CollisionWorld();w.groundVoids.push(CHASM);w.addBox(0,1,0,14,3,14);
 assert.ok(inRabbitHome(rabbitHomePoint(w)));assert.equal(supportedRabbitPoint(w,{x:87,y:0,z:-86}),null);assert.equal(supportedRabbitPoint(w,{x:0,y:0,z:0}),null);
 const back=rabbitReturnPoint(w,{x:74,y:0,z:-86});assert.ok(back);assert.ok(back.x<76);assert.ok(w.canStand(back,.3,.85));
 const sealed=new CollisionWorld();sealed.addBox(0,1,0,30,3,30);assert.equal(rabbitReturnPoint(sealed,{x:0,y:0,z:0}),null);
});
