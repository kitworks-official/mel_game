import * as THREE from "three";
/** Object-space UVs follow the articulated anatomy; never world-project skin over moving limbs. */
export function organicMaterial(
  kind: "chitin" | "abdomen" | "joint" | "membrane",
  tint: number,
) {
  const size = 256,
    canvases = Array.from({ length: 4 }, () => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      return c;
    });
  const data = canvases.map((c) =>
    c.getContext("2d")!.createImageData(size, size),
  );
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        i = y * size + x,
        p = i * 4;
      const cells =
        Math.sin(u * 94 + Math.sin(v * 44) * 2) *
        Math.sin(v * 113 + Math.cos(u * 31));
      const vein = Math.pow(
        Math.max(0, Math.cos(u * 38 + Math.sin(v * 26) * 2.4)),
        18,
      );
      const segments = Math.pow(
        0.5 + 0.5 * Math.cos(v * Math.PI * 18 + Math.sin(u * 12) * 0.4),
        12,
      );
      const noise = (Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1;
      const h =
        kind === "joint"
          ? 0.5 + 0.16 * Math.sin(v * 175)
          : 0.48 + cells * 0.09 - vein * 0.23 + segments * 0.12;
      height[i] = h;
      const value =
        kind === "membrane"
          ? 0.8 + cells * 0.2 - vein * 0.35
          : 0.72 + cells * 0.19 + segments * 0.2 - vein * 0.38 + noise * 0.03;
      data[0].data[p] = 255 * value;
      data[0].data[p + 1] = 255 * value * (kind === "abdomen" ? 0.91 : 0.97);
      data[0].data[p + 2] = 255 * value * (kind === "abdomen" ? 0.76 : 0.92);
      const rough =
        kind === "joint"
          ? 190
          : kind === "membrane"
            ? 110
            : 100 + segments * 65 + vein * 60;
      for (let j = 0; j < 3; j++) {
        data[2].data[p + j] = rough;
        data[3].data[p + j] = 255 - vein * 90 - segments * 25;
      }
      for (const d of data) d.data[p + 3] = 255;
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      data[1].data[p] =
        128 +
        (height[y * size + ((x + 1) % size)] -
          height[y * size + ((x + size - 1) % size)]) *
          140;
      data[1].data[p + 1] =
        128 +
        (height[((y + 1) % size) * size + x] -
          height[((y + size - 1) % size) * size + x]) *
          140;
      data[1].data[p + 2] = 250;
    }
  const textures = canvases.map((c, i) => {
    c.getContext("2d")!.putImageData(data[i], 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: textures[0],
    normalMap: textures[1],
    roughnessMap: textures[2],
    aoMap: textures[3],
    normalScale: new THREE.Vector2(0.65, 0.65),
    metalness: kind === "chitin" ? 0.18 : 0,
    roughness: 1,
    aoMapIntensity: 0.65,
  });
}
