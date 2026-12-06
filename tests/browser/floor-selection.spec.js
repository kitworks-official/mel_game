import {test,expect} from '@playwright/test';
import assert from 'node:assert/strict';

test('Menu selects all three chapters directly; cancellation, clean state, audio and reload work',async({page})=>{
 test.setTimeout(420000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
 await page.goto('/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.evaluate(()=>{const g=window.__game;g.renderer.setPixelRatio(.5);g.resize();g.setAudioSettings({musicVolume:.27,muted:true});window.__initialColliderCount=g.campaign.systems.world.colliders.length;});
 await page.getByRole('button',{name:'Выбор этажа',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Выбор этажа',exact:true})).toBeVisible();
 for(const name of ['Пролог','Лес Бурмалды','Светофор'])await expect(page.getByRole('button',{name:`Начать этаж: ${name}`,exact:true})).toBeEnabled();
 // A cancelled confirmation does not mutate or erase the existing campaign.
 page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Начать этаж: Светофор',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.__game.campaign.state.phase),'train');
 async function choose(name,phase){
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:`Начать этаж: ${name}`,exact:true}).click();
  await page.waitForFunction(p=>{const g=window.__game;return g?.campaign?.restored&&!g.switchingFloor&&g.campaign.state.phase===p&&document.pointerLockElement===g.canvas;},phase,{timeout:120000});
  assert.equal(await page.evaluate(()=>window.__game.audio.values.musicVolume),.27);assert.equal(await page.evaluate(()=>window.__game.audio.values.muted),true);
  assert.equal(await page.evaluate(()=>window.__game.campaign.systems.world.colliders.length===window.__initialColliderCount),true);
 }
 async function picker(){await page.evaluate(()=>document.exitPointerLock());await page.getByRole('button',{name:'Выбор этажа',exact:true}).click();}
 await choose('Лес Бурмалды','forest');
 const forest=await page.evaluate(()=>{const g=window.__game,c=g.campaign;return {world:g.controller.world===c.forest.world,equipped:c.battery.owned,map:c.state.forest.mapUnlocked,crowbar:c.state.forest.crowbar,chapterDone:c.state.forest.completed};});
 assert.deepEqual(forest,{world:true,equipped:true,map:false,crowbar:false,chapterDone:false});
 // Dirty the old chapter to prove selection builds a fresh chapter rather than teleporting its old flags.
 await page.evaluate(()=>{const s=window.__game.campaign.state;s.forest.metDod=true;s.forest.mapUnlocked=true;s.store.flags.push('generator','courier-battery');s.store.completed=true;});
 await picker();await choose('Светофор','store');
 const store=await page.evaluate(()=>{const g=window.__game,c=g.campaign;return {world:g.controller.world===c.store.world,crowbar:c.state.forest.crowbar,flags:c.state.store.flags.filter(x=>x!=='arrived'),done:c.state.store.completed,fuel:c.state.store.fuel,quest:c.store.quests.find(q=>!q.done).id,pet:c.state.forest.rabbitTamed};});
 assert.deepEqual(store,{world:true,crowbar:true,flags:[],done:false,fuel:0,quest:'store-1',pet:false});
 // The selected floor is the ordinary campaign save, not a URL/debug-only override.
 await page.evaluate(()=>window.__game.campaign.save());await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 assert.equal(await page.evaluate(()=>window.__game.campaign.state.phase),'store');
 await page.evaluate(()=>{const g=window.__game;g.renderer.setPixelRatio(.5);g.resize();window.__initialColliderCount=g.campaign.systems.world.colliders.length;});
 await page.getByRole('button',{name:'Выбор этажа',exact:true}).click();await choose('Пролог','train');
 await page.waitForFunction(()=>window.__game.campaign.train.canAdvance,{},{timeout:15000});
 assert.deepEqual(await page.evaluate(()=>{const c=window.__game.campaign;return {phase:c.state.phase,light:c.battery.owned,meat:window.__game.inventory.counts.meat,intro:c.state.forest.intro,completed:c.state.store.completed};}),{phase:'train',light:false,meat:0,intro:false,completed:false});
 assert.deepEqual(errors,[]);
});
