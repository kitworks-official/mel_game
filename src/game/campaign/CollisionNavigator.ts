import * as THREE from 'three';
import {CollisionWorld,type Vec3} from '../collision';
/** Bounded local A* against the SAME colliders as the player. No teleport, wall phasing or new physics engine. */
export class CollisionNavigator{
 private route:Vec3[]=[];private goal?:Vec3;private retry=0;private stuck=0;
 constructor(readonly world:CollisionWorld,readonly radius=.28,readonly height=1.8){}
 private clear(a:Vec3,b:Vec3){
  const floor=Math.max(a.y,b.y),dx=b.x-a.x,dz=b.z-a.z;
  for(const c of this.world.colliders){if(c.enabled===false||c.max.y<=floor+.19||c.min.y>=floor+this.height)continue;let near=0,far=1;
   for(const [origin,delta,min,max]of [[a.x,dx,c.min.x-this.radius,c.max.x+this.radius],[a.z,dz,c.min.z-this.radius,c.max.z+this.radius]]){if(Math.abs(delta)<1e-9){if(origin<min||origin>max){near=2;break;}}else{const u=(min-origin)/delta,v=(max-origin)/delta;near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));}}
   if(near<=far&&far>0&&near<1)return false;
  }
  const length=Math.hypot(dx,dz);for(let i=0;i<=Math.ceil(length/.4);i++){const t=i/Math.max(1,Math.ceil(length/.4)),x=a.x+dx*t,z=a.z+dz*t;if(!Number.isFinite(this.world.surfaceHeight(x,z,floor+.19)))return false;}
  return this.world.canOccupy({...b,y:Math.max(b.y,this.world.surfaceHeight(b.x,b.z,a.y+.19))},this.radius,this.height);
 }
 private plan(start:Vec3,target:Vec3){
  const distance=Math.hypot(target.x-start.x,target.z-start.z);if(distance>40)target={x:start.x+(target.x-start.x)*40/distance,y:start.y,z:start.z+(target.z-start.z)*40/distance};
  const step=.8,range=Math.min(58,Math.hypot(target.x-start.x,target.z-start.z)+18),near=this.world.colliders.filter(c=>c.enabled!==false&&c.min.x<start.x+range&&c.max.x>start.x-range&&c.min.z<start.z+range&&c.max.z>start.z-range),local=new CollisionWorld();local.colliders.push(...near);local.groundVoids.push(...this.world.groundVoids);
  const key=(x:number,z:number)=>`${x},${z}`,sx=Math.round(start.x/step),sz=Math.round(start.z/step),tx=Math.round(target.x/step),tz=Math.round(target.z/step),first=key(sx,sz),parents=new Map<string,string>(),cost=new Map([[first,0]]),open=[{x:sx,z:sz,k:first,f:0}],valid=new Map<string,boolean>();let end='';
  const usable=(x:number,z:number)=>{const k=key(x,z);if(!valid.has(k)){const px=x*step,pz=z*step;valid.set(k,Math.hypot(px-start.x,pz-start.z)<range&&Number.isFinite(local.surfaceHeight(px,pz,start.y+.19))&&local.canOccupy({x:px,y:Math.max(start.y,local.surfaceHeight(px,pz,start.y+.19)),z:pz},this.radius+.06,this.height));}return valid.get(k)!;};
  for(let n=0;open.length&&n<6000;n++){open.sort((a,b)=>b.f-a.f);const p=open.pop()!;if(Math.hypot(p.x-tx,p.z-tz)<1.5){end=p.k;break;}for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=p.x+dx,z=p.z+dz,k=key(x,z);if(!usable(x,z)||(dx&&dz&&(!usable(p.x+dx,p.z)||!usable(p.x,p.z+dz))))continue;const g=cost.get(p.k)!+Math.hypot(dx,dz);if(g>=(cost.get(k)??Infinity))continue;cost.set(k,g);parents.set(k,p.k);open.push({x,z,k,f:g+Math.hypot(tx-x,tz-z)});}}
  const route:Vec3[]=[];while(end&&end!==first){const [x,z]=end.split(',').map(Number);route.unshift({x:x*step,y:start.y,z:z*step});end=parents.get(end)??'';}if(route.length&&this.clear(route[route.length-1],target))route.push({...target});this.route=route;
 }
 move(position:THREE.Vector3,target:Vec3,speed:number,dt:number){
  if(dt<=0)return false;this.retry-=dt;const distance=Math.hypot(position.x-target.x,position.z-target.z);if(distance<.16)return true;
  const direct=this.clear(position,target);
  if(direct)this.route=[];
  else if(this.retry<=0&&(!this.goal||Math.hypot(target.x-this.goal.x,target.z-this.goal.z)>1.5||!this.route.length||this.stuck>.6)){this.goal={...target};this.plan(position,target);this.retry=1;this.stuck=0;}
  while(this.route.length&&Math.hypot(position.x-this.route[0].x,position.z-this.route[0].z)<.2)this.route.shift();
  const next=direct?target:this.route[0];if(!next)return false;
  const delta=new THREE.Vector3(next.x-position.x,0,next.z-position.z);const amount=Math.min(delta.length(),speed*dt);delta.normalize().multiplyScalar(amount);const before=position.clone(),body={position:{x:position.x,y:position.y,z:position.z},radius:this.radius,height:this.height,grounded:true};this.world.move(body,delta.x,-9*dt,delta.z);position.set(body.position.x,body.position.y,body.position.z);if(position.distanceToSquared(before)<.000001)this.stuck+=dt;else this.stuck=0;
  return Math.hypot(position.x-target.x,position.z-target.z)<.16;
 }
}
