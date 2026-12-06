import * as THREE from 'three';
import { CollisionWorld } from '../collision';

/** Reusable proximity + aim + occlusion trigger for equipment and elevator controls. */
export class InteractionTrigger {
  private ray = new THREE.Ray();
  private direction = new THREE.Vector3();
  constructor(readonly point: THREE.Vector3, readonly label: string, readonly action: () => boolean, readonly enabled: () => boolean = () => true, readonly range = 2.2, readonly aimRadius = 0.4, readonly aimObject?:THREE.Object3D) {}
  target(camera: THREE.Camera, world: CollisionWorld) {
    if (!this.enabled() || camera.position.distanceTo(this.point) > this.range) return false;
    camera.getWorldDirection(this.direction); this.ray.set(camera.position, this.direction);
    if(this.aimObject){
      this.aimObject.updateWorldMatrix(true,true);
      const hit=new THREE.Raycaster(camera.position,this.direction,0,this.range).intersectObject(this.aimObject,true)[0];
      return !!hit&&world.hasLineOfSight(camera.position,hit.point);
    }
    return this.point.clone().sub(camera.position).dot(this.direction) > 0
      && this.ray.distanceSqToPoint(this.point) < this.aimRadius ** 2 && world.hasLineOfSight(camera.position, this.point);
  }
}
