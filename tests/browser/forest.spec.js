import {test} from '@playwright/test';
import assert from 'node:assert/strict';

// Instrument the development module in the test response only. Production exposes no debug API.

test('Geometric floors, wooden bathhouse and collision-aware Druun',async({page})=>{
page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')})});
 await page.goto('http://localhost:5173',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);

 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'forest',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,companion:'hammam',companionPosition:[2,0,3],heated:true,rested:true,key:true,shed:true,crowbar:true,equipped:true,firstFog:true,button:true});c.applyPhase();g.renderer.setPixelRatio(.65);g.resize();});
 const aim=async(x,z,tx,ty,tz,y=0)=>page.evaluate(({x,z,tx,ty,tz,y})=>{const g=window.__game;g.campaign.setPose({x,y,z});g.camera.lookAt(tx,ty,tz);g.camera.updateMatrixWorld();g.campaign.update(0,true);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;},{x,z,tx,ty,tz,y});
 const use=async(label,x,z,tx,ty,tz,y=0)=>{await aim(x,z,tx,ty,tz,y);const hint=await page.evaluate(()=>window.__game.campaign.forest.interaction(window.__game.camera));console.log('USE',label,hint);assert.ok(hint,label+' missing');await page.keyboard.press('KeyE');};
 const has=async flag=>page.evaluate(flag=>window.__game.campaign.state.forest.secrets.includes(flag),flag);

 await page.evaluate(async()=>{const g=window.__game,f=g.campaign.forest;g.renderer.setPixelRatio(.8);g.resize();f.s.enemies=[];f.s.mushrooms={ordinary:2,golden:1,universal:1};f.s.collected=['crowbar'];f.s.pumpValves=[true,false,true];f.s.cartProgress=5;f.s.friendly=true;f.s.secrets=['pump-running','reward-pump','cable-connected','reward-battery','order-open','reward-pouch','branches-delivered'];for(const actor of [f.dod,g.campaign.companion]){for(const v of actor.videos){v.muted=true;await v.play();await new Promise(r=>setTimeout(r,100));v.pause();}}document.querySelectorAll('.entry-panel,.masthead,.controls-bar,.mobile-warning,.forest-inventory,.player-hud,.film-grain,.campaign-objective,.walk-status').forEach(e=>e.style.visibility='hidden');});
 const shot=async(name,x,z,tx,ty,tz)=>{await aim(x,z,tx,ty,tz);await page.evaluate(()=>{const g=window.__game;g.flashlight.update(g.camera);g.publishStatus();g.renderer.render(g.campaign.scene,g.camera)});await page.screenshot({path:'.arena/task13-'+name+'.png'});console.log('SHOT',name)};
 await shot('bath-exterior',17,18,0,2.9,0);
 await shot('bath-inside',0,5,0,2,-5);
 await shot('floor',-26,-4,-26,0,-10);
 console.log('NAV',await page.evaluate(async()=>{const {CollisionNavigator}=await import('/src/game/campaign/CollisionNavigator.ts');const {Vector3}=await import('/node_modules/.vite/deps/three.js'),f=window.__game.campaign.forest,p=new Vector3(1,0,40),n=new CollisionNavigator(f.world);let steps=0;for(const goal of [[4,0,27],[0,0,12],[2,0,8],[2,0,3]]){let ok=false;for(let i=0;i<1500&&!ok;i++){ok=n.move(p,{x:goal[0],y:goal[1],z:goal[2]},3.1,1/30);steps++;if(!f.world.canOccupy(p,.28,1.8))throw Error('Actor collider overlap '+p.toArray());}if(!ok)throw Error('Actor stuck '+p.toArray());}return {p:p.toArray(),steps};}));
 console.log('ERRORS',errors);assert.deepEqual(errors,[]);

});

