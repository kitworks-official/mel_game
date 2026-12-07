import {test,expect} from '@playwright/test';
async function boot(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
 await page.goto('/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__game?.campaign?.restored);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();
 await page.evaluate(async()=>{
  const g=window.__game,c=g.campaign;cancelAnimationFrame(g.frame);c.state.phase='lab';c.applyPhase();await c.lab.ready;c.lab.enter();
  for(let i=0;i<65;i++)c.lab.update(.1,true,g.camera);c.update(.016,true);c.setPose({x:0,y:0,z:-165});
  c.lab.s.flags.push('plasma');c.lab.s.cartridges=[40,40,40];c.lab.equip('crowbar');g.inventory.restore({vkusnost:67,meat:12});g.stats.damage(60);c.battery.acquireFlashlight();c.battery.spares=3;
  g.renderer.setPixelRatio(1);g.resize();g.publishStatus();g.renderer.render(c.scene,g.camera);
 });
 await page.waitForFunction(()=>[...document.querySelectorAll('.hotbar-slot img')].every(img=>img.complete&&img.naturalWidth===256));
 return errors;
}
const slot=(page,id)=>page.locator(`[data-slot="${id}"]`);
async function wheel(page,delta){await page.mouse.wheel(0,delta);await page.waitForTimeout(140);}
async function render(page){await page.evaluate(()=>{const g=window.__game;g.resize();g.renderer.render(g.campaign.scene,g.camera);g.publishStatus();});}

test('PC hotbar: real wheel, actual tool, number shortcuts, counts and non-destructive selection',async({page})=>{
 await page.setViewportSize({width:1280,height:800});const errors=await boot(page);
 await expect(slot(page,'crowbar')).toHaveAttribute('aria-pressed','true');
 await expect(slot(page,'vkusnost').locator('.hotbar-count')).toHaveText('67x');
 await expect(slot(page,'vkusnost').locator('kbd')).toHaveText('1');
 await wheel(page,-120);await expect(slot(page,'saw')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>window.__game.campaign.lab.s.tool)).toBe('saw');
 await wheel(page,-120);await expect(slot(page,'plasma')).toHaveAttribute('aria-pressed','true');
 await wheel(page,-120);await expect(slot(page,'vkusnost')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>window.__game.inventory.counts.vkusnost)).toBe(67);
 await wheel(page,120);await expect(slot(page,'plasma')).toHaveAttribute('aria-pressed','true');
 await page.keyboard.press('Digit1');await expect(slot(page,'vkusnost').locator('.hotbar-count')).toHaveText('66x');
 await page.keyboard.press('Digit0');await expect(slot(page,'plasma')).toHaveAttribute('aria-pressed','true');
 await page.mouse.down();await page.evaluate(()=>{const g=window.__game;g.campaign.lab.update(.02,true,g.camera);g.publishStatus();});await page.mouse.up();
 await expect(slot(page,'plasma').locator('.hotbar-badge')).toHaveText('39/40');
 await expect(page.locator('.store-tools,.supply-list,.forest-inventory')).toHaveCount(0);
 // Native pointer-down on a HUD element must not call the document-wide attack handler.
 const energy=await page.evaluate(()=>window.__game.campaign.lab.s.cartridges[0]);
 await slot(page,'vkusnost').dispatchEvent('mousedown',{button:0,bubbles:true});
 await page.evaluate(()=>{const g=window.__game;g.campaign.lab.update(.25,true,g.camera);});
 expect(await page.evaluate(()=>window.__game.campaign.lab.s.cartridges[0])).toBe(energy);
 await render(page);await page.screenshot({path:'.arena/hotbar-pc.png'});expect(errors).toEqual([]);
});

