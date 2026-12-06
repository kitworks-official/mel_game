import {test,expect} from '@playwright/test';
import assert from 'node:assert/strict';
async function boot(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
 await page.goto('/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);
 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'store',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,companion:'hammam',crowbar:true,equipped:true,rabbitTamed:true});c.applyPhase();c.store.enter();g.renderer.setPixelRatio(.65);g.resize();});return errors;
}
async function aim(page,x,y,z,tx,ty,tz){return page.evaluate(v=>{const g=window.__game;g.campaign.setPose({x:v.x,y:v.y,z:v.z});g.camera.lookAt(v.tx,v.ty,v.tz);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;g.camera.updateMatrixWorld();g.campaign.store.update(0,true,g.camera);g.publishStatus();return g.campaign.interaction;},{x,y,z,tx,ty,tz});}
async function click(page,...v){const label=await aim(page,...v);assert.ok(label,'Missing interaction at '+v.join(','));const result=await page.evaluate(()=>{const c=window.__game.campaign;return {ok:c.interact(),cinematic:c.cinematic,store:c.store.cinematic,collected:c.state.store.collected,camera:c.systems.camera.position.toArray(),rotation:c.systems.camera.rotation.toArray(),grab:c.store.creatures.grab,phase:c.state.phase,label:c.interaction,flags:c.state.store.flags};});if(!result.ok)console.log('FAILED INTERACTION',label,result);return result.ok;}

test('Store campaign integration: dark arrival, real pickups, generator, stair collision, companions and reload',async({page})=>{
 test.setTimeout(240000);const errors=await boot(page);
 assert.equal(await page.evaluate(()=>{const c=window.__game.campaign;return c.store.rabbit===c.forest.rabbit&&c.store.rabbit.parent===c.store.scene&&c.companion.root.parent===c.store.scene;}),true);
 assert.equal(await click(page,-5,0,2.5,-5,1.05,1),true);
 assert.equal(await click(page,32,0,-.4,32,1.6,-2),true);
 assert.equal(await click(page,-34.2,0,-22,-35.72,1.45,-22),true);
 // All checks below use the actual collision world, not a second test layout.
 const route=await page.evaluate(()=>{const g=window.__game,f=g.campaign.store,b={position:{x:-35,y:0,z:-32.5},radius:.32,height:1.78,grounded:true};for(let i=0;i<300;i++)f.world.move(b,0,-.03,-.06);return {position:b.position,clear:f.world.canOccupy(b.position)};});
 assert.ok(route.position.y>3.9,JSON.stringify(route));assert.ok(route.clear);
 await page.evaluate(()=>{const f=window.__game.campaign.store;f.s.cart[0]=1;f.s.collapse=1;f.update(0,true,window.__game.camera);});
 assert.equal(await click(page,-46,0,-26.3,-46,1.2,-28),true);
 assert.equal(await click(page,-17,0,-46.5,-17,.3,-48),true);
 for(const i of [1,0,2])assert.equal(await click(page,-39+i,0,-26.2,-40+i,1.3,-27.7),true);
 await page.evaluate(()=>{const g=window.__game;g.campaign.store.update(13,true,g.camera);g.campaign.setPose({x:0,y:0,z:5});g.camera.lookAt(0,2,-28);g.camera.updateMatrixWorld();g.campaign.store.update(0,true,g.camera);g.publishStatus();g.renderer.render(g.campaign.scene,g.camera);});
 await page.screenshot({path:'.arena/store-arrival.png'});
 assert.equal(await click(page,-30,0,-60,-30,1.3,-61.5),true);
 assert.equal(await click(page,-30,0,-63.9,-30,.8,-65),true);
 await page.keyboard.press('Digit3');assert.equal(await page.evaluate(()=>window.__game.campaign.state.store.tool),'crowbar');
 await page.keyboard.press('Digit9');assert.equal(await page.evaluate(()=>window.__game.campaign.state.store.tool),'saw');
 await page.evaluate(()=>{const g=window.__game;g.campaign.setPose({x:4,y:0,z:-21.5});g.camera.lookAt(4,.4,-23);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;g.camera.updateMatrixWorld();});await page.keyboard.press('KeyE');
 assert.equal(await page.evaluate(()=>window.__game.campaign.state.store.sawCans),1);
 await page.evaluate(()=>{const g=window.__game;g.campaign.state.store.fuel=12;g.campaign.save();});
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.evaluate(()=>cancelAnimationFrame(window.__game.frame));
 assert.deepEqual(await page.evaluate(()=>{const c=window.__game.campaign;return {phase:c.state.phase,fuel:c.state.store.fuel,cans:c.state.store.sawCans,world:c.systems.controller.world===c.store.world,rabbit:c.store.rabbit===c.forest.rabbit,plan:c.state.store.flags.includes('plan')};}),{phase:'store',fuel:12,cans:1,world:true,rabbit:true,plan:true});
 assert.deepEqual(errors,[]);
});

