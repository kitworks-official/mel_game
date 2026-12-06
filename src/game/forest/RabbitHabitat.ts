import type {CollisionWorld,Vec3} from '../collision';
/** Exterior garden/paths around the bathhouse, including the existing nearby cache excursion. */
export const RABBIT_HOME={minX:-23,maxX:14,minZ:8,maxZ:23};
export const RABBIT_HOME_POINTS=[{x:4,y:0,z:12},{x:-7,y:0,z:10},{x:-12,y:0,z:16},{x:-6,y:0,z:21},{x:6,y:0,z:19},{x:11,y:0,z:12},{x:-15,y:0,z:19}] as const;
export function inRabbitHome(p:Vec3){return p.x>=RABBIT_HOME.minX&&p.x<=RABBIT_HOME.maxX&&p.z>=RABBIT_HOME.minZ&&p.z<=RABBIT_HOME.maxZ;}
export function supportedRabbitPoint(world:CollisionWorld,p:Vec3):Vec3|null{
 if(Math.abs(p.x)>121||p.z< -136||p.z>78)return null;
 const y=world.surfaceHeight(p.x,p.z,Math.max(.3,p.y+.2));
 const point={x:p.x,y,z:p.z};
 return Number.isFinite(y)&&world.canStand(point,.3,.85)?point:null;
}
export function rabbitHomePoint(world:CollisionWorld):Vec3{
 for(const p of RABBIT_HOME_POINTS){const safe=supportedRabbitPoint(world,p);if(safe)return safe;}
 // Search the habitat as well, so a changed prop never makes a hardcoded point an invisible trap.
 for(let z=9;z<=22;z++)for(let x=-22;x<=13;x++){const safe=supportedRabbitPoint(world,{x,y:0,z});if(safe)return safe;}
 return {...RABBIT_HOME_POINTS[0]};
}
/** Safe companion recall: ground + body clearance + line of sight from player, never inside a wall/void. */
export function rabbitReturnPoint(world:CollisionWorld,player:Vec3,yaw=0):Vec3|null{
 for(const radius of [2.8,3.8,1.8,5])for(const turn of [0,.65,-.65,1.3,-1.3,Math.PI]){
  const angle=yaw+turn,p=supportedRabbitPoint(world,{x:player.x+Math.sin(angle)*radius,y:player.y,z:player.z+Math.cos(angle)*radius});
  if(p&&Math.abs(p.y-player.y)<.4&&world.hasLineOfSight({x:player.x,y:player.y+.5,z:player.z},{x:p.x,y:p.y+.5,z:p.z}))return p;
 }
 return null;
}
