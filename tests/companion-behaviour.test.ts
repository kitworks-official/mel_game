import test from 'node:test';
import assert from 'node:assert/strict';
import {CompanionLocomotion,CompanionAssist} from '../src/game/campaign/CompanionBehaviour';
import {CollisionWorld} from '../src/game/collision';

const enemy=()=>({id:'test',x:1,y:0,z:0,hp:6,timer:0,attack:0,aim:[0,1,0] as [number,number,number]});
const video=()=>({duration:2,currentTime:0,ended:false,paused:false,readyState:2});
const pos={x:0,y:0,z:0};
test('Druun follows only after 6m, stops at 3m and ignores small movement around either old threshold',()=>{
 const motion=new CompanionLocomotion();for(let i=0;i<200;i++)assert.equal(motion.follow(3+Math.sin(i)),false);
 assert.equal(motion.follow(6.1),true);for(const gap of [5.9,4,3.2,3.01])assert.equal(motion.follow(gap),true);
 assert.equal(motion.follow(2.99),false);for(let i=0;i<100;i++)assert.equal(motion.follow(3.1+Math.sin(i)),false);
});
test('walking footage debounces tiny stops and starts rather than alternating every frame',()=>{
 const motion=new CompanionLocomotion();assert.equal(motion.clip(.1,.05),0);assert.equal(motion.clip(.1,.05),0);assert.equal(motion.clip(.1,.05),1);
 for(let i=0;i<100;i++){assert.equal(motion.clip(0,.016),1);assert.equal(motion.clip(.05,.016),1);}
 assert.equal(motion.clip(0,.25),0);assert.equal(motion.clip(0,0),0);
});
test('ally contact follows actual footage time, hits once and has a long cooldown',()=>{
 const ally=new CompanionAssist(),world=new CollisionWorld(),v=video(),e=enemy();let hits=0;
 assert.equal(ally.update(3.1,true,pos,pos,[e],world,v,()=>{hits++;return true;}),true);assert.equal(hits,0);
 v.currentTime=.7;ally.update(.1,true,pos,pos,[e],world,v,()=>{hits++;return true;});assert.equal(hits,0);
 v.currentTime=.9;for(let i=0;i<5;i++)ally.update(.05,true,pos,pos,[e],world,v,()=>{hits++;return true;});assert.equal(hits,1);
 v.ended=true;assert.equal(ally.update(.1,true,pos,pos,[e],world,v,()=>true),false);assert.equal(ally.update(.1,true,pos,pos,[e],world,v,()=>true),false);
});
test('no ally attacks through walls, across floors, far from the player, without footage or while inactive',()=>{
 for(const mode of ['wall','floor','far','media','inactive']){
  const ally=new CompanionAssist(),world=new CollisionWorld(),v=video(),e=enemy();if(mode==='wall')world.addBox(.5,1,0,.1,2,3);if(mode==='floor')e.y=4;
  assert.equal(ally.update(4,mode!=='inactive',pos,mode==='far'?{x:50,y:0,z:0}:pos,[e],world,mode==='media'?undefined:v,()=>{throw Error('invalid hit');}),false,mode);
 }
});
test('contact rechecks walls/range and cancels during dialogue without dealing damage',()=>{
 const ally=new CompanionAssist(),world=new CollisionWorld(),v=video(),e=enemy();let hits=0;
 ally.update(4,true,pos,pos,[e],world,v,()=>true);world.addBox(.5,1,0,.1,2,3);v.currentTime=1;
 ally.update(.1,true,pos,pos,[e],world,v,()=>{hits++;return true;});assert.equal(hits,0);
 assert.equal(ally.update(.1,false,pos,pos,[e],world,v,()=>{hits++;return true;}),false);assert.equal(hits,0);
});