test('Real HP loss across four attacks, six positions and four frame rates',async({page})=>{
page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')})});
 await page.goto('http://localhost:5173',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);

 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'forest',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,companion:'hammam',companionPosition:[2,0,3],heated:true,rested:true,key:true,shed:true,crowbar:true,equipped:true,firstFog:true,button:true});c.applyPhase();g.renderer.setPixelRatio(.65);g.resize();});
 const aim=async(x,z,tx,ty,tz,y=0)=>page.evaluate(({x,z,tx,ty,tz,y})=>{const g=window.__game;g.campaign.setPose({x,y,z});g.camera.lookAt(tx,ty,tz);g.camera.updateMatrixWorld();g.campaign.update(0,true);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;},{x,z,tx,ty,tz,y});
 const use=async(label,x,z,tx,ty,tz,y=0)=>{await aim(x,z,tx,ty,tz,y);const hint=await page.evaluate(()=>window.__game.campaign.forest.interaction(window.__game.camera));console.log('USE',label,hint);assert.ok(hint,label+' missing');await page.keyboard.press('KeyE');};
 const has=async flag=>page.evaluate(flag=>window.__game.campaign.state.forest.secrets.includes(flag),flag);

 console.log('COMBAT',await page.evaluate(async()=>{
 const T=await import('/node_modules/.vite/deps/three.js'),{FogCombat}=await import('/src/game/forest/FogCombat.ts'),{ForestPalette}=await import('/src/game/forest/ForestMaterials.ts'),{CollisionWorld}=await import('/src/game/collision.ts'),{freshForest,ForestQuest}=await import('/src/game/forest/ForestState.ts'),{PlayerStats}=await import('/src/game/PlayerStats.ts');
 const s=freshForest();s.crowbar=s.equipped=true;const stats=new PlayerStats(),world=new CollisionWorld(),combat=new FogCombat(new T.Scene(),world,s,new ForestQuest(s),n=>stats.damage(n),()=>{},new ForestPalette()),cam=new T.PerspectiveCamera();combat.move=()=>{};const checks=[];
 for(const hz of [15,30,60,144])for(const kind of ['charged','burst','scan','throw'])for(const mode of ['front','flank','back','close','moving','cover']){
  combat.resetTransient();s.enemies.length=0;world.colliders.length=0;stats.restore({health:100,stamina:100,regenDelay:0,exhausted:false});combat.spawn('first',-20,-4);const e=s.enemies[0],distance=mode==='close'?2:14;cam.position.set(-20,1.64,-4+distance);cam.rotation.set(0,mode==='flank'?Math.PI/2:mode==='back'?Math.PI:0,0);cam.updateMatrixWorld();e.aim=[cam.position.x,1.44,cam.position.z];
  if(mode==='cover')world.addBox(-20,1.6,2,8,3.2,.4,'cover');combat.director.owner='first';combat.director.gap=0;combat.tactics.set('first',{kind,t:0,fired:0,hit:false,stun:0,rest:0});const duration=kind==='throw'?3.4:3.5;
  for(let i=0;i<Math.ceil(duration*hz);i++){if(mode==='moving')cam.position.x+=3.5/hz;combat.update(1/hz,cam,false);}
  const loss=100-stats.health;checks.push({hz,kind,mode,loss});if(['moving','cover'].includes(mode)&&loss!==0)throw Error('unfair '+JSON.stringify(checks.at(-1)));if(!['moving','cover'].includes(mode)&&loss===0)throw Error('missed real body '+JSON.stringify(checks.at(-1)));
 }
 // Real six-hit durability and anti-stunlock: second blow still damages but cannot reset the warning again.
 combat.resetTransient();s.enemies.length=0;world.colliders.length=0;combat.spawn('lowland',-20,-4);let e=s.enemies[0];cam.position.set(-20,1.64,-2);cam.lookAt(-20,1.4,-4);combat.tactics.set(e.id,{kind:'charged',t:1,fired:0,hit:false,stun:0,rest:0});combat.strike(cam);if(e.hp!==5)throw Error('health not centralized');combat.tactics.get(e.id).t=1;combat.strike(cam);if(e.hp!==4||combat.tactics.get(e.id).t!==1)throw Error('stunlock or damage immunity');for(let i=0;i<4;i++)combat.strike(cam);if(e.hp!==0)throw Error('not six hits');
 // Multi-throw remains one director owner throughout both flights, with real HP loss.
 combat.resetTransient();s.enemies.length=0;combat.spawn('wave-1-1',-20,-4);e=s.enemies[0];cam.position.set(-20,1.64,10);stats.restore({health:100,stamina:100,regenDelay:0,exhausted:false});e.aim=[-20,1.44,10];combat.director.owner=e.id;combat.director.gap=0;combat.tactics.set(e.id,{kind:'throw',t:0,fired:0,hit:false,stun:0,rest:0});let peak=0;for(let i=0;i<300;i++){combat.update(1/60,cam,false);peak=Math.max(peak,combat.projectiles.length);if(combat.projectiles.length&&combat.director.owner!==e.id)throw Error('lost multi-throw ownership');}if(peak<2||stats.health>=100)throw Error('multi-throw is cosmetic');
 // Safe hammam suppresses every damage pathway.
 const health=stats.health;for(let i=0;i<300;i++)combat.update(1/60,cam,true);if(stats.health!==health)throw Error('unsafe hammam');combat.dispose();return {checks,multiThrow:{peak,hpLoss:100-health},durability:6};
 }));
 console.log('ERRORS',errors);assert.deepEqual(errors,[]);

});

