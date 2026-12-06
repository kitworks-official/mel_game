import * as THREE from 'three';
import { ForestPalette } from './ForestMaterials';
import { boxPart } from './ForestModels';
export const CACHE_POSITION=new THREE.Vector3(-21,0,19);
export const CACHE_DIG_SECONDS=4.5;
/** The existing rabbit plane leans and paws while an instanced dirt plume uncovers the mound. */
export class BuriedCache {
 readonly root=new THREE.Group();readonly mound:THREE.Mesh;readonly dirt:THREE.InstancedMesh;
 constructor(scene:THREE.Scene,p:ForestPalette){
  this.root.name='Buried rabbit cache';this.root.position.copy(CACHE_POSITION);scene.add(this.root);
  this.mound=new THREE.Mesh(new THREE.SphereGeometry(1,18,10,0,Math.PI*2,0,Math.PI/2),p.material('ground',1));this.mound.scale.set(1.1,.32,.8);this.root.add(this.mound);
  const cloth=new THREE.Group();cloth.position.set(.2,.03,0);this.root.add(cloth);boxPart(cloth,0,.06,0,.65,.09,.4,p.material('wood',.8));boxPart(cloth,0,.12,0,.67,.035,.42,p.material('moss',.7));
  this.dirt=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.035),p.material('ground',.6),28);this.root.add(this.dirt);
  // Screen the depression from the original path without blocking the approach.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d')!;
  for(let j=0;j<5;j++){const x=22+j*21;ctx.strokeStyle='#44563b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(64,125);ctx.quadraticCurveTo(x,70,x,15);ctx.stroke();for(let i=0;i<7;i++){ctx.fillStyle=i%2?'#526447':'#384d32';ctx.beginPath();ctx.ellipse(x+(i%2?7:-7),20+i*12,9,3,i%2?.4:-.4,0,7);ctx.fill();}}
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const leaves=new THREE.MeshStandardMaterial({map,alphaTest:.15,roughness:1,side:THREE.DoubleSide,color:'#a6b194'});
  for(let i=0;i<7;i++){const angle=i*2.7,leaf=new THREE.Mesh(new THREE.PlaneGeometry(1,.7+i%3*.15),leaves);leaf.position.set(Math.cos(angle)*(1.5+i%2*.3),.32,Math.sin(angle)*1.6);leaf.rotation.y=angle;this.root.add(leaf);}

 }
 update(progress:number,clock:number,rabbit:THREE.Group,digging:boolean){
  const t=THREE.MathUtils.clamp(progress/CACHE_DIG_SECONDS,0,1);this.mound.scale.set(1.1,.32*(1-t)+.018,.8);this.mound.position.z=t*.55;
  this.dirt.visible=digging;const o=new THREE.Object3D();
  if(digging){rabbit.rotation.z=Math.sin(clock*22)*.055;rabbit.rotation.x=.12+Math.sin(clock*18)*.05;rabbit.position.y=Math.abs(Math.sin(clock*18))*.035;for(let i=0;i<28;i++){const u=(clock*1.3+i*.037)%1;o.position.set(-.4+Math.sin(i*7)*u*.8,.04+Math.sin(u*Math.PI)*.45,.2+u*.8);o.scale.set(1-u*.6,i%3===0?.15:1-u*.6,i%3===0?1.7:1-u*.6);o.updateMatrix();this.dirt.setMatrixAt(i,o.matrix);}this.dirt.instanceMatrix.needsUpdate=true;}
  else {rabbit.rotation.x=0;rabbit.rotation.z=0;}
 }
}
