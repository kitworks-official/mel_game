import type {Vec3} from '../collision';
/** The controller is a box, not a point at the camera: feet through 1.78m, radius .32m. */
export const PLAYER_HURTBOX={radius:.32,height:1.78,eye:1.64};
export function segmentBoxFraction(a:Vec3,b:Vec3,min:Vec3,max:Vec3){let near=0,far=1;for(const k of ['x','y','z'] as const){const d=b[k]-a[k];if(Math.abs(d)<1e-9){if(a[k]<min[k]||a[k]>max[k])return null;}else{const u=(min[k]-a[k])/d,v=(max[k]-a[k])/d;near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));if(near>far)return null;}}return near;}
export function sweptPlayerHit(a:Vec3,b:Vec3,eye:Vec3,padding=0,previousEye=eye){const relative=(p:Vec3,c:Vec3)=>({x:p.x-c.x,y:p.y-c.y+PLAYER_HURTBOX.eye,z:p.z-c.z});const r=PLAYER_HURTBOX.radius+padding;return segmentBoxFraction(relative(a,previousEye),relative(b,eye),{x:-r,y:-padding,z:-r},{x:r,y:PLAYER_HURTBOX.height+padding,z:r});}
