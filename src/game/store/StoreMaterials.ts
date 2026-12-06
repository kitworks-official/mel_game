import * as THREE from 'three';
import {randomSeed} from '../textures';
import {configureWorldSurface} from '../SurfaceMaterials';
export type StoreSurface='floor'|'wall'|'steel'|'cardboard'|'plastic'|'meat'|'frost'|'wood'|'rubber';
/** Authored printable stock, grime, seams, fibres and vascular relief; four PBR maps per surface. */
export class StoreMaterials {
 private cache=new Map<string,THREE.MeshStandardMaterial>();
 private maps=new Map<StoreSurface,{map:THREE.CanvasTexture;normalMap:THREE.CanvasTexture;roughnessMap:THREE.CanvasTexture;aoMap:THREE.CanvasTexture}>();
 material(kind:StoreSurface,color='#ffffff',meters=2){
  const key=`${kind}:${color}:${meters}`;if(this.cache.has(key))return this.cache.get(key)!;
  if(!this.maps.has(kind))this.maps.set(kind,this.draw(kind));const maps=this.maps.get(kind)!;
  const m=new THREE.MeshStandardMaterial({name:`store-${kind}`,map:maps.map,normalMap:maps.normalMap,roughnessMap:maps.roughnessMap,aoMap:maps.aoMap,aoMapIntensity:.35,roughness:kind==='meat'?.32:kind==='steel'?.48:kind==='plastic'?.48:kind==='rubber'?.98:.93,metalness:kind==='steel'?.82:0,color,normalScale:new THREE.Vector2(kind==='meat'?.65:.25,kind==='meat'?.65:.25)});
  if(!['cardboard','plastic','meat','rubber'].includes(kind)){
   configureWorldSurface(m,meters);const before=m.onBeforeCompile,key=m.customProgramCacheKey();
   m.onBeforeCompile=(shader,renderer)=>{before.call(m,shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replaceAll('vNormalMapUv','murinoSurfaceUV()')).replace('#include <aomap_fragment>',THREE.ShaderChunk.aomap_fragment.replaceAll('vAoMapUv','murinoSurfaceUV()'));};
   m.customProgramCacheKey=()=>key+'/store-matched-pbr';
  }
  this.cache.set(key,m);return m;
 }
 /** Printed labels are separate from substrate maps, so metal/plastic never inherit product text. */
 label(title:string,detail:string,color='#526a49'){
  const key=`label:${title}:${detail}:${color}`;if(this.cache.has(key))return this.cache.get(key)!;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const c=canvas.getContext('2d')!;
  c.fillStyle='#ddd8b9';c.fillRect(0,0,256,128);c.fillStyle=color;c.fillRect(0,0,256,28);c.fillStyle='#eee9cf';c.font='bold 14px sans-serif';c.fillText('СВЕТОФОР · СКЛАД',10,20);c.fillStyle='#292e28';c.font='bold 23px sans-serif';c.fillText(title,10,59,236);c.font='12px monospace';c.fillText(detail,10,81,236);
  for(let i=0;i<52;i++)c.fillRect(10+i*2,91,i%3?1:2,22);c.font='10px monospace';c.fillText('↑ ↑  СУХОЕ ХРАНЕНИЕ',123,108,123);
  c.strokeStyle='#897f6533';for(let i=0;i<6;i++){c.beginPath();c.moveTo(i*46,0);c.lineTo(i*46+16,128);c.stroke();}
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;const m=new THREE.MeshPhysicalMaterial({map,roughness:1,specularIntensity:.12,ior:1.35});m.name=key;this.cache.set(key,m);return m;
 }
 private draw(kind:StoreSurface){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const c=canvas.getContext('2d')!,r=randomSeed(771+kind.charCodeAt(0));
  const base={floor:'#96988e',wall:'#c5c5b4',steel:'#a9b1af',cardboard:'#bc9f73',plastic:'#e1e0d7',meat:'#94332f',frost:'#bdcfce',wood:'#b79b6f',rubber:'#757c75'}[kind];c.fillStyle=base;c.fillRect(0,0,512,512);
  for(let i=0;i<4500;i++){const x=r()*512,y=r()*512;c.fillStyle=`rgba(${i%2?'9,19,14':'214,207,179'},${.02+r()*.08})`;c.fillRect(x,y,1+r()*4,1+r()*3);}
  for(let i=0;i<(kind==='meat'?60:12);i++){const x=r()*512,y=r()*512,g=c.createRadialGradient(x,y,0,x,y,15+r()*65);g.addColorStop(0,kind==='meat'?'#4b111a99':'#38423812');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-80,y-80,160,160);}
  c.lineWidth=2;
  if(kind==='floor'){
   // Fine aggregate, narrow expansion joints and tyre scuffs; no wallpaper-sized dark spots.
   for(let i=0;i<18000;i++){const x=r()*512,y=r()*512;c.fillStyle=i%3?'#40493d22':'#e7e8d93a';c.fillRect(x,y,1+r(),1+r());}
   c.strokeStyle='#40473d60';c.lineWidth=1.2;c.strokeRect(.6,.6,510.8,510.8);
   for(let i=0;i<8;i++){const x=r()*512,y=r()*512;c.strokeStyle='#39403536';c.lineWidth=.7;c.beginPath();c.moveTo(x,y);for(let j=0;j<7;j++)c.lineTo(x+j*5+(r()-.5)*8,y+j*3+(r()-.5)*12);c.stroke();}
   for(let i=0;i<9;i++){c.strokeStyle='#2b312818';c.lineWidth=3+r()*7;const x=r()*512,y=r()*512;c.beginPath();c.moveTo(x,y);c.lineTo(x+20+r()*80,y+50);c.stroke();}
  }
  if(kind==='wall'){c.fillStyle='#72837a30';c.fillRect(0,405,512,107);for(let y=0;y<512;y+=128){c.strokeStyle='#525d5225';c.lineWidth=1;c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();}for(let i=0;i<16;i++){c.fillStyle='#726d5a16';c.fillRect(r()*512,r()*512,2+r()*4,40+r()*90);}}
  if(kind==='steel'){for(let i=0;i<120;i++){const x=r()*512,y=r()*512;c.strokeStyle=i%3?'#d4d6bf4f':'#71503999';c.beginPath();c.moveTo(x,y);c.lineTo(x+4+r()*60,y+2);c.stroke();}for(const x of [20,492])for(const y of [20,492]){c.fillStyle='#39443b';c.beginPath();c.arc(x,y,6,0,7);c.fill();}}
  if(kind==='cardboard'){for(let i=0;i<512;i+=3){c.strokeStyle='#64543512';c.beginPath();c.moveTo(0,i);c.lineTo(512,i);c.stroke();}for(let i=0;i<50;i++){c.fillStyle='#65543822';c.fillRect(r()*512,r()*512,1,5+r()*15);}}
  if(kind==='plastic'){for(let i=0;i<25;i++){c.strokeStyle='#fffdf420';c.lineWidth=.5;c.beginPath();const x=r()*512,y=r()*512;c.moveTo(x,y);c.lineTo(x+25,y+5);c.stroke();}}
  if(kind==='wood'){for(let i=0;i<100;i++){c.strokeStyle=i%2?'#69503830':'#ede2b52a';c.lineWidth=.5+r()*2;const x=r()*512;c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-9,180,x+15,340,x,512);c.stroke();}for(let i=0;i<7;i++){c.strokeStyle='#5e49383c';c.beginPath();c.ellipse(r()*512,r()*512,4,15,0,0,7);c.stroke();}}
  if(kind==='rubber'){for(let x=0;x<512;x+=24){c.fillStyle='#26342b33';c.fillRect(x,0,5,512);}}
  if(kind==='frost'){for(let i=0;i<160;i++){const x=r()*512,y=r()*512;c.strokeStyle='#dfede49e';c.beginPath();c.moveTo(x,y);c.lineTo(x+8,y+25);c.lineTo(x-3,y+13);c.stroke();}}
  if(kind==='meat'){
   for(let i=0;i<65;i++){const x=r()*512;c.strokeStyle=i%2?'#d08b6d':'#5a152b';c.lineWidth=1+r()*4;c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-90,160,x+95,340,x,512);c.stroke();}
   for(let i=0;i<90;i++){c.fillStyle=i%2?'#e3a99488':'#44172799';c.beginPath();c.ellipse(r()*512,r()*512,4+r()*18,2+r()*8,r()*7,0,7);c.fill();}
  }
  const pixels=c.getImageData(0,0,512,512),normal=document.createElement('canvas'),rough=document.createElement('canvas'),ao=document.createElement('canvas');for(const el of [normal,rough,ao])el.width=el.height=512;
  const n=normal.getContext('2d')!.createImageData(512,512),q=rough.getContext('2d')!.createImageData(512,512),a=ao.getContext('2d')!.createImageData(512,512),l=(x:number,y:number)=>{const k=((y+512)%512*512+(x+512)%512)*4;return (pixels.data[k]+pixels.data[k+1]+pixels.data[k+2])/3;};
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){const i=(y*512+x)*4,v=l(x,y),dx=l(x+1,y)-l(x-1,y),dy=l(x,y+1)-l(x,y-1);n.data.set([128-dx*.65,128-dy*.65,250,255],i);const rv=kind==='meat'?65+v*.4:kind==='steel'?120+v*.3:185+v*.2;q.data.set([rv,rv,rv,255],i);const av=180+v*.27;a.data.set([av,av,av,255],i);}
  normal.getContext('2d')!.putImageData(n,0,0);rough.getContext('2d')!.putImageData(q,0,0);ao.getContext('2d')!.putImageData(a,0,0);
  const tex=(el:HTMLCanvasElement,srgb=false)=>{const t=new THREE.CanvasTexture(el);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;};return {map:tex(canvas,true),normalMap:tex(normal),roughnessMap:tex(rough),aoMap:tex(ao)};
 }
 dispose(){this.cache.forEach(m=>{if(m.name.startsWith('label:'))m.map?.dispose();m.dispose();});for(const maps of this.maps.values())Object.values(maps).forEach(t=>t.dispose());}
}
