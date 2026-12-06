import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 720 } });

test('equipped Fogoinator stays camera-relative while moving, looking and firing', async ({page}) => {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/src/game/Game.ts*',async r=>{
    const response=await r.fetch();
    await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});
  });
  await page.goto('/',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__game?.campaign?.restored);
  await page.getByRole('button',{name:'Start campaign',exact:true}).click();
  await page.evaluate(async()=>{
    const g=window.__game,c=g.campaign;
    cancelAnimationFrame(g.frame);c.state.phase='lab';c.applyPhase();await c.lab.ready;c.lab.enter();
    const f=c.lab;f.s.flags.push('plasma');f.s.cartridges=[40,40,40];f.equip('plasma');
    c.setPose({x:0,y:0,z:-165});
    for(let i=0;i<65;i++)f.update(.1,true,g.camera);
    g.renderer.setPixelRatio(1);g.resize();
    window.checkPose=()=>{
      const V=g.camera.position.constructor;
      const inverse=g.camera.quaternion.clone().invert();
      const local=f.gun.position.clone().sub(g.camera.position).applyQuaternion(inverse);
      const forward=new V(1,0,0).applyQuaternion(f.gun.quaternion);
      const expected=g.camera.getWorldDirection(new V());
      if(forward.dot(expected)<.999999)throw Error('Emitter not aligned to view');
      if(Math.abs(local.x-.30)>1e-5||Math.abs(local.y+.28)>1e-5)throw Error('Camera-relative offset drift: '+local.toArray());
      if(Math.abs(f.gun.scale.x-.36)>1e-8)throw Error('Wrong equipped scale');
      if(!f.gun.visible)throw Error('Equipped model hidden');
      const box=f.gun.getObjectByName('Plasma muzzle').getWorldPosition(new V()).project(g.camera);
      if(box.x<=0||box.x>=1||box.y>=0||box.y<=-1)throw Error('Muzzle must remain visible in lower-right: '+box.toArray());
    };
  });
  for (const [name,x,z,yaw,pitch] of [['idle',0,-165,0,0],['moving',1,-166,.65,.2],['look-left',-1,-165,-.8,-.35]]) {
    await page.evaluate(({x,z,yaw,pitch})=>{
      const g=window.__game,f=g.campaign.lab;g.campaign.setPose({x,y:0,z});
      g.camera.rotation.set(pitch,yaw,0,'YXZ');g.camera.updateMatrixWorld();f.update(.3,true,g.camera);
      window.checkPose();g.publishStatus();g.renderer.render(f.scene,g.camera);
    },{x,z,yaw,pitch});
    await page.screenshot({path:`.arena/fogoinator-${name}.png`});
  }
  await page.evaluate(()=>{
    const g=window.__game,f=g.campaign.lab;
    for(const charged of [false,true]){
      f.plasma.reset();f.s.heat=0;f.s.lock=0;
      f.press(charged?2:0,true);
      if(charged){for(let i=0;i<12;i++)f.update(.1,true,g.camera);f.press(2,false);}
      f.update(.016,true,g.camera);f.press(0,false);window.checkPose();
      if(!f.plasmaEffects.bolts.some(b=>b.group.visible))throw Error('Shot not emitted');
    }
    g.renderer.render(f.scene,g.camera);
  });
  await page.screenshot({path:'.arena/fogoinator-firing.png'});
  expect(errors).toEqual([]);
});
