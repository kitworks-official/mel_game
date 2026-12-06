import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CollisionWorld} from '../src/game/collision';
import {CollisionNavigator} from '../src/game/campaign/CollisionNavigator';
import {terrainGeometry,forestPathGeometry,FLOOR_CUTOUTS} from '../src/game/forest/ForestSurfaces';
import {DialogueSequence} from '../src/game/campaign/DialogueSequence';
function triangles(g:THREE.BufferGeometry){const a=g.attributes.position,out:THREE.Triangle[]=[];for(let i=0;i<a.count;i+=3)out.push(new THREE.Triangle(...[i,i+1,i+2].map(n=>new THREE.Vector3().fromBufferAttribute(a,n)) as [THREE.Vector3,THREE.Vector3,THREE.Vector3]));return out;}
test('terrain genuinely excludes both building footprints, paths exclude floors and overlap at a junction only once',()=>{
 const g=terrainGeometry(),t=triangles(g);for(const r of FLOOR_CUTOUTS)for(let x=r.minX+.01;x<r.maxX;x+=.7)for(let z=r.minZ+.01;z<r.maxZ;z+=.7)assert.equal(t.some(a=>a.containsPoint(new THREE.Vector3(x,0,z))),false);
 const paths=forestPathGeometry([[[-15,0],[15,0]],[[0,-15],[0,15]],[[0,7],[0,20]]]),ts=triangles(paths);
 for(const r of FLOOR_CUTOUTS)for(let x=r.minX+.03;x<r.maxX;x+=.7)for(let z=r.minZ+.03;z<r.maxZ;z+=.7)assert.equal(ts.some(a=>a.containsPoint(new THREE.Vector3(x,.018,z))),false);
 for(let x=-2.4;x<2.5;x+=.31)for(let z=7.3;z<14.5;z+=.37)assert.ok(ts.filter(a=>a.containsPoint(new THREE.Vector3(x,.018,z))).length<=1);
 assert.ok(t.every(a=>a.getNormal(new THREE.Vector3()).y>0));g.dispose();paths.dispose();
});
for(const hz of [15,30,60,144])test(`collision navigator routes around wall and through opened door at ${hz}Hz, no phasing`,()=>{
 const w=new CollisionWorld();w.addBox(0,1,0,.4,2,5,'wall');const p=new THREE.Vector3(-4,0,0),n=new CollisionNavigator(w);let reached=false;for(let i=0;i<hz*18&&!reached;i++){reached=n.move(p,{x:4,y:0,z:0},2.8,1/hz);assert.ok(w.canOccupy(p,.28,1.8));}assert.ok(reached,`stuck ${p.toArray()}`);
 const door=w.addBox(5,1,0,.2,2,8,'door'),goal={x:7,y:0,z:0};door.enabled=false;for(let i=0;i<hz*4;i++)n.move(p,goal,2.8,1/hz);assert.ok(Math.hypot(p.x-7,p.z)<.2);
});
test('recorded dialogue follows media clock, pauses, does not truncate, and completes exactly once',async()=>{
 const d=new DialogueSequence();let done=0,paused=0;const a={duration:10.66,currentTime:0,ended:false,paused:true,pause(){paused++;this.paused=true;},async play(){this.paused=false;}};
 d.startRecorded('Друн',['А','Б','В'],a as unknown as HTMLMediaElement,()=>done++);await Promise.resolve();d.update(100);assert.equal(done,0);assert.equal(d.speaker,'Друн');a.currentTime=4;d.update(.01);assert.equal(d.text,'Б');d.pause();assert.equal(paused,1);d.resume();await Promise.resolve();a.currentTime=10.65;d.update(100);assert.equal(done,0);a.currentTime=10.66;a.ended=true;d.update(0);d.update(100);assert.equal(done,1);assert.equal(d.active,false);
});