test.describe('mobile hotbar and layout',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:844,height:390}});
 test('tap selects only, separate use consumes, scrolling and all aspect ratios stay clear',async({page,context})=>{
  const errors=await boot(page);
  await slot(page,'vkusnost').tap();
  expect(await page.evaluate(()=>window.__game.inventory.counts.vkusnost)).toBe(67);
  expect(await page.evaluate(()=>window.__game.campaign.lab.s.cartridges[0])).toBe(40);
  await expect(slot(page,'vkusnost')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.hotbar kbd')).toHaveCount(0);
  await page.getByRole('button',{name:'Использовать выбранный предмет',exact:true}).tap();
  await expect(slot(page,'vkusnost').locator('.hotbar-count')).toHaveText('66x');
  await slot(page,'plasma').tap();
  expect(await page.evaluate(()=>window.__game.campaign.lab.s.tool)).toBe('plasma');
  await expect(page.getByRole('button',{name:'Использовать выбранный предмет',exact:true})).toBeDisabled();
  const cdp=await context.newCDPSession(page);
  const center=async el=>{const b=await el.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2};};
  const stick=await center(page.getByLabel('Движение',{exact:true})),look=await center(page.getByLabel('Обзор свайпом',{exact:true})),fire=await center(page.getByRole('button',{name:'Огонь',exact:true}));
  const points=[{...stick,id:1},{...look,id:2},{...fire,id:3}];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});points[0].y-=32;points[1].x+=25;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points});
  expect(await page.evaluate(()=>window.__game.controller.keys.has('KeyW')&&window.__game.controller.actionButtons.has(0))).toBe(true);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  expect(await page.evaluate(()=>window.__game.controller.keys.size+window.__game.controller.actionButtons.size)).toBe(0);
  for(const [width,height] of [[844,390],[640,360],[390,844],[320,568],[1024,768]]){
   await page.setViewportSize({width,height});await render(page);
   const problems=await page.evaluate(()=>{
    const selectors=['.hotbar','.touch-stick','.touch-actions','.hud-vitals','.forest-minimap:not(.expanded-map)','.campaign-objective'];
    const items=selectors.map(s=>[s,document.querySelector(s)]).filter(([,el])=>el).map(([s,el])=>[s,el.getBoundingClientRect()]);
    const bad=[];for(const [name,b] of items)if(b.x<-.5||b.y<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)bad.push('Outside '+name+': '+JSON.stringify(b.toJSON()));
    for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const [a,x]=items[i],[b,y]=items[j];if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)bad.push('Overlap '+a+' / '+b);}
    for(const el of document.querySelectorAll('.touch-actions button,.touch-top button,.hotbar-use')){const b=el.getBoundingClientRect();if(b.width<44||b.height<44)bad.push('Small target '+el.textContent);if(el.scrollWidth>el.clientWidth+1)bad.push('Cut label '+el.textContent);}
    return bad;
   });
   expect(problems,`${width}x${height}`).toEqual([]);
   await expect.poll(()=>page.evaluate(()=>{const el=document.querySelector('.hotbar-slot[aria-pressed=true]'),view=document.querySelector('.hotbar-viewport');if(!el||!view)return false;const a=el.getBoundingClientRect(),b=view.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1;})).toBe(true);
   await page.screenshot({path:`.arena/hotbar-mobile-${width}x${height}.png`});
  }
  // A drag scroll of the strip must not select, fire or consume.
  await page.setViewportSize({width:390,height:844});
  const before=await page.evaluate(()=>({counts:window.__game.inventory.counts,tool:window.__game.campaign.lab.s.tool,energy:window.__game.campaign.lab.s.cartridges[0],selected:document.querySelector('.hotbar-slot[aria-pressed=true]').dataset.slot}));
  const strip=await page.locator('.hotbar-viewport').boundingBox();const p={id:7,x:strip.x+strip.width-20,y:strip.y+24};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
  for(let i=0;i<5;i++){p.x-=28;await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[p]});}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const after=await page.evaluate(()=>({counts:window.__game.inventory.counts,tool:window.__game.campaign.lab.s.tool,energy:window.__game.campaign.lab.s.cartridges[0],selected:document.querySelector('.hotbar-slot[aria-pressed=true]').dataset.slot}));
  expect(after).toEqual(before);
  expect(errors).toEqual([]);
 });
});

test.describe('all chapter inventories',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('forest stacks and store fuel use real counters; selection scrolls without consuming',async({page})=>{
  const errors=await boot(page);
  await page.evaluate(()=>{
   const g=window.__game,c=g.campaign;Object.assign(c.state.forest,{crowbar:true,equipped:true,intro:true,arrival:7,heated:true,rested:true,firstFog:true,companion:'hammam',chequshki:2,infusions:1});
   Object.assign(c.state.forest.mushrooms,{ordinary:67,golden:9,universal:3});c.state.phase='forest';c.applyPhase();c.update(.016,true);c.setPose({x:0,y:0,z:16});g.publishStatus();g.renderer.render(c.scene,g.camera);
  });
  await expect(slot(page,'ordinary').locator('.hotbar-count')).toHaveText('67x');
  await slot(page,'universal').tap();
  expect(await page.evaluate(()=>window.__game.campaign.state.forest.mushrooms.universal)).toBe(3);
  await page.getByRole('button',{name:'Использовать выбранный предмет',exact:true}).tap();
  await expect(slot(page,'universal').locator('.hotbar-count')).toHaveText('2x');
  await page.screenshot({path:'.arena/hotbar-forest-portrait.png'});
  await page.setViewportSize({width:844,height:390});await render(page);
  await page.screenshot({path:'.arena/hotbar-forest-landscape.png'});
  await page.evaluate(()=>{
    const g=window.__game,c=g.campaign,s=c.state.store; s.flags.push('saw','tank-upgrade');s.fuel=65;s.sawCans=2;c.state.phase='store';c.applyPhase();c.update(.016,true);c.setPose({x:0,y:0,z:-12});g.publishStatus();g.renderer.render(c.scene,g.camera);
  });
  await slot(page,'saw').tap();
  await expect(slot(page,'saw').locator('[role=meter]')).toHaveAttribute('aria-valuenow','50');
  await page.screenshot({path:'.arena/hotbar-store-landscape.png'});
  await expect(page.locator('.store-tools,.supply-list,.forest-inventory')).toHaveCount(0);
  // The store's grab is marked cinematic, but E/attack must remain reachable to escape.
  await page.evaluate(()=>{const g=window.__game;g.campaign.store.creatures.grab={id:'hud-test',time:0,taps:0,position:{...g.controller.body.position}};g.campaign.update(0,true);g.publishStatus();});
  await expect(page.getByRole('button',{name:'Действие',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Действие',exact:true}).tap();
  expect(await page.evaluate(()=>window.__game.campaign.store.creatures.grab.taps)).toBe(1);
  expect(errors).toEqual([]);
 });
});
