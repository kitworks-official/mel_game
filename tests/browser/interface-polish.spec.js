import {test} from '@playwright/test';
import assert from 'node:assert/strict';
async function boot(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
 await page.goto('/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored&&window.__game?.menuBackdrop);return errors;
}
async function backdrop(page,time){await page.evaluate(time=>{const g=window.__game;cancelAnimationFrame(g.frame);g.menuBackdrop.time=time;g.menuBackdrop.update(0,g.camera.aspect);g.renderer.render(g.menuBackdrop.scene,g.menuBackdrop.camera);},time);}
test('New menu: space crossing, forest save theme, pause map, settings, help and no in-game control strip',async({page})=>{
 test.setTimeout(240000);await page.setViewportSize({width:1280,height:800});const errors=await boot(page);
 assert.equal(await page.evaluate(()=>window.__game.menuBackdrop.theme),'space');
 await backdrop(page,0);assert.equal(await page.evaluate(()=>window.__game.menuBackdrop.visitor.visible),false);
 await page.screenshot({path:'.arena/menu-space-empty.png'});
 await backdrop(page,11);assert.equal(await page.evaluate(()=>window.__game.menuBackdrop.visitor.visible),true);
 await page.screenshot({path:'.arena/menu-space-train.png'});
 const stable=await page.evaluate(()=>{const g=window.__game,s=JSON.stringify(g.campaign.state);for(let i=0;i<900;i++)g.menuBackdrop.update(1/60,g.camera.aspect);return s===JSON.stringify(g.campaign.state);});assert.equal(stable,true);
 await page.getByRole('button',{name:'Управление',exact:true}).click();await page.getByRole('heading',{name:'Управление',exact:true}).waitFor();await page.getByRole('button',{name:'← Назад',exact:true}).click();
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);
 assert.equal(await page.locator('.controls-bar').count(),0);
 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'forest',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,heated:true,rested:true,key:true,shed:true,crowbar:true,firstFog:true,companion:'hammam'});c.applyPhase();c.setPose({x:0,y:0,z:16});c.forest.update(.02,true,g.camera,c.companion,false);c.save();});
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.menuBackdrop?.theme==='hammam');
 await backdrop(page,7.25);assert.equal(await page.evaluate(()=>window.__game.menuBackdrop.visitor.visible),true);await page.screenshot({path:'.arena/menu-hammam-rabbit.png'});
 await backdrop(page,20);assert.equal(await page.evaluate(()=>window.__game.menuBackdrop.visitor.visible),false);
 await page.getByRole('button',{name:'Continue campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);
 await page.keyboard.press('Escape');await page.getByRole('region',{name:'Пауза',exact:true}).waitFor();await page.getByLabel('Карта исследованного леса',{exact:true}).waitFor();
 await page.screenshot({path:'.arena/pause-map-desktop.png'});
 const unchanged=await page.evaluate(async()=>{const g=window.__game;const elapsed=g.campaign.state.elapsed,pos=JSON.stringify(g.controller.body.position),satiety=g.campaign.state.forest.rabbitSatiety;await new Promise(r=>setTimeout(r,250));return elapsed===g.campaign.state.elapsed&&pos===JSON.stringify(g.controller.body.position)&&satiety===g.campaign.state.forest.rabbitSatiety;});assert.equal(unchanged,true);
 await page.getByRole('button',{name:'Настройки',exact:true}).click();await page.getByRole('slider',{name:'Музыка',exact:true}).fill('0.32');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('murino.campaign.v1')).player.audio.musicVolume),.32);
 await page.getByRole('button',{name:'← Назад',exact:true}).click();
 await page.setViewportSize({width:640,height:420});await page.screenshot({path:'.arena/pause-map-compact.png'});
 const layout=await page.evaluate(()=>{const a=document.querySelector('.menu-content').getBoundingClientRect(),b=document.querySelector('.expanded-map').getBoundingClientRect();return {overlap:Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top),outside:b.right>innerWidth||b.bottom>innerHeight};});assert.equal(layout.overlap,false);assert.equal(layout.outside,false);
 await page.getByRole('button',{name:'Управление',exact:true}).click();await page.screenshot({path:'.arena/pause-help-compact.png'});await page.getByRole('button',{name:'← Назад',exact:true}).click();await page.getByRole('button',{name:'Resume',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);assert.equal(await page.locator('.controls-bar').count(),0);
 await page.evaluate(()=>window.__game.campaign.save());await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.menuBackdrop?.theme==='hammam');assert.equal(await page.evaluate(()=>window.__game.audio.values.musicVolume),.32);assert.deepEqual(errors,[]);
});
test('Plant buffers and supported inspection props; companion hops use actual movement, stop at idle and never change saved ground height',async({page})=>{
 test.setTimeout(180000);const errors=await boot(page);await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);
 const result=await page.evaluate(()=>{
  const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'forest',destination:'forest'});const f=c.forest,s=f.s;Object.assign(s,{intro:true,arrival:7,heated:true,rested:true,key:true,shed:true,crowbar:true,firstFog:true,companion:'hammam',rabbitTamed:true,friendly:true,cacheDig:4.5});c.applyPhase();s.enemies=[];f.rabbit.position.set(0,0,15);c.setPose({x:0,y:0,z:24});
  const heights=[],positions=[];for(let i=0;i<70;i++){f.update(1/60,true,g.camera,c.companion,false);heights.push(f.rabbit.children[0].position.y);positions.push(f.rabbit.position.z);}
  if(Math.max(...heights)-Math.min(...heights)<.02)throw Error('Follower still slides');if(positions.at(-1)-positions[0]<2)throw Error('Follower did not move');
  c.setPose({x:f.rabbit.position.x,y:0,z:f.rabbit.position.z+1});for(let i=0;i<120;i++)f.update(1/60,true,g.camera,c.companion,false);
  if(Math.abs(f.rabbit.children[0].position.y-.65)>.0002)throw Error('Idle keeps hopping');
  if(s.rabbitPosition[1]!==0)throw Error('Visual hop leaked into save');
  const before=JSON.stringify(s.rabbitPosition);f.update(.5,false,g.camera,c.companion,false);if(JSON.stringify(s.rabbitPosition)!==before)throw Error('Pet moved while paused');
  let count=0;f.scene.traverse(o=>{if(o.isInstancedMesh){if(o.count>o.instanceMatrix.count)throw Error(`Instance overflow: ${o.name} ${o.count}/${o.instanceMatrix.count}`);if(o.name.startsWith('Greenhouse leaves'))count=o.count;}});
  if(count!==177)throw Error('Unexpected greenhouse foliage count '+count);
  s.secrets.push('reward-pump');f.expansion.update(s);c.save();return {count,heightRange:Math.max(...heights)-Math.min(...heights),moved:positions.at(-1)-positions[0]};
 });console.log('PRESENTATION RESULT',result);
 for(const[name,pose,target]of [['drain-props',[-24,0,-47],[-30,1.6,-52.5]],['greenhouse-fixed',[-92,0,-18],[-94,1,-24]],['forest-passage-fixed',[-19,0,9],[-29,1,-5]],['pumps-fixed',[-23,0,-19],[-29,1,-27]]]){
  await page.setViewportSize({width:1280,height:800});await page.evaluate(({pose,target})=>{const g=window.__game,c=g.campaign;g.renderer.setPixelRatio(1);g.resize();c.setPose({x:pose[0],y:pose[1],z:pose[2]});g.camera.lookAt(...target);c.update(0,false);c.forest.updateVegetation(g.camera);g.publishStatus();g.renderer.render(c.scene,g.camera);},{pose,target});await page.screenshot({path:`.arena/${name}.png`});
 }
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);assert.equal(await page.evaluate(()=>window.__game.campaign.state.forest.rabbitTamed),true);assert.equal(await page.evaluate(()=>window.__game.campaign.state.forest.rabbitPosition[1]),0);assert.deepEqual(errors,[]);
});
