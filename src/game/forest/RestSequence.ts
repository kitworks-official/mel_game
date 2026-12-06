import * as THREE from 'three';
export const REST_CONFIG={duration:12,settle:2,returnTime:2,health:45,stamina:70,branchBonus:20,cooldown:10};
/** No saved input lock: interruption commits only recovery already received and returns to the original pose. */
export class RestSequence {
 elapsed=0;active=false;private bonus=false;
 readonly origin=new THREE.Vector3();readonly rotation=new THREE.Euler(0,0,0,'YXZ');
 readonly seat=new THREE.Vector3(-4.4,1.16,-1.9);
 start(camera:THREE.Camera,branches=false){if(this.active)return false;this.active=true;this.elapsed=0;this.bonus=branches;this.origin.copy(camera.position);this.rotation.copy(camera.rotation);return true;}
 get progress(){return Math.min(1,Math.max(0,(this.elapsed-REST_CONFIG.settle)/(REST_CONFIG.duration-REST_CONFIG.settle-REST_CONFIG.returnTime)));}
 update(dt:number,camera:THREE.Camera,heal:(n:number)=>void,restore:(n:number)=>void){
  if(!this.active)return false;const before=this.progress;this.elapsed=Math.min(REST_CONFIG.duration,this.elapsed+Math.max(0,dt));const gained=this.progress-before;
  heal(gained*(REST_CONFIG.health+(this.bonus?REST_CONFIG.branchBonus:0)));restore(gained*(REST_CONFIG.stamina+(this.bonus?25:0)));
  const t=this.elapsed,blend=t<REST_CONFIG.settle?THREE.MathUtils.smoothstep(t,0,REST_CONFIG.settle):1-THREE.MathUtils.smoothstep(t,REST_CONFIG.duration-REST_CONFIG.returnTime,REST_CONFIG.duration);
  camera.position.lerpVectors(this.origin,this.seat,blend);camera.rotation.set(THREE.MathUtils.lerp(this.rotation.x,-.10,blend),THREE.MathUtils.lerp(this.rotation.y,-.6,blend),0,'YXZ');
  if(t>=REST_CONFIG.duration){camera.position.copy(this.origin);camera.rotation.copy(this.rotation);this.active=false;return true;}return false;
 }
 interrupt(camera:THREE.Camera){if(!this.active)return;camera.position.copy(this.origin);camera.rotation.copy(this.rotation);this.active=false;}
}
