import {test} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
async function boot(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/.test(m.text()))errors.push(m.text());});
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
 await page.goto('/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);await page.getByRole('button',{name:'Start campaign',exact:true}).click();await page.waitForFunction(()=>!!document.pointerLockElement);
 await page.evaluate(()=>{const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);Object.assign(c.state,{phase:'store',destination:'forest'});Object.assign(c.state.forest,{intro:true,arrival:7,companion:'hammam',crowbar:true,equipped:true,rabbitTamed:true});c.applyPhase();c.store.enter();g.renderer.setPixelRatio(.7);g.resize();});return errors;
}
test('Real store perimeter movement, physical paths, locked stage sequencing and battery support poses',async({page})=>{
 test.setTimeout(300000);const errors=await boot(page);
 const result=await page.evaluate(()=>{
  const g=window.__game,f=g.campaign.store,w=f.world,s=f.s;
  const check=(b,msg)=>{if(!b)throw Error(msg);};
  const move=(x,y,z,dx,dy,dz)=>{const body={position:{x,y,z},radius:.32,height:1.78,grounded:y===0};w.move(body,dx,dy,dz);return body.position;};
  // Debris already exists before the saw and before power. Quest activation must not spawn it.
  const debris=f.cuttables.map(t=>({id:t.id,position:t.mesh.position.toArray(),visible:t.mesh.visible,solid:t.collider.enabled,cuttable:t.enabled()}));
  check(debris.length===4&&debris.every(t=>t.visible&&t.solid&&!t.cuttable),'debris spawned only when quest became active');
  let samples=0;
  for(const y of [0,.8,1.4,4.2,5.8])for(let x=-51.25;x<51.5;x+=.25){const p=move(x,y,-95,0,0,-3);check(p.z> -95.7,`dock bypass ${x}/${y}`);samples++;}
  for(const y of [0,.8,1.4]){
   for(let z=-29.5;z< -16.5;z+=.25){check(move(-34,y,z,-4,0,0).x> -35.6,`tech east ${z}`);samples++;}
   for(let x=-51.5;x< -36.5;x+=.25){check(move(x,y,-14.5,0,0,-4).z> -15.6,`tech north ${x}`);check(move(x,y,-31.5,0,0,4).z< -30.4,`tech south ${x}`);samples+=2;}
  }
  // Flood the ACTUAL world's walkable floor. No quest flags in the pathfinder, no test walls.
  const flood=()=>{
   const cells=new Map(),queue=[[0,6]],key=(x,z)=>`${x},${z}`;cells.set(key(0,6),null);
   for(let head=0;head<queue.length;head++){const [x,z]=queue[head];for(const [dx,dz]of [[.5,0],[-.5,0],[0,.5],[0,-.5]]){const nx=x+dx,nz=z+dz,k=key(nx,nz);if(nx< -51.5||nx>51.5||nz< -107||nz>13||cells.has(k)||!w.canStand({x:nx,y:0,z:nz}))continue;cells.set(k,[x,z]);queue.push([nx,nz]);}}
   return cells;
  };
  const closed=flood();check(!closed.has('-40,-22'),'tech room reachable with locked door');check(!closed.has('0,-102'),'lift reachable before battery');
  // Try opening with no key using the real E target and action.
  g.campaign.setPose({x:-34.2,y:0,z:-22});g.camera.lookAt(-35.72,1.45,-22);g.camera.updateMatrixWorld();check(!f.interact(g.camera),'unkeyed door opened');
  s.flags.push('tech-key');check(f.interact(g.camera),'key did not open doorway');f.update(0,true,g.camera);
  const open=flood();check(open.has('-40,-22'),'generator room unreachable after key');check(!open.has('0,-102'),'lift bypass after technical door');
  for(const [x,z]of [[-10,-8],[10,-70]]){g.campaign.setPose({x,y:0,z:z+1.5});g.camera.lookAt(x,1.4,z+.14);g.camera.updateMatrixWorld();check(f.interaction(g.camera)==='Подключить громкую связь',`junction inaccessible ${x}/${z}`);}
  // Reconstruct and physically walk the floor path from arrival to technical room with collision.move.
  let node=[-40,-22],path=[];while(node){path.push(node);node=open.get(node.join(','));}path.reverse();
  const body={position:{x:0,y:0,z:6},radius:.32,height:1.78,grounded:true};for(const [x,z]of path.slice(1)){w.move(body,x-body.position.x,-.02,z-body.position.z);check(Math.hypot(body.position.x-x,body.position.z-z)<.03,'path movement blocked');}
  for(const p of [[-17,-46.5],[-30,-60],[26.5,-53],[43.5,-67.5],[8,-41.5],[32,-.5],[-5.5,-93]])check(open.has(p.join(',')),`unreachable fixture approach ${p}`);
  s.flags.push('courier-battery');f.update(0,true,g.camera);
  const cargo=f.batteryCargo;
  // Use object-local support coordinates, checked again below with actual model bounds.
  check(cargo.parent===f.scene&&Math.abs(cargo.position.y-.76)<.001,'reward not on courier table');
  s.cartLoaded=true;f.update(0,true,g.camera);check(cargo.parent===f.layout.carts[2]&&Math.abs(cargo.position.y-.695)<.001,'battery sinks into trolley');
  // Ground control cannot be activated until delivery and pallet/card conditions.
  const release=f.triggers.find(t=>t.label==='Подключить аккумулятор к воротам');check(!release.enabled(),'gate released early');
  s.cart[2]=1;s.pallet=1;s.flags.push('access-card');f.update(0,true,g.camera);check(release.enabled(),'delivered battery cannot connect');
  g.campaign.setPose({x:-5.3,y:0,z:-93.6});g.camera.lookAt(-5.3,1.45,-95.65);g.camera.updateMatrixWorld();check(f.interact(g.camera),'battery connection unreachable');f.update(0,true,g.camera);
  check(cargo.parent===f.scene&&Math.abs(cargo.position.y-.36)<.001,'battery not installed on plinth');
  for(const x of [-2,0,2])check(move(x,0,-95,0,0,-1).z< -95.9,'powered doorway remains blocked');
  s.cut['final-0']=3;f.update(0,true,g.camera);check(f.cuttables.find(t=>t.id==='final-0').mesh.children.every(c=>c.visible),'support removed during partial sawing');s.cut['final-0']=0;f.update(0,true,g.camera);
  for(const t of f.cuttables.filter(t=>t.id.startsWith('final-')))check(t.mesh.visible&&t.collider.enabled,`later debris missing ${t.id}`);
  for(let stage=0;stage<3;stage++){
   const z=-95.5-stage*1.6;check(move(0,0,z,0,0,-2).z> -97-stage*1.6+.3,`uncut barrier ${stage} bypassed`);
   for(const side of [-1,1]){const p=move(side*2.5,0,z,side*2,0,-3);check(p.z> -97-stage*1.6+.3,`vestibule edge bypass ${stage}`);}
   s.cut[`final-${stage}`]=6;s.finalCuts=stage+1;f.update(0,true,g.camera);for(const later of f.cuttables.filter(t=>t.id.startsWith('final-')&&Number(t.id.slice(-1))>stage))check(later.mesh.visible&&later.collider.enabled,'next debris appeared late');
  }
  check(move(0,0,-95,0,0,-7).z< -101.9,'cleared lift path blocked');
  return {samples,pathSteps:path.length,reachableFloorCells:open.size,stockCounts:f.layout.root.userData.stockCounts};
 });
 assert.ok(result.samples>2000);assert.ok(result.pathSteps>80);assert.ok(result.stockCounts.bottle>50);assert.deepEqual(errors,[]);
 fs.mkdirSync('reports/store-polish',{recursive:true});fs.writeFileSync('reports/store-polish/physics.json',JSON.stringify(result,null,2));
});

