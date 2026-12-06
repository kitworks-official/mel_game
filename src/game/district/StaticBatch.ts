import * as THREE from 'three';
import { CollisionWorld } from '../collision';

export interface BoxSpec {
  x: number; y: number; z: number; w: number; h: number; d: number;
  material: string; yaw?: number; solid?: boolean; name?: string;
}

/** A small reusable static geometry builder. One draw call per material, not per stair/window. */
export class StaticBatch {
  private geometry = new THREE.BoxGeometry(1, 1, 1);
  private batches = new Map<THREE.Material, THREE.Matrix4[]>();
  private object = new THREE.Object3D();
  constructor(readonly root: THREE.Group, readonly materials: Record<string, THREE.Material>, private world?: CollisionWorld) {}

  box(spec: BoxSpec) {
    const material = this.materials[spec.material];
    if (!material) throw new Error(`Unknown map material: ${spec.material}`);
    this.object.position.set(spec.x, spec.y, spec.z); this.object.rotation.set(0, spec.yaw ?? 0, 0); this.object.scale.set(spec.w, spec.h, spec.d); this.object.updateMatrix();
    if (!this.batches.has(material)) this.batches.set(material, []);
    this.batches.get(material)!.push(this.object.matrix.clone());
    if (spec.solid) {
      const c = Math.abs(Math.cos(spec.yaw ?? 0)), s = Math.abs(Math.sin(spec.yaw ?? 0));
      this.world?.addBox(spec.x, spec.y, spec.z, spec.w * c + spec.d * s, spec.h, spec.d * c + spec.w * s, spec.name);
    }
  }

  beam(a: THREE.Vector3, b: THREE.Vector3, thickness: number, material: string) {
    const delta = b.clone().sub(a);
    this.object.position.copy(a).add(b).multiplyScalar(0.5);
    this.object.scale.set(thickness, delta.length(), thickness);
    this.object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); this.object.updateMatrix();
    const mat = this.materials[material];
    if (!this.batches.has(mat)) this.batches.set(mat, []);
    this.batches.get(mat)!.push(this.object.matrix.clone());
  }

  flush(castShadow = true) {
    for (const [material, matrices] of this.batches) {
      const mesh = new THREE.InstancedMesh(this.geometry, material, matrices.length);
      matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      mesh.castShadow = castShadow; mesh.receiveShadow = true; mesh.computeBoundingSphere(); this.root.add(mesh);
    }
    this.batches.clear();
  }
}
