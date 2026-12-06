import * as THREE from 'three';

export interface BillboardDefinition {
  url: string;
  position: [number, number, number];
  /** Height of the full source image, including its original transparent margins. */
  height: number;
  name: string;
  tint?: string;
}

/** Cylindrical billboards rotate around Y only, keeping cutouts upright.
 * Source pixels and aspect ratio are untouched. The lowest opaque pixel is ground-anchored.
 */
export class BillboardSystem {
  private planes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  private disposed = false;
  constructor(private readonly scene: THREE.Scene) {}

  async add(definition: BillboardDefinition) {
    const texture = await new THREE.TextureLoader().loadAsync(definition.url);
    if (this.disposed) { texture.dispose(); return; }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const image = texture.image as HTMLImageElement;
    const height = definition.height;
    const width = height * image.width / image.height;
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
    let bottom = image.height;
    outer: for (let y = image.height - 1; y >= 0; y--) {
      for (let x = 0; x < image.width; x++) {
        if (pixels[(y * image.width + x) * 4 + 3] > 32) { bottom = y + 1; break outer; }
      }
    }
    const material = new THREE.MeshStandardMaterial({
      map: texture, color: definition.tint ?? '#bac6c3', roughness: 1,
      transparent: true, alphaTest: 0.2, side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    plane.name = definition.name;
    plane.position.fromArray(definition.position);
    plane.position.y += height * (bottom / image.height - 0.5);
    plane.receiveShadow = true;
    this.planes.push(plane); this.scene.add(plane);
    return plane;
  }

  update(camera: THREE.Camera) {
    for (const plane of this.planes) {
      plane.rotation.y = Math.atan2(camera.position.x - plane.position.x, camera.position.z - plane.position.z);
    }
  }

  dispose() {
    this.disposed = true;
    for (const plane of this.planes) {
      this.scene.remove(plane); plane.geometry.dispose(); plane.material.map?.dispose(); plane.material.dispose();
    }
    this.planes = [];
  }
}
