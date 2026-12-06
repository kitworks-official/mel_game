import {test} from '@playwright/test';
import assert from 'node:assert/strict';

test('Druun stays idle near a moving player, follows from far away and lands a rare real-footage melee hit',async({page})=>{
 test.setTimeout(240000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
 await page.goto('/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);
 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'store',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,companion:'hammam',crowbar:true,equipped:true});c.applyPhase();c.store.enter();g.renderer.setPixelRatio(.4);g.resize();});
 await page.waitForFunction(()=>{const v=window.__game.campaign.companion.videos[3];return Number.isFinite(v.duration)&&v.duration>0;});
 const result=await page.evaluate(()=>{
  const g=window.__game,c=g.campaign,f=c.store,actor=c.companion;actor.root.position.set(3,0,-40);c.setPose({x:0,y:0,z:-40});
  const start=actor.root.position.clone();let changes=0,last=actor.current;
  for(let i=0;i<100;i++){g.controller.body.position.x=Math.sin(i)*.4;f.update(.05,true,g.camera);if(actor.current!==last){changes++;last=actor.current;}}
  const near=actor.root.position.distanceTo(start);c.setPose({x:-8,y:0,z:-40});let walked=false;for(let i=0;i<100;i++){f.update(.05,true,g.camera);walked ||=actor.current===1;}
  for(let i=0;i<20;i++)f.update(.05,true,g.camera);
  const stopped=actor.current===0,gap=actor.root.position.distanceTo(g.controller.body.position);
  // Keep enemy AI stationary to isolate this contact; actual damage uses FogCombat.companionStrike.
  f.combat.update=()=>{};actor.root.position.set(5,0,-43);c.setPose({x:3,y:0,z:-43});f.combat.spawn('store-ally-test',6,-43);
  const enemy=f.s.enemies.find(e=>e.id==='store-ally-test');for(let i=0;i<100&&actor.current!==3;i++)f.update(.05,true,g.camera);
  if(actor.current!==3)throw Error('left-strike footage never started');window.__hpBefore=enemy.hp;
  return {near,changes,walked,stopped,gap,muted:actor.videos[1].muted,loop:actor.videos[3].loop,url:actor.videos[3].src};
 });
 assert.ok(result.near<.001);assert.ok(result.changes<=1);assert.ok(result.walked&&result.stopped);assert.ok(result.gap<=3.1);assert.equal(result.muted,true);assert.equal(result.loop,false);assert.ok(decodeURIComponent(result.url).includes('удар2(влево).mp4'));
 await page.waitForFunction(()=>{const v=window.__game.campaign.companion.videos[3];return !v.paused&&v.currentTime>=v.duration*.48&&!v.ended;},{},{timeout:15000,polling:20});
 const damage=await page.evaluate(()=>{const g=window.__game,f=g.campaign.store,e=f.s.enemies.find(e=>e.id==='store-ally-test');f.update(.01,true,g.camera);const first=e.hp;f.update(.01,true,g.camera);return {damage:window.__hpBefore-first,repeat:first-e.hp};});
 assert.deepEqual(damage,{damage:.5,repeat:0});assert.deepEqual(errors,[]);
});
