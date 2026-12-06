import type {Vec3} from '../collision';
import {CollisionWorld} from '../collision';
import type {EnemySave} from '../forest/ForestState';

/** Separate arrival/departure thresholds: small player movements cannot toggle footage. */
export class CompanionLocomotion {
 following=false;private motion=0;private still=0;private walking=false;
 follow(gap:number){if(this.following){if(gap<=3)this.following=false;}else if(gap>=6)this.following=true;return this.following;}
 clip(distance:number,dt:number){
  if(dt<=0)return this.walking?1:0;
  if(distance>.0001&&distance<1.5&&distance/dt>.1){this.still=0;this.motion+=dt;if(this.motion>=.12)this.walking=true;}
  else{this.motion=0;this.still+=dt;if(this.still>=.22)this.walking=false;}
  return this.walking?1:0;
 }
}
export const COMPANION_MELEE={range:2.4,damage:.5,stun:.25,cooldown:9,playerRange:12,contact:.42} as const;
type StrikeVideo=Pick<HTMLVideoElement,'duration'|'currentTime'|'ended'|'paused'|'readyState'>;
/** A short, optional melee assist, never a chase AI. Damage follows the ORIGINAL video's contact time. */
export class CompanionAssist {
 private cooldown=3;
 private attack?:{id:string;time:number;contact:boolean};
 get attacking(){return !!this.attack;}
 update(dt:number,enabled:boolean,position:Vec3,player:Vec3,enemies:EnemySave[],world:CollisionWorld,video:StrikeVideo|undefined,hit:(id:string)=>boolean){
  if(!enabled){this.attack=undefined;return false;}
  if(dt<=0)return this.attacking;
  this.cooldown=Math.max(0,this.cooldown-dt);
  const valid=(e:EnemySave)=>e.hp>0&&Math.abs((e.y??0)-position.y)<.6&&Math.hypot(e.x-position.x,e.z-position.z)<=COMPANION_MELEE.range&&Math.hypot(player.x-position.x,player.z-position.z)<COMPANION_MELEE.playerRange&&Math.hypot(e.x-player.x,e.z-player.z)<COMPANION_MELEE.playerRange&&world.hasLineOfSight({x:position.x,y:position.y+1.3,z:position.z},{x:e.x,y:(e.y??0)+1.3,z:e.z});
  if(this.attack){
   this.attack.time+=dt;
   if(!video||video.ended||this.attack.time>Math.max(2,video.duration+2)){this.attack=undefined;return false;}
   if(!this.attack.contact&&!video.paused&&video.currentTime>=video.duration*COMPANION_MELEE.contact){
    this.attack.contact=true;const target=enemies.find(e=>e.id===this.attack!.id);if(target&&valid(target))hit(target.id);
   }
   return true;
  }
  if(this.cooldown>0||!video||video.readyState<1||!Number.isFinite(video.duration)||video.duration<=0)return false;
  const target=enemies.filter(valid).sort((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z))[0];
  if(!target)return false;
  video.currentTime=0;this.attack={id:target.id,time:0,contact:false};this.cooldown=COMPANION_MELEE.cooldown;return true;
 }
}