test('New main mechanisms, pet chain, physical routes, three waves and departure',async({page})=>{
page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')})});
 await page.goto('http://localhost:5173',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);

 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'forest',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,companion:'hammam',companionPosition:[2,0,3],heated:true,rested:true,key:true,shed:true,crowbar:true,equipped:true,firstFog:true,button:true});c.applyPhase();g.renderer.setPixelRatio(.65);g.resize();});
 const aim=async(x,z,tx,ty,tz,y=0)=>page.evaluate(({x,z,tx,ty,tz,y})=>{const g=window.__game;g.campaign.setPose({x,y,z});g.camera.lookAt(tx,ty,tz);g.camera.updateMatrixWorld();g.campaign.update(0,true);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;},{x,z,tx,ty,tz,y});
 const use=async(label,x,z,tx,ty,tz,y=0)=>{await aim(x,z,tx,ty,tz,y);const hint=await page.evaluate(()=>window.__game.campaign.forest.interaction(window.__game.camera));console.log('USE',label,hint);assert.ok(hint,label+' missing');await page.keyboard.press('KeyE');};
 const has=async flag=>page.evaluate(flag=>window.__game.campaign.state.forest.secrets.includes(flag),flag);

 const result=await page.evaluate(async()=>{
 const g=window.__game,c=g.campaign,f=c.forest,s=f.s,T=await import('/node_modules/.vite/deps/three.js');
 Object.assign(s,{firstFog:false,button:false,fuse:false,panel:false,reunion:false,installed:false,friendly:true,metDod:true,cacheDig:0});s.secrets=[];s.enemies=[];f.combat.resetTransient();
 const pose=(x,z,tx,ty,tz,y=0)=>{c.setPose({x,y,z});g.camera.lookAt(tx,ty,tz);g.camera.updateMatrixWorld();f.update(0,true,g.camera,c.companion,true);};
 const use=(name,x,z,tx,ty,tz,y=0)=>{pose(x,z,tx,ty,tz,y);const hint=f.interaction(g.camera);if(!hint?.includes(name))throw Error('Missing '+name+' got '+hint);if(!f.interact(g.camera))throw Error('Failed '+hint);return hint;};
 const tick=(seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)f.update(1/60,true,g.camera,c.companion,true);};
 const kill=(id)=>{const e=s.enemies.find(e=>e.id===id);if(!e)throw Error('Not spawned '+id);let hits=0;while(e.hp>0&&hits<12){g.stats.restoreStamina(100);g.stats.heal(100);pose(e.x,e.z+2,e.x,1.4,e.z);if(!f.combat.attack(g.camera)){tick(.8);continue;}tick(.72);hits++;}if(e.hp>0)throw Error('Cannot kill '+id);return hits;};
 use('Дод',4.8,1.2,4.8,1.3,-.8);f.rabbitVoice.playbackRate=4;for(let i=0;i<350&&f.dialogue.active;i++){await new Promise(r=>setTimeout(r,20));f.update(.02,true,g.camera,c.companion,true);}if(!s.rabbitClue)throw Error('Recorded clue not completed '+f.dialogue.mediaError);if(s.cacheDig)throw Error('Cache required by clue');
 use('Сладкий корешок',-92.3,-23.6,-94.1,1.23,-23.6,.11);const rp=f.rabbit.position;use('Сладкий корешок',rp.x,rp.z+2,rp.x,.7,rp.z);if(!s.rabbitTamed||s.sweetRoot||s.cacheDig)throw Error('Taming/cache dependency');
 // Actual combat gates and progression. Only stamina/health are accelerated to isolate mechanism correctness.
 pose(-23,-2,-19,1.4,2);tick(.02);const kills={first:kill('first')};tick(.1);if(!s.firstFog)throw Error('Tutorial not cleared');
 if(f.pickups.find(p=>p.id==='button').available())throw Error('Button gate bypass');
 use('Полив секции 1',-83,-11,-83,1.3,-12.88,.11);use('Полив секции 2',-83,-22,-83,1.3,-23.88,.11);use('Приводной ремень',-74,-24,-74,1.85,-26,.11);
 use('Вентиль 1',-31,-25.3,-31,1.4,-27.3,.12);use('Вентиль 3',-27,-25.3,-27,1.4,-27.3,.12);use('Запустить насос',-25.6,-24.9,-25.6,1.3,-27.72,.12);
 pose(-40,-39,-44,1.4,-31);tick(.1);kills.lowland=kill('lowland');use('Кнопка вызова',-40,-42,-40,.55,-44);
 for(let i=0;i<3;i++)use('Реле '+(i+1),-83.5+i*1.5,-70.5,-83.5+i*1.5,1.3,-72.5);
 pose(72,-90.7,72,1.64,-100);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;g.controller.keys.add('KeyW');for(let i=0;i<600&&s.bridgeProgress<4;i++){g.controller.update(1/60);f.update(1/60,true,g.camera,c.companion,true,true);}g.controller.keys.clear();if(s.bridgeProgress<4||g.controller.body.position.z> -94)throw Error('Bridge physical W push failed '+JSON.stringify({bridge:s.bridgeProgress,p:g.controller.body.position}));
 pose(113,-61,113,1,-65);tick(.1);kills.ravineA=kill('ravine-pursuer');kills.ravineB=kill('ravine-mixed');use('Дальний рубильник',113.6,-50.6,113.6,1.35,-52.5);
 pose(36,-29,36,1,-36);tick(.1);if(f.pickups.find(p=>p.id==='fuse').available())throw Error('Fuse gate bypass');kills.tower=kill('tower');kills.towerMixed=kill('tower-mixed');pose(36.9,-29.5,36.9,1.4,-31.3);tick(.8);if(!f.combat.attack(g.camera))throw Error('Latch swing');tick(.8);if(!s.panel)throw Error('Latch did not open');use('Предохранитель',36.9,-29.5,36.9,1.2,-31.6);
 pose(17.7,-29,19.4,.7,-29);tick(.8);f.combat.attack(g.camera);tick(.8);if(!s.secrets.includes('cart-released'))throw Error('Brake not released by strike');for(let i=0;i<600&&s.cartProgress<5;i++){pose(18.8+s.cartProgress,-29,26,1.64,-29);g.stats.restoreStamina(100);f.update(1/60,true,g.camera,c.companion,true,true);}if(s.cartProgress<5)throw Error('Cart physical push failed');use('Подключить кабель',23.7,-29,25.4,1.1,-29);
 f.talkCompanion();if(!s.reunion)throw Error('reunion gate');
 const {restoreForest}=await import('/src/game/forest/ForestState.ts'),{mainPreparation}=await import('/src/game/forest/ForestJourney.ts');const r=restoreForest(JSON.parse(JSON.stringify(s)));if(!mainPreparation(r)||!r.rabbitTamed||r.bridgeProgress!==4||!r.rabbitClue||!r.collected.includes('pump-belt'))throw Error('Save restoration failed');
 // Traversal uses the actual collision world rather than teleporting the actor through the new areas.
 const {CollisionNavigator}=await import('/src/game/campaign/CollisionNavigator.ts');const walk=async(points,start)=>{const p=new T.Vector3(...start),n=new CollisionNavigator(f.world,.32,1.78);let steps=0;for(const [x,y,z]of points){let done=false;for(let i=0;i<3600&&!done;i++){done=n.move(p,{x,y,z},4.2,1/30);if(!f.world.canOccupy(p,.32,1.78))throw Error('Route collider overlap '+p.toArray());steps++;}if(!done)throw Error('Route blocked '+p.toArray()+' goal '+[x,y,z]);}return {end:p.toArray(),steps};};
 const walks=[];walks.push(await walk([[-57,0,-8],[-83,.11,-7],[-83,.11,-13],[-83,.11,-24],[-83,0,-32],[-82,0,-58],[-82,0,-70]],[-33,0,-4]));walks.push(await walk([[72,0,-86],[87,.12,-86],[104,.12,-86],[113,0,-80],[113,0,-76]],[69,0,-86]));
 // Companion route is collision-aware and distance-gated: follow its actual progress.
 for(let i=0;i<4000&&s.companion!=='panel';i++){const p=c.companion.root.position;c.setPose({x:p.x+1,y:p.y,z:p.z+2});f.update(1/30,true,g.camera,c.companion,true);}if(s.companion!=='panel')throw Error('Druun reunion route stuck '+c.companion.root.position.toArray());
 use('Установить',3.8,-69.8,3.8,1.5,-71.5);const waves=[];for(let wave=1;wave<=3;wave++){
  if(s.panelFault)use('Сбросить защиту',3.8,-69.8,3.8,1.5,-71.5);pose(0,-70,0,1.4,-64);for(let i=0;i<600&&s.wave<wave;i++)f.update(1/60,true,g.camera,c.companion,true);if(s.wave!==wave)throw Error('Missing wave '+wave);const ids=s.enemies.filter(e=>e.hp>0).map(e=>e.id);waves.push(ids.length);for(const id of ids)kill(id);
 }if(!f.defenseDone)throw Error('Defense does not complete');pose(0,-72,0,1,-77);tick(15);if(!f.freight.contains(c.companion.root.position))throw Error('Druun cabin path blocked '+c.companion.root.position.toArray());use('Отправиться',0,-75.4,1,1.4,-75.6);tick(6.2);if(!s.completed)throw Error('Departure did not complete');c.save();
 return {kills,walks,waves,completed:s.completed,tamed:s.rabbitTamed,cache:s.cacheDig,bridge:s.bridgeProgress,cart:s.cartProgress,flags:s.secrets,save:true};
 });console.log('CONTENT',result);
 await page.evaluate(()=>{const g=window.__game;g.campaign.setPose({x:-63,y:0,z:-1});g.camera.lookAt(-83,2,-17);g.camera.updateMatrixWorld();g.campaign.forest.update(0,true,g.camera,g.campaign.companion,true);g.publishStatus();g.renderer.render(g.campaign.scene,g.camera)});await page.screenshot({path:'.arena/task13-greenhouse.png'});
 await page.evaluate(()=>{const g=window.__game;g.campaign.setPose({x:65,y:0,z:-76});g.camera.lookAt(89,2,-96);g.camera.updateMatrixWorld();g.campaign.forest.update(0,true,g.camera,g.campaign.companion,true);g.publishStatus();g.renderer.render(g.campaign.scene,g.camera)});await page.screenshot({path:'.arena/task13-ravine.png'});
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.evaluate(()=>cancelAnimationFrame(window.__game.frame));assert.equal(await page.evaluate(()=>window.__game.campaign.state.forest.completed),true);assert.equal(await page.evaluate(()=>window.__game.campaign.state.forest.rabbitTamed),true);console.log('COMPLETION/PET RELOAD PASS');
 console.log('ERRORS',errors);assert.deepEqual(errors,[]);

});