test('Polished catalogue, materials and zone visual checkpoints; battery dimensions and support bounds',async({page})=>{
 test.setTimeout(300000);await page.setViewportSize({width:1280,height:800});const errors=await boot(page);
 const metrics=await page.evaluate(async()=>{
  const {Box3}=await import('/node_modules/.vite/deps/three.js');const g=window.__game,f=g.campaign.store,s=f.s;s.flags.push('generator','plan','saw','tutorial-cut','repaired','courier-battery');s.lightTime=12;for(const t of f.creatures.targets)s.creatures[t.id]='dead';g.campaign.battery.acquireFlashlight();g.flashlight.setEnabled(true);
  f.update(0,true,g.camera);const bounds=new Box3().setFromObject(f.batteryCargo),size=bounds.getSize(g.camera.position.clone());
  const aa=new Box3().setFromObject(f.layout.models.model('batteries')).getSize(g.camera.position.clone());
  const tableGap=bounds.min.y-.76;s.cartLoaded=true;f.update(0,true,g.camera);const cartGap=new Box3().setFromObject(f.batteryCargo).min.y-.695;
  s.gateBattery=true;f.update(0,true,g.camera);const installedGap=new Box3().setFromObject(f.batteryCargo).min.y-.36;s.gateBattery=false;s.cartLoaded=false;f.update(0,true,g.camera);
  return {battery:size.toArray(),aa:aa.toArray(),tableGap,cartGap,installedGap,stock:f.layout.root.userData.stockCounts};
 });
 assert.ok(metrics.battery[0]>.8&&metrics.battery[0]<1);assert.ok(metrics.battery[1]>.5&&metrics.battery[1]<.65);assert.ok(metrics.aa[0]<.2&&metrics.aa[1]<.25);
 for(const key of ['tableGap','cartGap','installedGap'])assert.ok(Math.abs(metrics[key])<.002,`${key} ${metrics[key]}`);
 for(const [name,x,y,z,tx,ty,tz]of [
  ['aisle',-20,0,-3,-23,1.2,-10],['checkout',34.5,0,1,37,1.4,-1],['battery',10,0,-41.5,10,1.03,-43],
  ['tech',-31,0,-20,-36,1.6,-22],['dock',-3,0,-89,0,2,-100],['warehouse',-37,0,-43,-42,1.6,-52],
  ['cold-polished',27,0,-63,24,1.5,-70],['debris',0,0,-93.5,0,1.2,-97],['cold-boards-detail',26.5,0,-53,26.5,1.3,-56]
 ]){
  await page.evaluate(v=>{const g=window.__game,f=g.campaign.store;f.s.gateBattery=v[6]==='debris';g.campaign.setPose({x:v[0],y:v[1],z:v[2]});g.camera.lookAt(v[3],v[4],v[5]);g.controller.yaw=g.camera.rotation.y;g.controller.pitch=g.camera.rotation.x;g.camera.updateMatrixWorld();f.update(0,true,g.camera);f.noticeTime=0;g.flashlight.setEnabled(true);g.flashlight.update(g.camera);g.renderer.render(f.scene,g.camera);g.publishStatus();},[x,y,z,tx,ty,tz,name]);
  await page.screenshot({path:`reports/store-polish/${name}.png`});
 }
 assert.deepEqual(errors,[]);fs.writeFileSync('reports/store-polish/models.json',JSON.stringify(metrics,null,2));
});

