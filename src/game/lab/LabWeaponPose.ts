import * as THREE from "three";

/** Equipped pose only: the model's physical emitter points along local +X. */
export const FOGOINATOR_VIEW_SCALE = 0.36;
const forwardRotation = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(0, 1, 0),
  Math.PI / 2,
);

/** Shared by rendering and shot socket sampling, including the existing recoil/switch dip. */
export function poseFogoinator(
  gun: THREE.Group,
  camera: THREE.Camera,
  kick = 0,
  dip = 0,
) {
  gun.scale.setScalar(FOGOINATOR_VIEW_SCALE);
  gun.position.set(0.30, -0.28 - dip, -0.84 + kick)
    .applyQuaternion(camera.quaternion).add(camera.position);
  gun.quaternion.copy(camera.quaternion).multiply(forwardRotation);
  gun.updateMatrixWorld(true);
}