test('Original Druun recording: pause, checkpoint resume and exactly one completion',async({page})=>{
page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')})});
 await page.goto('http://localhost:5173',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);


 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);c.campaign.setPhase('apartment');c.applyPhase();c.update(0,true);});
 await page.waitForFunction(()=>window.__game.campaign.introAudio.readyState>=2&&!window.__game.campaign.introAudio.paused);
 assert.equal(await page.evaluate(()=>window.__game.campaign.dialogue.speaker),'Друн');
 await page.evaluate(()=>{const c=window.__game.campaign;c.introAudio.currentTime=4.2;c.update(.02,true);c.pause();});
 const paused=await page.evaluate(()=>window.__game.campaign.introAudio.currentTime);await page.waitForTimeout(150);assert.ok(Math.abs(await page.evaluate(()=>window.__game.campaign.introAudio.currentTime)-paused)<.05);
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.evaluate(()=>cancelAnimationFrame(window.__game.frame));
 await page.getByRole('button',{name:'Continue campaign',exact:true}).click();await page.evaluate(()=>{const g=window.__game;cancelAnimationFrame(g.frame);g.campaign.update(.01,true)});await page.waitForFunction(()=>!window.__game.campaign.introAudio.paused);
 const resume=await page.evaluate(()=>window.__game.campaign.introAudio.currentTime);assert.ok(resume>=4.1&&resume<6,'resume timestamp '+resume);
 const finished=await page.evaluate(async()=>{const c=window.__game.campaign,a=c.introAudio;a.playbackRate=4;let end=0;const onend=()=>end++;a.addEventListener('ended',onend);for(let i=0;i<400&&!c.state.forest.intro;i++){await new Promise(r=>setTimeout(r,20));c.update(.02,true);}if(!c.state.forest.intro)throw Error('Original audio never completed');const result={duration:a.duration,time:a.currentTime,ended:a.ended,endEvents:end,speaker:c.dialogue.speaker};for(let i=0;i<1000&&c.state.forest.companion!=='waiting';i++)c.update(1/30,true);if(c.state.forest.companion!=='waiting')throw Error('Apartment route stuck '+c.companion.root.position.toArray());c.update(1,true);result.intro=c.state.forest.intro;result.companion=c.state.forest.companion;result.restarted=!a.paused;c.save();return result;});
 assert.equal(finished.endEvents,1);assert.equal(finished.restarted,false);assert.ok(finished.ended);assert.ok(Math.abs(finished.duration-finished.time)<.02);console.log('INTRO', {resume,...finished});
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.evaluate(()=>{cancelAnimationFrame(window.__game.frame);window.__game.campaign.update(.1,true)});assert.equal(await page.evaluate(()=>window.__game.campaign.dialogue.active),false);assert.equal(await page.evaluate(()=>window.__game.campaign.state.forest.intro),true);
 console.log('CRASH/AWAKENING PASS');console.log('ERRORS',errors);assert.deepEqual(errors,[]);

});

