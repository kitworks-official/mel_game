import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { poseFogoinator, FOGOINATOR_VIEW_SCALE } from '../src/game/lab/LabWeaponPose';

test('Fogoinator emitter axis matches camera forward through movement, pitch and recoil', () => {
  const camera=new THREE.PerspectiveCamera(68,16/9,.08,220), gun=new THREE.Group();
  for(const [yaw,pitch] of [[0,0],[1.9,.8],[-2.7,-1.1]]) {
    camera.position.set(23,1.6,-165);
    camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld(true);
    for(const kick of [0,.06,.12])for(const dip of [0,.24]) {
      poseFogoinator(gun,camera,kick,dip);
      const local=gun.position.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
      assert.ok(local.distanceTo(new THREE.Vector3(.30,-.28-dip,-.84+kick))<1e-10);
      assert.ok(new THREE.Vector3(1,0,0).applyQuaternion(gun.quaternion).dot(camera.getWorldDirection(new THREE.Vector3()))>1-1e-10);
      assert.deepEqual(gun.scale.toArray(),[FOGOINATOR_VIEW_SCALE,FOGOINATOR_VIEW_SCALE,FOGOINATOR_VIEW_SCALE]);
      // Rear casing (+ bevel) stays beyond the existing camera near plane, even at peak kick.
      assert.ok(.84-kick-1.768*FOGOINATOR_VIEW_SCALE>camera.near);
    }
  }
});
