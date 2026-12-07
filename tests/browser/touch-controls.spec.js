import {test,expect} from '@playwright/test';

async function expose(page){
 await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
 await page.goto('/',{waitUntil:'networkidle'});
 await page.waitForFunction(()=>window.__game?.campaign?.restored);
}

test.describe('phone touch input',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:844,height:390}});
 test('starts without pointer lock, supports multitouch and clears holds on pause',async({page,context})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await expose(page);
  await page.getByRole('button',{name:'Start campaign',exact:true}).tap();
  await expect(page.getByRole('region',{name:'Сенсорное управление',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.pointerLockElement)).toBeNull();
  await page.getByRole('button',{name:'Пауза',exact:true}).tap();
  page.on('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Выбор этажа',exact:true}).tap();
  await page.getByRole('button',{name:'Начать этаж: Научный комплекс',exact:true}).tap();
  await page.waitForFunction(()=>window.__game.campaign?.state.phase==='lab'&&!window.__game.switchingFloor);
  await page.evaluate(()=>{
   const g=window.__game,f=g.campaign.lab;cancelAnimationFrame(g.frame);
   for(let i=0;i<65;i++)f.update(.1,true,g.camera);
   g.campaign.update(.016,true);g.campaign.setPose({x:0,y:0,z:-165});f.s.flags.push('plasma');f.s.cartridges=[40,40,40];g.publishStatus();
  });
  await expect(page.getByRole('button',{name:'Огонь',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Действия ···',exact:true}).tap();
  await page.getByRole('button',{name:'Фогоинатор',exact:true}).tap();
  expect(await page.evaluate(()=>window.__game.campaign.lab.s.tool)).toBe('plasma');
  await page.getByRole('button',{name:'Действия ···',exact:true}).tap();
  const center=async locator=>{const b=await locator.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2};};
  const stick=await center(page.getByLabel('Движение',{exact:true}));
  const look=await center(page.getByLabel('Обзор свайпом',{exact:true}));
  const fire=await center(page.getByRole('button',{name:'Огонь',exact:true}));
  const cdp=await context.newCDPSession(page);
  const points=[{...stick,id:1},{...look,id:2},{...fire,id:3}];
  const yaw=await page.evaluate(()=>window.__game.controller.yaw);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
  points[0].y-=36;points[1].x+=30;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points});
  const result=await page.evaluate(()=>{
    const g=window.__game,f=g.campaign.lab;
    const before=g.controller.distance;for(let i=0;i<12;i++){g.controller.update(.016);f.update(.016,true,g.camera);}
    g.renderer.render(f.scene,g.camera);
    return {move:g.controller.keys.has('KeyW'),moved:g.controller.distance>before,yaw:g.controller.yaw,shots:f.s.cartridges[0]<40,held:g.controller.actionButtons.has(0)};
  });
  expect(result).toMatchObject({move:true,moved:true,shots:true,held:true});expect(result.yaw).not.toBe(yaw);
  await page.screenshot({path:'.arena/touch-landscape.png'});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  expect(await page.evaluate(()=>window.__game.controller.keys.size+window.__game.controller.actionButtons.size)).toBe(0);
  const charge=await center(page.getByRole('button',{name:'Заряд',exact:true}));
  const energy=await page.evaluate(()=>window.__game.campaign.lab.s.cartridges[0]);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...charge,id:4}]});
  await page.evaluate(()=>{const g=window.__game;for(let i=0;i<12;i++)g.campaign.lab.update(.1,true,g.camera);});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  expect(await page.evaluate(()=>window.__game.campaign.lab.s.cartridges[0])).toBe(energy-10);
  await page.getByRole('button',{name:'Действия ···',exact:true}).tap();
  await page.getByRole('button',{name:'Карта',exact:true}).tap();
  await expect(page.getByRole('region',{name:'Большая карта',exact:true})).toBeVisible();
  await expect(page.getByLabel('Сенсорное управление',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Свернуть карту · G',exact:true}).tap();
  await expect(page.getByLabel('Сенсорное управление',{exact:true})).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'.arena/touch-portrait.png'});
  await page.getByRole('button',{name:'Пауза',exact:true}).tap();
  expect(await page.evaluate(()=>window.__game.playing)).toBe(false);
  await page.getByRole('button',{name:/Continue campaign|Resume|Продолжить/}).first().tap();
  await expect(page.getByLabel('Сенсорное управление',{exact:true})).toBeVisible();
  const fireAgain=await center(page.getByRole('button',{name:'Огонь',exact:true}));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...fireAgain,id:5}]});
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  expect(await page.evaluate(()=>window.__game.controller.keys.size+window.__game.controller.actionButtons.size)).toBe(0);
  await expect(page.getByLabel('Сенсорное управление',{exact:true})).toHaveCount(0);
  expect(errors).toEqual([]);
 });
});

test('desktop still uses pointer lock and has no touch overlay',async({page})=>{
 await expose(page);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();
 await page.waitForFunction(()=>!!document.pointerLockElement);
 await expect(page.getByLabel('Сенсорное управление',{exact:true})).toHaveCount(0);
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>!window.__game.playing);
});
