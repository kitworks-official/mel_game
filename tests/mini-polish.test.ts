import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PlayerStats,SECOND_CHANCE_CONFIG as C} from '../src/game/PlayerStats';
import {PumpLever} from '../src/game/forest/PumpLever';
import {InteractionTrigger} from '../src/game/campaign/InteractionTrigger';
import {CollisionWorld} from '../src/game/collision';

test('Second Chance: immediate +50 HP, exactly 15 s regen and 30 s half-cost, no max-health overflow',()=>{
 const s=new PlayerStats();s.damage(90);s.activateSecondChance();assert.equal(s.health,60);assert.deepEqual(s.secondChance,{regen:15,stamina:30});
 s.updateStamina(2,false);assert.equal(s.health,70);assert.equal(s.spendStamina(12),true);assert.equal(s.stamina,94);
 s.updateStamina(13,false);assert.equal(s.health,100);assert.equal(s.secondChance.regen,0);assert.equal(s.secondChance.stamina,15);
 s.damage(30);s.updateStamina(15,false);assert.equal(s.health,70);assert.equal(s.secondChance.stamina,0);assert.equal(s.staminaCostMultiplier,1);
 s.spendStamina(12);assert.equal(s.stamina,88);
});
test('sprint cost integrates a buff expiring within the frame; jump/attack/mechanism costs share the same multiplier',()=>{
 const s=new PlayerStats();s.activateSecondChance();s.updateStamina(2,true);assert.equal(s.stamina,82);
 s.restore({health:50,stamina:100,exhausted:false,regenDelay:0,secondChance:{regen:0,stamina:.5}});s.updateStamina(1,true);assert.equal(s.stamina,86.5);
 s.activateSecondChance();s.restoreStamina(100);for(const cost of [12,8,4])s.spendStamina(cost);assert.equal(s.stamina,88);
});
test('re-use refreshes not stacks; finite bounded save timers, old snapshots reset safely and lethal damage ends effects',()=>{
 const s=new PlayerStats();s.damage(95);s.activateSecondChance();s.updateStamina(10,false);s.activateSecondChance();assert.deepEqual(s.secondChance,{regen:15,stamina:30});assert.equal(s.staminaCostMultiplier,.5);
 const copy=new PlayerStats();copy.restore(JSON.parse(JSON.stringify(s.snapshot())));assert.deepEqual(copy.snapshot(),s.snapshot());
 copy.updateStamina(30,false);assert.deepEqual(copy.secondChance,{regen:0,stamina:0});
 copy.restore({health:50,stamina:50,exhausted:false,regenDelay:0,secondChance:{regen:9999,stamina:9999}});assert.deepEqual(copy.secondChance,{regen:15,stamina:30});
 copy.restore({health:50,stamina:50,exhausted:false,regenDelay:0});assert.deepEqual(copy.secondChance,{regen:0,stamina:0});copy.activateSecondChance();copy.damage(1000);copy.updateStamina(3,false);assert.equal(copy.health,0);assert.deepEqual(copy.secondChance,{regen:0,stamina:0});
 assert.equal(C.instantHealth,50);
});
test('pump interaction hits the visible model only, respects reach, occlusion and running state',()=>{
 const lever=new PumpLever(new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial());lever.update(false);
 const world=new CollisionWorld(),cam=new THREE.PerspectiveCamera(68,1,.1,100);let on=false;
 const trigger=new InteractionTrigger(lever.root.position,'pump',()=>{on=true;return true;},()=>!on,2.6,.2,lever.root);
 cam.position.set(-25.6,1.64,-25.5);cam.lookAt(-25.6,1.45,-27.55);cam.updateMatrixWorld();assert.equal(trigger.target(cam,world),true);
 cam.lookAt(-26.4,1.3,-27.72);cam.updateMatrixWorld();assert.equal(trigger.target(cam,world),false);
 cam.position.z=-22;cam.lookAt(lever.root.position);cam.updateMatrixWorld();assert.equal(trigger.target(cam,world),false);
 cam.position.z=-25.5;cam.lookAt(-25.6,1.45,-27.55);cam.updateMatrixWorld();world.addBox(-25.6,1.5,-26.5,2,3,.1);assert.equal(trigger.target(cam,world),false);
 world.colliders.length=0;trigger.action();assert.equal(trigger.target(cam,world),false);lever.update(true);assert.ok(lever.handle.rotation.x>1);
});

test('Second Chance and ordinary mushroom regen coexist without stacking multipliers or exceeding max HP',async()=>{
 const {ForestQuest,freshForest}=await import('../src/game/forest/ForestState');const stats=new PlayerStats(),s=freshForest(),quest=new ForestQuest(s);stats.damage(99);s.mushrooms.ordinary=1;quest.activate('ordinary');stats.activateSecondChance();
 stats.updateStamina(1,false);quest.tickEffect(1,n=>stats.heal(n));assert.equal(stats.health,58);
 stats.updateStamina(15,false);quest.tickEffect(15,n=>stats.heal(n));assert.equal(stats.health,100);
 stats.updateStamina(0,true);assert.equal(stats.secondChance.stamina,14);
});
