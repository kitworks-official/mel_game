import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CollisionWorld} from '../src/game/collision';
import {CHASM} from '../src/game/forest/RavineGeometry';
import {terrainGeometry,forestPathGeometry} from '../src/game/forest/ForestSurfaces';
import {freshForest,restoreForest} from '../src/game/forest/ForestState';
import {questEntries,selectQuest,trackedEntry} from '../src/game/forest/ForestQuestLog';
import {walkingRoute} from '../src/game/forest/ForestNavigation';
import {damageOrderBoards} from '../src/game/forest/BreakableBoards';
for(const hz of [15,30,60,144])test(`real chasm has no invisible floor at ${hz}Hz, other worlds retain ground; physical bridge alone supports a crossing`,()=>{
 const w=new CollisionWorld();w.groundVoids.push(CHASM);const body={position:{x:87,y:1,z:-86},radius:.32,height:1.78,grounded:false};let velocity=0;for(let i=0;i<hz*2;i++){velocity-=17/hz;w.move(body,0,velocity/hz,0);}assert.ok(body.position.y<-20);assert.equal(w.canStand({x:87,y:0,z:-86}),false);
 w.addBox(87,0,-86,34,.24,3.6,'bridge');body.position={x:87,y:1,z:-86};velocity=0;for(let i=0;i<hz;i++){velocity-=17/hz;w.move(body,0,velocity/hz,0);}assert.ok(Math.abs(body.position.y-.12)<1e-6);assert.ok(w.canStand(body.position));
 const plain=new CollisionWorld();body.position={x:87,y:1,z:-86};plain.move(body,0,-5,0);assert.equal(body.position.y,0);
});
test('terrain and paths have no triangles over the entire chasm and all triangles have valid upward normals',()=>{for(const g of [terrainGeometry(),forestPathGeometry([[[60,-86],[110,-86]]])]){const a=g.attributes.position;for(let i=0;i<a.count;i+=3){const t=new THREE.Triangle(new THREE.Vector3().fromBufferAttribute(a,i),new THREE.Vector3().fromBufferAttribute(a,i+1),new THREE.Vector3().fromBufferAttribute(a,i+2));assert.ok(t.getArea()>0);assert.ok(t.getNormal(new THREE.Vector3()).y>0);const p=t.getMidpoint(new THREE.Vector3());assert.equal(p.x>76&&p.x<100,false);}g.dispose();}});
test('selected quest only, untrack persists, target updates to prerequisites, completed quest has no target',()=>{const s=freshForest();s.crowbar=true;assert.ok(selectQuest(s,'fuse'));assert.match(trackedEntry(s)!.goal!.name,/Реле/);s.secrets=['service-power'];assert.match(trackedEntry(s)!.goal!.name,/Лебёдка/);s.bridgeProgress=4;assert.match(trackedEntry(s)!.goal!.name,/рубильник/);s.secrets.push('ravine-power');assert.match(trackedEntry(s)!.goal!.name,/Щиток/);s.fuse=true;assert.equal(trackedEntry(s),null);s.fuse=false;assert.ok(selectQuest(s,null));assert.equal(restoreForest(s).trackedQuest,null);assert.equal(selectQuest(s,'made-up'),false);assert.equal(questEntries(s).filter(q=>q.id==='fuse').length,1);});
test('damaged boards persist every stage and open exactly once, never reset after restore',()=>{let s=freshForest();for(let i=1;i<=4;i++){assert.ok(damageOrderBoards(s));s=restoreForest(s);assert.equal(s.orderBoardHits,i);assert.equal(s.secrets.includes('order-open'),i===4);}assert.equal(damageOrderBoards(s),false);assert.equal(s.secrets.filter(x=>x==='order-open').length,1);assert.equal(restoreForest({secrets:['order-open']}).orderBoardHits,4);});
test('walking navigation respects walls and a closed chasm; bridge opens the only path; diagonal wall corners not cut',()=>{
 const w=new CollisionWorld();w.groundVoids.push(CHASM);for(const x of [-123,123])w.addBox(x,2,-29,2,4,222);for(const z of [-138,80])w.addBox(0,2,z,246,4,2);
 assert.equal(walkingRoute(w,{x:72,y:0,z:-86},{x:114,z:-55,name:'breaker'}).length,0);w.addBox(87,0,-86,34,.24,3.6);const path=walkingRoute(w,{x:72,y:0,z:-86},{x:114,z:-55,name:'breaker'});assert.ok(path.length>30);assert.ok(path.filter(p=>p.x>76&&p.x<100).every(p=>Math.abs(p.z+86)<1.4));
 const wall=new CollisionWorld();wall.addBox(0,1,0,.3,2,8);const around=walkingRoute(wall,{x:-4,y:0,z:0},{x:4,z:0,name:'other side'});assert.ok(around.some(p=>Math.abs(p.z)>4));assert.ok(around.every(p=>wall.canStand(p,.32,1.78)));
});
test('route begins on the accessible side when standing against a bridge rail; thin half-grid walls never disappear',()=>{
 const w=new CollisionWorld();w.addBox(87,0,-86,34,.24,3.6);w.addBox(87,.7,-87.8,34,1.4,.1);
 const from={x:72,y:0,z:-88.17},path=walkingRoute(w,from,{x:74,z:-86,name:'west pier'});assert.ok(path.length);assert.ok(path.some(p=>p.x<70));for(const p of path)assert.ok(w.canOccupy(p,.32,1.78));
 const thin=new CollisionWorld();thin.addBox(.5,1,0,.02,2,12);const detour=walkingRoute(thin,{x:-3,y:0,z:0},{x:3,z:0,name:'across'});assert.ok(detour.some(p=>Math.abs(p.z)>6));
});
test('heated bath tracks the stove for rest, not Dod; lift reunion approaches the bench without targeting its solid seat',()=>{
 const s=freshForest();Object.assign(s,{metDod:true,heated:true});assert.equal(trackedEntry(s)?.goal?.name,'Печь');Object.assign(s,{button:true,fuse:true,trackedQuest:'lift'});assert.equal(trackedEntry(s)?.goal?.z,6);
});
