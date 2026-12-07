import {test,expect} from '@playwright/test';

test('fullscreen toggles in main and pause menus without starting gameplay',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/',{waitUntil:'networkidle'});
 const enter=page.getByRole('button',{name:'На весь экран',exact:true});
 await expect(enter).toBeVisible();
 await enter.click();
 await page.waitForFunction(()=>document.fullscreenElement===document.documentElement);
 await expect(page.getByRole('button',{name:'Выйти из полного экрана',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('region',{name:'Главное меню',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>!!document.pointerLockElement)).toBe(false);
 await page.getByRole('button',{name:'Выйти из полного экрана',exact:true}).click();
 await page.waitForFunction(()=>!document.fullscreenElement);
 await page.getByRole('button',{name:'Start campaign',exact:true}).click();
 await page.waitForFunction(()=>!!document.pointerLockElement);
 await page.keyboard.press('Escape');
 await expect(page.getByRole('region',{name:'Пауза',exact:true})).toBeVisible();
 await enter.click();
 await page.waitForFunction(()=>!!document.fullscreenElement);
 await expect(page.getByRole('region',{name:'Пауза',exact:true})).toBeVisible();
 // Browser/OS exit (not the button) must update its label too.
 await page.evaluate(()=>document.exitFullscreen());
 await expect(enter).toHaveAttribute('aria-pressed','false');
 expect(errors).toEqual([]);
});

test('fullscreen failures and unsupported browsers leave the menu usable',async({page})=>{
 await page.addInitScript(()=>{HTMLElement.prototype.requestFullscreen=()=>Promise.reject(new Error('Permission denied'));});
 await page.goto('/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'На весь экран',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Браузер запретил полный экран');
 await expect(page.getByRole('button',{name:'На весь экран',exact:true})).toBeEnabled();
 await expect(page.getByRole('region',{name:'Главное меню',exact:true})).toBeVisible();
 await page.addInitScript(()=>{
   Object.defineProperty(document,'fullscreenEnabled',{value:false});
   Object.defineProperty(document,'webkitFullscreenEnabled',{value:false});
 });
 await page.reload({waitUntil:'networkidle'});
 await expect(page.getByRole('button',{name:'На весь экран',exact:true})).toBeDisabled();
 await expect(page.getByRole('status')).toContainText('Полный экран недоступен');
});

test.describe('touchscreen fullscreen',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:844,height:390}});
 test('tap works in both menus and preserves touch play mode',async({page})=>{
  await page.goto('/',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'На весь экран',exact:true}).tap();
  await page.waitForFunction(()=>!!document.fullscreenElement);
  await page.getByRole('button',{name:'Выйти из полного экрана',exact:true}).tap();
  await page.getByRole('button',{name:'Start campaign',exact:true}).tap();
  await page.getByRole('button',{name:'Пауза',exact:true}).tap();
  await page.getByRole('button',{name:'На весь экран',exact:true}).tap();
  await page.waitForFunction(()=>!!document.fullscreenElement);
  await expect(page.getByRole('region',{name:'Пауза',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Resume',exact:true}).tap();
  await expect(page.getByLabel('Сенсорное управление',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>!!document.pointerLockElement)).toBe(false);
 });
});
