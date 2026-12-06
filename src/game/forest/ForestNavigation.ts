import * as THREE from 'three';
import type {CollisionWorld,Vec3} from '../collision';
import {goalIcon,type QuestGoal} from './ForestQuestLog';
const B={minX:-122,maxX:122,minZ:-137,maxZ:79},W=245,H=217;
class Heap{a:{id:number;f:number}[]=[];push(n:{id:number;f:number}){let i=this.a.push(n)-1;while(i){const p=(i-1)>>1;if(this.a[p].f<=n.f)break;this.a[i]=this.a[p];i=p;}this.a[i]=n;}pop(){const top=this.a[0],last=this.a.pop()!;if(this.a.length){let i=0;while(i*2+1<this.a.length){let c=i*2+1;if(c+1<this.a.length&&this.a[c+1].f<this.a[c].f)c++;if(this.a[c].f>=last.f)break;this.a[i]=this.a[c];i=c;}this.a[i]=last;}return top;}get length(){return this.a.length;}}
/** Rasterize only the existing collision world; voids block unless a physical bridge supports them. */
export function walkingRoute(world:CollisionWorld,from:Vec3,goal:QuestGoal):Vec3[]{
 const blocked=new Uint8Array(W*H),idx=(x:number,z:number)=>(z-B.minZ)*W+x-B.minX;
 const paint=(minX:number,maxX:number,minZ:number,maxZ:number,value:number)=>{for(let z=Math.max(B.minZ,Math.ceil(minZ));z<=Math.min(B.maxZ,Math.floor(maxZ));z++)for(let x=Math.max(B.minX,Math.ceil(minX));x<=Math.min(B.maxX,Math.floor(maxX));x++)blocked[idx(x,z)]=value;};
 for(const r of world.groundVoids)paint(r.minX-.4,r.maxX+.4,r.minZ,r.maxZ,1);
 for(const c of world.colliders)if(c.enabled!==false&&c.max.y>=0&&c.max.y<=.19)paint(c.min.x+.4,c.max.x-.4,c.min.z+.4,c.max.z-.4,0);
 for(const c of world.colliders)if(c.enabled!==false&&c.max.y>.19&&c.min.y<1.8)paint(c.min.x-.6,c.max.x+.6,c.min.z-.6,c.max.z+.6,1);
 const cell=(p:{x:number;z:number})=>({x:Math.min(B.maxX,Math.max(B.minX,Math.round(p.x))),z:Math.min(B.maxZ,Math.max(B.minZ,Math.round(p.z)))}),s=cell(from),g=cell(goal);
 // A player touching a rail can round into its blocked cell. Start on the same accessible side, not through it.
 if(blocked[idx(s.x,s.z)]){const candidates:{x:number;z:number;d:number}[]=[];for(let z=s.z-3;z<=s.z+3;z++)for(let x=s.x-3;x<=s.x+3;x++){if(x<B.minX||x>B.maxX||z<B.minZ||z>B.maxZ||blocked[idx(x,z)])continue;const d=Math.hypot(x-from.x,z-from.z);let clear=true;for(let t=.15;t<d;t+=.15)if(!world.canOccupy({x:from.x+(x-from.x)*t/d,y:from.y,z:from.z+(z-from.z)*t/d},.32,1.78)){clear=false;break;}if(clear)candidates.push({x,z,d});}candidates.sort((a,b)=>a.d-b.d);if(!candidates.length)return [];Object.assign(s,candidates[0]);}
 const start=idx(s.x,s.z),parents=new Int32Array(W*H).fill(-1),cost=new Float32Array(W*H).fill(Infinity),closed=new Uint8Array(W*H),open=new Heap();cost[start]=0;open.push({id:start,f:0});let end=-1;
 for(let n=0;open.length&&n<W*H;n++){const p=open.pop(),id=p.id;if(closed[id])continue;closed[id]=1;const x=id%W+B.minX,z=Math.floor(id/W)+B.minZ;
  if(Math.hypot(x-g.x,z-g.z)<1.6&&!blocked[id]&&world.hasLineOfSight({x,y:1.1,z},{x:goal.x,y:1.1,z:goal.z})){end=id;break;}
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const nx=x+dx,nz=z+dz;if(nx<B.minX||nx>B.maxX||nz<B.minZ||nz>B.maxZ)continue;const next=idx(nx,nz);if(blocked[next]||closed[next]||(dx&&dz&&(blocked[idx(x+dx,z)]||blocked[idx(x,z+dz)])))continue;const v=cost[id]+Math.hypot(dx,dz);if(v>=cost[next])continue;cost[next]=v;parents[next]=id;open.push({id:next,f:v+Math.hypot(nx-g.x,nz-g.z)});}
 }
 if(end<0)return [];const path:Vec3[]=[];while(end!==start&&end>=0){const x=end%W+B.minX,z=Math.floor(end/W)+B.minZ;path.unshift({x,y:Math.max(0,world.surfaceHeight(x,z,.2)),z});end=parents[end];}if(Math.hypot(s.x-from.x,s.z-from.z)>.1)path.unshift({x:s.x,y:Math.max(0,world.surfaceHeight(s.x,s.z,.2)),z:s.z});return path;
}
export interface ObjectiveMarker {name:string;icon:string;distance:number;x:number;y:number;direction:number;occluded:boolean;edge:boolean}
/** A projected destination badge only. Never calculates a route or creates floor geometry. */
export class ForestNavigation {
 private goal:QuestGoal|null=null;
 private player=new THREE.Vector3();
 constructor(_scene:THREE.Scene,readonly world:CollisionWorld){}
 update(_dt:number,player:THREE.Vector3,goal:QuestGoal|null,_key:string,enabled:boolean){this.goal=enabled?goal:null;this.player.copy(player);}
 project(camera:THREE.Camera):ObjectiveMarker|null {
  if(!this.goal)return null;
  const g=this.goal,target=new THREE.Vector3(g.x,2.4,g.z),delta=target.clone().sub(camera.position),forward=new THREE.Vector3();camera.getWorldDirection(forward);
  const front=delta.dot(forward)>0,ndc=target.clone().project(camera);
  const occluded=!this.world.hasLineOfSight(camera.position,{x:g.x,y:1.3,z:g.z});
  const local=delta.clone().applyQuaternion(camera.quaternion.clone().invert());
  const direction=Math.atan2(local.x,-local.z)*180/Math.PI;
  const edge=!front||Math.abs(ndc.x)>.75||Math.abs(ndc.y)>.55||occluded;
  // Occluded / off-screen goals use a compact bearing badge near the upper edge, not a through-wall arrow.
  return {name:g.name,icon:goalIcon(g),distance:Math.ceil(Math.hypot(this.player.x-g.x,this.player.z-g.z)),
   x:edge?THREE.MathUtils.clamp(50+direction/180*32,18,82):50+ndc.x*50,
   y:edge?24:50-ndc.y*50,direction,occluded,edge};
 }
 dispose(){this.goal=null;}
}