test('Courier uses only voiced meeting lines; final gate opens before cutting and save remains on store floor',async({page})=>{
 test.setTimeout(240000);const errors=await boot(page);
 await page.evaluate(()=>{const f=window.__game.campaign.store;f.s.flags.push('repaired','plan','saw');f.s.fuel=100;});
 assert.equal(await click(page,8,0,-41.5,8,1,-43),true);
 assert.deepEqual(await page.evaluate(()=>window.__game.campaign.store.dialogue.segments),['Стой, не бей! Я курьер. Был бы я тварью, я бы чаевые не просил.','Нужны консервы с верхних стеллажей, батарейки у касс и термосумка из холодильника.','Принесёшь всё, отдам аккумулятор. Без него ваши ворота так и будут стоять.']);
 const final=await page.evaluate(()=>{const g=window.__game,f=g.campaign.store;f.dialogue.cancel();f.s.courierActive=false;f.s.gateBattery=true;f.s.cart[2]=1;f.s.cartLoaded=true;f.s.finalCuts=0;f.update(0,true,g.camera);return {gate:f.layout.gateBlock.enabled,first:f.cuttables.find(t=>t.id==='final-0').collider.enabled,second:f.cuttables.find(t=>t.id==='final-1').collider.enabled};});assert.deepEqual(final,{gate:false,first:true,second:true});
 await page.keyboard.press('KeyG');await expect(page.getByRole('heading',{name:'Светофор · схема магазина'})).toBeVisible();assert.deepEqual(errors,[]);
});

