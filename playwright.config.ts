import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'tests/browser',timeout:180000,workers:1,fullyParallel:false,
 reporter:'line',outputDir:'.arena/playwright-results',
 use:{baseURL:'http://localhost:5173',viewport:{width:640,height:420},headless:true,
  launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:undefined},
 webServer:{command:'npm run dev',url:'http://localhost:5173',reuseExistingServer:true,timeout:60000},
});
