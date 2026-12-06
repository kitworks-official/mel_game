import {CollisionWorld} from '../collision';

/** Authored clear aisle to the far receiving corner, on THIS side of the locked dock.
 * Original character sprite remains unchanged; this owns only its farewell movement. */
export const COURIER_EXIT_ROUTE=[[8,-43],[6,-49],[10,-79],[50,-80],[50,-94]] as const;
export const COURIER_EXIT_SPEED=2.6;
export const COURIER_EXIT_LENGTH=COURIER_EXIT_ROUTE.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-COURIER_EXIT_ROUTE[i][0],p[1]-COURIER_EXIT_ROUTE[i][1]),0);
export function courierExitPose(progress:number){
 let distance=Math.max(0,Math.min(1,progress))*COURIER_EXIT_LENGTH;
 for(let i=1;i<COURIER_EXIT_ROUTE.length;i++){
  const a=COURIER_EXIT_ROUTE[i-1],b=COURIER_EXIT_ROUTE[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(distance<=length||i===COURIER_EXIT_ROUTE.length-1){const t=Math.min(1,distance/length);return {x:a[0]+(b[0]-a[0])*t,y:0,z:a[1]+(b[1]-a[1])*t};}distance-=length;
 }
 return {x:50,y:0,z:-94};
}
export function courierExitOpacity(progress:number){return Math.max(0,Math.min(1,(1-progress)*COURIER_EXIT_LENGTH/2.5));}
/** Advance against actual collision, including movable carts. Never teleport through an obstacle.
 * Small slices preserve the authored bends even when a frame/test supplies a large dt. */
export function advanceCourierDeparture(world:CollisionWorld,progress:number,dt:number){
 if(!Number.isFinite(dt)||dt<=0||progress>=1)return progress;
 let remaining=dt;
 while(remaining>1e-8&&progress<1){
  const step=Math.min(.1,remaining),next=Math.min(1,progress+step*COURIER_EXIT_SPEED/COURIER_EXIT_LENGTH),from=courierExitPose(progress),to=courierExitPose(next);
  const body={position:{...from},radius:.3,height:1.9,grounded:true};world.move(body,to.x-from.x,-.02,to.z-from.z);
  if(Math.hypot(body.position.x-to.x,body.position.z-to.z)>.002||Math.abs(body.position.y)>.02)break;
  progress=next;remaining-=step;
 }
 return progress;
}
