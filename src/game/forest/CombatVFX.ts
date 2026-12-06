import * as THREE from 'three';
/** Bounded shared particle pool and two unshadowed transient lights; never a fullscreen postprocess. */
export class CombatVFX {
 private lastCamera?:THREE.Camera;private impulse=0;
 private positions=new Float32Array(96*3);private colors=new Float32Array(96*3);
 private particles:{p:THREE.Vector3;v:THREE.Vector3;life:number;max:number;color:THREE.Color}[]=[];
 readonly points:THREE.Points;readonly flash=new THREE.PointLight('#ffd9ae',0,6,2);private intensity=0;
 readonly glow:THREE.CanvasTexture;
 constructor(scene:THREE.Scene){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d')!,g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.2,'rgba(255,255,255,.65)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64);this.glow=new THREE.CanvasTexture(canvas);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(this.colors,3));geometry.setDrawRange(0,0);
  this.points=new THREE.Points(geometry,new THREE.PointsMaterial({map:this.glow,size:.11,transparent:true,vertexColors:true,blending:THREE.AdditiveBlending,depthWrite:false}));this.points.frustumCulled=false;scene.add(this.points,this.flash);
 }
 halo(color:string,size:number){const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glow,color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.8}));sprite.scale.setScalar(size);return sprite;}
 burst(position:THREE.Vector3,kind:'laser'|'dust'|'hit'){
  if(this.lastCamera&&this.lastCamera.position.distanceTo(position)<4)this.impulse=.12;
  const color=new THREE.Color(kind==='dust'?'#99876a':kind==='hit'?'#b6d2c6':'#ffcdb2');
  for(let i=0;i<(kind==='laser'?18:10)&&this.particles.length<96;i++){const angle=i*2.4;this.particles.push({p:position.clone(),v:new THREE.Vector3(Math.sin(angle)*(1+i*.07),.4+(i%4)*.5,Math.cos(angle)*(1+i*.05)),life:.35+i%3*.1,max:.55,color});}
  this.flash.position.copy(position);this.intensity=kind==='laser'?15:3;this.flash.color.copy(color);
 }
 update(dt:number,camera?:THREE.Camera){
  this.lastCamera=camera;this.impulse=Math.max(0,this.impulse-dt);if(camera&&this.impulse>0&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)camera.rotation.z+=Math.sin(this.impulse*65)*.006;
  this.intensity=Math.max(0,this.intensity-dt*70);this.flash.intensity=this.intensity;
  this.particles=this.particles.filter(p=>p.life>0);for(let i=0;i<this.particles.length;i++){const p=this.particles[i];p.life-=dt;p.v.y-=dt*3;p.p.addScaledVector(p.v,dt);this.positions.set(p.p.toArray(),i*3);const color=p.color.clone().multiplyScalar(Math.max(0,p.life/p.max));this.colors.set(color.toArray(),i*3);}
  this.points.geometry.setDrawRange(0,this.particles.length);this.points.geometry.attributes.position.needsUpdate=true;this.points.geometry.attributes.color.needsUpdate=true;
 }
 dispose(){this.points.geometry.dispose();(this.points.material as THREE.Material).dispose();this.glow.dispose();this.points.removeFromParent();this.flash.removeFromParent();}
}