test('Hungry pet, help, cutscene wait and checkpoints in all new areas',async({page})=>{
page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')})});
 await page.goto('http://localhost:5173',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);

 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'forest',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,companion:'hammam',companionPosition:[2,0,3],heated:true,rested:true,key:true,shed:true,crowbar:true,equipped:true,firstFog:true,button:true});c.applyPhase();g.renderer.setPixelRatio(.65);g.resize();});
 const aim=async(x,z,tx,ty,tz,y=0)=>page.evaluate(({x,z,tx,ty,tz,y})=>{const g=window.__game;g.campaign.setPose({x,y,z});g.camera.lookAt(tx,ty,tz);g.camera.updateMatrixWorld();g.campaign.update(0,true);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;},{x,z,tx,ty,tz,y});
 const use=async(label,x,z,tx,ty,tz,y=0)=>{await aim(x,z,tx,ty,tz,y);const hint=await page.evaluate(()=>window.__game.campaign.forest.interaction(window.__game.camera));console.log('USE',label,hint);assert.ok(hint,label+' missing');await page.keyboard.press('KeyE');};
 const has=async flag=>page.evaluate(flag=>window.__game.campaign.state.forest.secrets.includes(flag),flag);

 console.log('PET',await page.evaluate(()=>{const g=window.__game,f=g.campaign.forest,s=f.s;s.rabbitTamed=true;s.rabbitSatiety=0;s.enemies=[];f.combat.resetTransient();g.campaign.setPose({x:-14,y:0,z:21});f.update(0,true,g.camera,g.campaign.companion,true);f.rabbit.position.set(-14,0,17);const before=f.rabbit.position.clone();for(let i=0;i<60;i++)f.updatePet(1/60);if(f.rabbit.position.distanceTo(before)<.4)throw Error('Hungry pet did not follow');const paused=f.rabbit.position.clone();f.dialogue.start('Дод',['test'],1,()=>{});for(let i=0;i<30;i++)f.updatePet(1/30);if(f.rabbit.position.distanceTo(paused)>.0001)throw Error('Pet moved during dialogue');f.dialogue.cancel();
 f.combat.spawn('pet-target',-14,17);const e=s.enemies[0];s.rabbitSatiety=50;f.rabbit.position.set(-14,0,17);f.petCooldown=0;const hp=e.hp;f.updatePet(.02);if(e.hp!==hp-.25||f.petRetreat<=0)throw Error('Pet help is cosmetic');s.rabbitSatiety=0;f.petCooldown=0;const hungry=e.hp;f.updatePet(.02);if(e.hp!==hungry)throw Error('Hungry pet still attacks');return {follow:true,pause:true,help:hp-e.hp,retreat:f.petRetreat,hungerDisablesHelp:true};}));
 const locations=[];
 for(const p of [{x:-83,y:.11,z:-11},{x:-82,y:0,z:-70},{x:65,y:0,z:-76}]){
  await page.evaluate(p=>{const g=window.__game,c=g.campaign,s=c.state.forest;s.departure=0;s.completed=false;s.reunion=false;s.companion='hammam';s.sweetRoot=true;s.rabbitClue=true;s.bridgeProgress=2.3;s.rabbitSatiety=41;s.secrets.push('relay-0');c.setPose(p);c.update(0,true);c.save();},p);
  await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.evaluate(()=>cancelAnimationFrame(window.__game.frame));
  const r=await page.evaluate(()=>{const g=window.__game;return {p:g.controller.body.position,s:g.campaign.state.forest};});assert.ok(Math.hypot(r.p.x-p.x,r.p.z-p.z)<.2,'New area checkpoint lost '+JSON.stringify(r.p));assert.equal(r.s.sweetRoot,true);assert.equal(r.s.rabbitTamed,true);assert.equal(r.s.bridgeProgress,2.3);assert.equal(r.s.rabbitSatiety,41);assert.ok(r.s.discovered.length);locations.push({p:r.p,root:r.s.sweetRoot,discovery:r.s.discovered.length});
 }
 console.log('NEW AREA RELOAD',locations);
 console.log('ERRORS',errors);assert.deepEqual(errors,[]);

});
