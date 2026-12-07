// Run with the dev server on port 5173. Uses original live scene models and original PNG art.
import { chromium } from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
try {
const page=await browser.newPage();
await page.route('**/src/game/Game.ts*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('constructor(container) {','constructor(container) { window.__game=this;')});});
await page.goto('http://localhost:5173/',{waitUntil:'networkidle'});
await page.waitForFunction(()=>window.__game?.campaign?.restored);
const icons=await page.evaluate(async()=>{
 const g=window.__game;cancelAnimationFrame(g.frame);
 const THREE=await import('/node_modules/three/build/three.module.js');
 const {ASSETS,FOREST_ASSETS}=await import('/src/game/assets.ts');
 g.campaign.state.phase='lab';g.campaign.applyPhase();await g.campaign.lab.ready;
 const lab=g.campaign.lab, result={};
 const normalize=(source,largest=false)=>{
  const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0);const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let l=canvas.width,t=canvas.height,r=0,b=0;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>16){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  if(largest){
   // The ordinary mushroom source contains disconnected editor lines at the image edges.
   // Find the main alpha-connected silhouette; do not bake those stray marks into its icon.
   const w=canvas.width,h=canvas.height,seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let best=0;
   for(let start=0;start<w*h;start++){
    if(seen[start]||data[start*4+3]<=16)continue;
    let head=0,tail=1;queue[0]=start;seen[start]=1;let x0=w,y0=h,x1=0,y1=0;
    while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
     for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1])if(j>=0&&!seen[j]&&data[j*4+3]>16){seen[j]=1;queue[tail++]=j;}
    }
    if(tail>best){best=tail;l=x0;r=x1;t=y0;b=y1;}
   }
  }
  const out=document.createElement('canvas');out.width=out.height=256;const c=out.getContext('2d');c.imageSmoothingQuality='high';
  const w=r-l+1,h=b-t+1,scale=216/Math.max(w,h);
  c.shadowColor='#d7e6bd55';c.shadowBlur=2;c.drawImage(canvas,l,t,w,h,(256-w*scale)/2,(256-h*scale)/2,w*scale,h*scale);
  return out.toDataURL('image/png').split(',')[1];
 };
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.setSize(512,512);renderer.setClearColor(0x000000,0);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.4;
 for(const [id,original,rotation] of [
  ['crowbar',g.campaign.forest.combat.weapon,[0,0,-.6]],['saw',g.campaign.store.saw,[0,-.95,-.35]],['plasma',lab.gun,[0,-.18,.23]],
  ['flashlight',g.campaign.apartment.equipment.get('flashlight'),[0,-.15,.5]],['battery',g.campaign.apartment.equipment.get('battery'),[0,0,-.4]],
 ]) {
  const scene=new THREE.Scene(),model=original.clone(true);model.position.set(0,0,0);model.rotation.set(...rotation);model.scale.setScalar(1);model.visible=true;scene.add(model);
  const box=new THREE.Box3().setFromObject(model),center=box.getCenter(new THREE.Vector3());model.position.sub(center);model.updateMatrixWorld(true);
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,.01,100);cam.position.set(2,1.6,6);cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
  const worldBox=new THREE.Box3().setFromObject(model);let extent=0;
  for(const x of [worldBox.min.x,worldBox.max.x])for(const y of [worldBox.min.y,worldBox.max.y])for(const z of [worldBox.min.z,worldBox.max.z]) {const p=new THREE.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse);extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));}
  extent*=1.1;cam.left=cam.bottom=-extent;cam.right=cam.top=extent;cam.updateProjectionMatrix();
  scene.add(new THREE.HemisphereLight(0xe7f1e0,0x465244,3));const light=new THREE.DirectionalLight(0xffebce,4);light.position.set(1,3,5);scene.add(light);
  const rim=new THREE.DirectionalLight(0xb1dbc7,3);rim.position.set(-3,1,-2);scene.add(rim);
  renderer.toneMappingExposure=id==='saw'?3:1.6;renderer.render(scene,cam);result[id]=normalize(renderer.domElement);
 }
 renderer.dispose();
 for(const [id,url] of Object.entries({...ASSETS.items,ordinary:FOREST_ASSETS.ordinary,golden:FOREST_ASSETS.golden,universal:FOREST_ASSETS.universal,chequshka:FOREST_ASSETS.chequshka})) {
  const img=new Image();img.src=url;await img.decode();result[id]=normalize(img,id==='ordinary');
 }
 // Infusion has no world mesh: retain the game's bottle silhouette, with a distinct herbal-green liquid treatment.
 const bottle=new Image();bottle.src=FOREST_ASSETS.chequshka;await bottle.decode();const canvas=document.createElement('canvas');canvas.width=bottle.width;canvas.height=bottle.height;const c=canvas.getContext('2d');c.filter='sepia(.45) hue-rotate(65deg) saturate(1.2)';c.drawImage(bottle,0,0);result.infusion=normalize(canvas);
 return result;
});
mkdirSync('assets/hotbar',{recursive:true});for(const [id,data] of Object.entries(icons)){writeFileSync(`assets/hotbar/${id}.png`,Buffer.from(data,'base64'));console.log(`Rendered ${id}`);}
} finally {await browser.close();}