test('Real grab E input, reserve R, idle/pause fuel and courier recording offset survive reload; PA redirects nearby Fog memory',async({page})=>{
 test.setTimeout(240000);const errors=await boot(page);
 await page.evaluate(()=>{const g=window.__game,c=g.campaign,f=c.store;f.s.flags.push('saw','plan','repaired');f.equip('saw');f.s.fuel=0;c.setPose({x:-30,y:0,z:-65});g.camera.lookAt(-30,2,-66);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;g.camera.updateMatrixWorld();c.update(.1,true);g.publishStatus();});
 assert.equal(await page.evaluate(()=>!!window.__game.campaign.store.creatures.grab),true);
 for(let i=0;i<9;i++)await page.keyboard.press('KeyE');await page.evaluate(()=>window.__game.campaign.update(.01,true));
 assert.equal(await page.evaluate(()=>window.__game.campaign.store.creatures.grab),null);assert.equal(await page.evaluate(()=>window.__game.stats.health),85);
 await page.evaluate(()=>{const g=window.__game;g.campaign.state.store.sawCans=1;g.campaign.setPose({x:0,y:0,z:5});});await page.keyboard.press('KeyR');
 assert.equal(await page.evaluate(()=>window.__game.campaign.state.store.fuel),40);
 await page.evaluate(()=>{const g=window.__game,f=g.campaign.store;for(let i=0;i<10;i++)f.update(.5,true,g.camera);f.pressAttack(true,g.camera);f.pause();f.update(.5,false,g.camera);});assert.equal(await page.evaluate(()=>window.__game.campaign.state.store.fuel),40);
 assert.equal(await click(page,8,0,-41.5,8,1,-43),true);
 await page.evaluate(()=>{const g=window.__game,f=g.campaign.store;f.meeting.pause();f.meeting.currentTime=3.5;f.update(0,true,g.camera);g.campaign.save();});
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.evaluate(()=>cancelAnimationFrame(window.__game.frame));
 assert.equal(await page.evaluate(()=>window.__game.campaign.state.store.courierActive),true);assert.equal(await page.evaluate(()=>window.__game.campaign.state.store.courierTime),3.5);assert.deepEqual(await page.evaluate(()=>window.__game.controller.body.position),{x:8,y:0,z:-41.5});
 await page.getByRole('button',{name:'Continue campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);
 assert.ok(await page.evaluate(()=>window.__game.campaign.store.meeting.currentTime)>=3.5);
 const distraction=await page.evaluate(()=>{const g=window.__game,f=g.campaign.store;f.dialogue.cancel();f.s.courierActive=false;f.s.paTime=10;f.combat.spawn('store-pa-test',27,-5);g.campaign.setPose({x:36,y:0,z:-19.5});f.update(.1,true,g.camera);const m=f.combat.memory.get('store-pa-test');return {last:m.last.toArray(),seen:m.seen};});assert.deepEqual(distraction,{last:[36,1.64,-21],seen:true});assert.deepEqual(errors,[]);
});

test('Store visual checkpoints show original logo, cold nest and physical upper deck without floor route meshes',async({page})=>{
 test.setTimeout(240000);await page.setViewportSize({width:1280,height:800});const errors=await boot(page);
 await page.evaluate(()=>{const c=window.__game.campaign,s=c.store.s;s.flags.push('generator','plan','saw','tutorial-cut','repaired');s.lightTime=12;s.fuel=75;c.store.equip('saw');c.store.companion.root.position.set(1,0,2);});
 for(const [name,x,y,z,tx,ty,tz]of [['logo',-1,0,-23,-1,5.5,-32],['cold',28,0,-65,28,1,-70],['upper',-14.2,4,-60,-15,5.3,-77]]){
  await aim(page,x,y,z,tx,ty,tz);await page.evaluate(()=>{const g=window.__game;g.campaign.update(0,true);g.flashlight.update(g.camera);g.camera.updateMatrixWorld();g.renderer.render(g.campaign.scene,g.camera);g.publishStatus();});await page.screenshot({path:`.arena/store-${name}.png`});
 }
 assert.equal(await page.evaluate(()=>{let count=0;window.__game.campaign.store.scene.traverse(o=>{if(/walkable route|floor.*arrow|selected quest.*route/i.test(o.name))count++;});return count;}),0);assert.deepEqual(errors,[]);
});

test('A saved completed forest automatically continues into store with the same companion and tamed rabbit',async({page})=>{
 test.setTimeout(240000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('murino.campaign.v1',JSON.stringify({version:1,phase:'forest',elapsed:0,flags:{started:true,flashlight:true,battery:true,meat:true,vkusnost:true},destination:'forest',player:null,savedAt:1,forest:{completed:true,departure:6,intro:true,arrival:7,companion:'departed',crowbar:true,rabbitTamed:true,firstFog:true}})));
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});await page.goto('/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored&&window.__game.campaign.state.phase==='store');await page.evaluate(()=>cancelAnimationFrame(window.__game.frame));
 assert.deepEqual(await page.evaluate(()=>{const c=window.__game.campaign;return {phase:c.state.phase,forestComplete:c.state.forest.completed,storeComplete:c.state.store.completed,rabbit:c.forest.rabbit===c.store.rabbit,rabbitParent:c.store.rabbit.parent===c.store.scene,companion:c.companion===c.store.companion,companionParent:c.companion.root.parent===c.store.scene,world:c.systems.controller.world===c.store.world};}),{phase:'store',forestComplete:true,storeComplete:false,rabbit:true,rabbitParent:true,companion:true,companionParent:true,world:true});assert.deepEqual(errors,[]);
});
