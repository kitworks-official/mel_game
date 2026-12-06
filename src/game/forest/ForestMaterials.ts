import * as THREE from 'three';
import { randomSeed } from '../textures';
import { configureWorldSurface } from '../SurfaceMaterials';
export type ForestSurface='ground'|'path'|'bark'|'stone'|'wood'|'metal'|'rust'|'concrete'|'rock'|'moss';
/** Authored surface grammars: seams/grain/knots, grout, corrosion and organic litter, not noise-only paint. */
export function surfaceMaps(kind:ForestSurface){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const c=canvas.getContext('2d')!,r=randomSeed(810+kind.split('').reduce((a,b)=>a+b.charCodeAt(0),0));
 const colors:Record<ForestSurface,string>={ground:'#3a3b2c',path:'#514737',bark:'#493b2d',stone:'#87948a',wood:'#77705c',metal:'#5d7169',rust:'#735441',concrete:'#85877c',rock:'#626c63',moss:'#384d32'};
 c.fillStyle=colors[kind];c.fillRect(0,0,512,512);
 // Fine pores only under the larger material structures.
 for(let i=0;i<6500;i++){c.fillStyle=`rgba(${i%2?'18,26,17':'181,180,145'},${.025+r()*.09})`;c.fillRect(r()*512,r()*512,1+r()*2,1+r()*2);}
 const stroke=(color:string,width:number,points:number[])=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.stroke();};
 if(kind==='wood'||kind==='bark'){
  for(let i=0;i<220;i++){const x=r()*512;stroke(`rgba(20,19,12,${.08+r()*.22})`,.5+r()*2,[x,0,x+Math.sin(i)*4,125,x-3,260,x+2,390,x,512]);}
  if(kind==='wood')for(let x=0;x<512;x+=128){stroke('#383c30',3,[x,0,x,512]);stroke('#aca18a',1,[x+3,0,x+3,512]);for(const y of [40,470]){c.fillStyle='#343b33';c.beginPath();c.arc(x+12,y,2,0,7);c.fill();}}
  else for(let x=0;x<512;x+=28)for(let y=0;y<512;y+=70){const yy=y+r()*20;stroke('#24291f',3,[x,yy,x-5,yy+25,x+3,yy+60]);stroke('#7a7050',1,[x+4,yy,x+1,yy+30,x+7,yy+55]);}
  for(let i=0;i<12;i++){const x=r()*512,y=r()*512;for(let n=1;n<6;n++){c.strokeStyle='rgba(37,34,22,.25)';c.beginPath();c.ellipse(x,y,n*2,n*6,.06,0,7);c.stroke();}}
 }
 if(kind==='stone'){
  for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=128){const v=115+Math.floor(r()*25);c.fillStyle=`rgb(${v},${v+13},${v+6})`;c.fillRect(x+3,y+3,122,122);c.strokeStyle='#aab6a3';c.lineWidth=1;c.strokeRect(x+5,y+5,118,118);for(let i=0;i<12;i++){c.fillStyle='rgba(33,55,43,.06)';c.beginPath();c.ellipse(x+r()*120,y+r()*120,2+r()*8,1+r()*2,r()*6,0,7);c.fill();}}
  c.strokeStyle='#303f35';c.lineWidth=5;for(let i=0;i<=512;i+=128){stroke('#344137',5,[i,0,i,512]);stroke('#344137',5,[0,i,512,i]);}
 }
 if(['metal','rust'].includes(kind)){
  for(let i=0;i<150;i++){const x=r()*512,y=r()*512;stroke('rgba(196,201,181,.24)',.5,[x,y,x+8+r()*45,y+r()*3]);}
  for(let i=0;i<(kind==='rust'?110:45);i++){const x=r()*512,y=r()*512;c.fillStyle=i%2?'#684735':'#8c603d';c.beginPath();c.ellipse(x,y,1+r()*12,1+r()*7,r()*6,0,7);c.fill();stroke('rgba(44,38,26,.2)',1,[x,y,x+2,y+20+r()*50]);}
  stroke('#a1aaa0',2,[2,0,2,512]);stroke('#334a41',2,[510,0,510,512]);
 }
 if(['ground','path','moss'].includes(kind)){
  for(let i=0;i<70;i++){const x=r()*512,y=r()*512,gradient=c.createRadialGradient(x,y,0,x,y,20+r()*65);gradient.addColorStop(0,kind==='path'?'rgba(32,29,20,.25)':'rgba(61,87,42,.38)');gradient.addColorStop(1,'transparent');c.fillStyle=gradient;c.fillRect(x-90,y-90,180,180);}
  for(let i=0;i<(kind==='path'?120:630);i++){const x=r()*512,y=r()*512;c.save();c.translate(x,y);c.rotate(r()*7);c.fillStyle=['#786448','#514c30','#8a7950','#303b28'][i%4];c.beginPath();c.moveTo(0,-5);c.quadraticCurveTo(5,-2,1,7);c.quadraticCurveTo(-5,2,0,-5);c.fill();stroke('#393c27',.6,[0,-4,0,5]);c.restore();}
  for(let i=0;i<45;i++){const x=r()*512,y=r()*512;stroke('#242d23',1+r(),[x,y,x+12,y+7,x+20,y+5]);}
  if(kind==='path')for(const x of [145,330])stroke('rgba(28,27,20,.2)',10,[x,0,x+8,160,x-10,320,x,512]);
 }
 if(['concrete','rock'].includes(kind)){
  for(let i=0;i<35;i++){const x=r()*512,y=r()*512;stroke('rgba(25,40,29,.35)',.5+r(),[x,y,x+8,y+14,x+4,y+25,x+17,y+47]);}
  for(let i=0;i<70;i++){const x=r()*512,y=r()*512;c.fillStyle='rgba(54,79,45,.13)';c.beginPath();c.ellipse(x,y,4+r()*35,2+r()*12,r()*7,0,7);c.fill();}
 }
 const albedo=new THREE.CanvasTexture(canvas);albedo.colorSpace=THREE.SRGBColorSpace;
 const roughCanvas=document.createElement('canvas');roughCanvas.width=roughCanvas.height=512;const rc=roughCanvas.getContext('2d')!;rc.drawImage(canvas,0,0);const pixels=rc.getImageData(0,0,512,512);
 for(let i=0;i<pixels.data.length;i+=4){const lum=(pixels.data[i]+pixels.data[i+1]+pixels.data[i+2])/3;const v=kind==='metal'?100+lum*.6:kind==='stone'?145+lum*.4:kind==='path'?120+lum*.65:190+lum*.23;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;}rc.putImageData(pixels,0,0);const roughness=new THREE.CanvasTexture(roughCanvas);
 for(const t of [albedo,roughness]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;}
 return {albedo,roughness};
}
export class ForestPalette {
 private maps=new Map<ForestSurface,ReturnType<typeof surfaceMaps>>();
 private materials=new Map<string,THREE.MeshStandardMaterial>();
 material(kind:ForestSurface,meters=2,color='#ffffff'){
  const key=`${kind}/${meters}/${color}`;let material=this.materials.get(key);if(material)return material;
  let maps=this.maps.get(kind);if(!maps){maps=surfaceMaps(kind);this.maps.set(kind,maps);}
  material=configureWorldSurface(new THREE.MeshStandardMaterial({name:`forest-${kind}`,map:maps.albedo,bumpMap:maps.albedo,bumpScale:kind==='bark'?.13:kind==='stone'?.025:.055,roughnessMap:maps.roughness,roughness:kind==='metal'?.8:1,metalness:kind==='metal'?.65:kind==='rust'?.32:0,color}),meters);
  this.materials.set(key,material);return material;
 }
}
export function forestMaterial(kind:ForestSurface){return new ForestPalette().material(kind,kind==='bark'?1.2:kind==='stone'?2:2.7);}
/** Boughs are short layered branch fans with ragged tips, not tall triangular shards. */
export function boughGeometry(variant=0){
 const p:number[]=[],uv:number[]=[],r=randomSeed(55+variant),segments=11,rings=5;
 for(let ring=0;ring<rings;ring++)for(let i=0;i<segments;i++){
  const y=ring*.18,a=i/segments*Math.PI*2+ring*.32,b=a+Math.PI*2/segments,rad=(1-ring*.17)*(.85+r()*.2),tip=y-.055-r()*.04;
  const points=[[0,y+.18,0],[Math.cos(a)*rad,tip,Math.sin(a)*rad],[Math.cos((a+b)/2)*rad*.83,tip+.045,Math.sin((a+b)/2)*rad*.83],[Math.cos(b)*rad,tip,Math.sin(b)*rad]];
  for(const j of [0,1,2,0,2,3]){p.push(...points[j]);uv.push(points[j][0],points[j][2]);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