test('Courier walks away with shared rabbit hop, pauses, survives reload and only vanishes in far corner',async({page})=>{
 test.setTimeout(240000);const errors=await boot(page);
 const progress=await page.evaluate(()=>{
  const g=window.__game,f=g.campaign.store,s=f.s;s.flags.push('repaired','courier-battery');f.update(0,true,g.camera);
  const check=(v,m)=>{if(!v)throw Error(m);};check(f.courier.visible,'Courier vanished at reward');check(f.courier.position.x===8&&f.courier.position.z===-43,'farewell start moved');
  let hopping=false;for(let i=0;i<60;i++){f.update(.1,true,g.camera);hopping ||=f.courier.children[0].position.y>.98;}
  check(hopping,'shared rabbit hop missing');check(f.courier.visible&&f.courier.position.z< -50,'Courier did not walk away');
  const p=s.courierExit,y=f.courier.children[0].position.y;f.update(1,false,g.camera);check(s.courierExit===p&&f.courier.children[0].position.y===y,'farewell advanced during pause');
  f.dialogue.start('Проверка',['Пауза движения в разговоре'],5,()=>{});f.update(.5,true,g.camera);check(s.courierExit===p,'farewell advanced during dialogue');f.dialogue.cancel();g.campaign.save();return p;
 });
 await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 const result=await page.evaluate(expected=>{
  const g=window.__game,f=g.campaign.store;cancelAnimationFrame(g.frame);if(Math.abs(f.s.courierExit-expected)>1e-8)throw Error('farewell progress lost');
  if(!f.courier.visible||f.courier.position.z>=-50)throw Error('Courier returned to reward stand');
  let faded=false;for(let i=0;i<500&&f.s.courierExit<1;i++){f.update(.1,true,g.camera);const a=f.courier.children[0].material.opacity;faded ||=a>0&&a<1;}
  return {progress:f.s.courierExit,visible:f.courier.visible,x:f.courier.position.x,z:f.courier.position.z,faded,canTalk:f.triggers.find(t=>t.label==='Поговорить · Курьер').enabled()};
 },progress);
 assert.deepEqual(result,{progress:1,visible:false,x:50,z:-94,faded:true,canTalk:false});assert.deepEqual(errors,[]);
});
