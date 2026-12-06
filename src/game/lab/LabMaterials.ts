import * as THREE from "three";
import { organicMaterial } from "./LabOrganicMaterials";
import { configureWorldSurface } from "../SurfaceMaterials";
/** Seeded, multi-channel industrial surfaces: albedo, tangent normal, roughness and cavity AO. */
function maps(kind: string) {
  const N = 256,
    can = () => {
      const c = document.createElement("canvas");
      c.width = c.height = N;
      return c;
    },
    a = can(),
    r = can(),
    n = can(),
    o = can();
  const ac = a.getContext("2d")!,
    rc = r.getContext("2d")!,
    nc = n.getContext("2d")!,
    oc = o.getContext("2d")!;
  const A = ac.createImageData(N, N),
    R = rc.createImageData(N, N),
    O = oc.createImageData(N, N),
    H = new Float32Array(N * N);
  let seed = kind.length * 65431;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x,
        p = i * 4,
        grain = rand(),
        seam =
          kind === "floor"
            ? x % 64 < 2 || y % 64 < 2
            : kind === "wall"
              ? y % 85 < 2
              : kind === "metal"
                ? x % 63 < 1
                : false,
        stain =
          (Math.sin(x * 0.039 + Math.sin(y * 0.071) * 2) +
            Math.cos(y * 0.047 + x * 0.013)) *
          0.055;
      let v =
        (kind === "floor"
          ? 0.43
          : kind === "wall"
            ? 0.64
            : kind === "rubber"
              ? 0.15
              : 0.53) +
        stain +
        (grain - 0.5) * 0.09;
      if (seam) v *= 0.32;
      H[i] = seam ? 0.1 : grain * 0.12;
      for (let c = 0; c < 3; c++) {
        A.data[p + c] = Math.max(
          0,
          Math.min(255, v * 255 * (c === 0 ? 1 : c === 1 ? 1.03 : 0.98)),
        );
        R.data[p + c] =
          (kind === "metal" ? 110 : kind === "rubber" ? 210 : 185) + grain * 35;
        O.data[p + c] = seam ? 125 : 225 + grain * 30;
      }
      A.data[p + 3] = R.data[p + 3] = O.data[p + 3] = 255;
    }
  const D = nc.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x,
        p = i * 4;
      D.data[p] =
        128 + (H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)]) * 110;
      D.data[p + 1] =
        128 + (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * 110;
      D.data[p + 2] = 250;
      D.data[p + 3] = 255;
    }
  ac.putImageData(A, 0, 0);
  rc.putImageData(R, 0, 0);
  oc.putImageData(O, 0, 0);
  nc.putImageData(D, 0, 0);
  const tex = (c: HTMLCanvasElement, srgb = false) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return {
    map: tex(a, true),
    roughnessMap: tex(r),
    normalMap: tex(n),
    aoMap: tex(o),
  };
}
export class LabMaterials {
  readonly eyeLens = new THREE.MeshPhysicalMaterial({
    color: 0x151b19,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  readonly eyeIris = new THREE.MeshStandardMaterial({
    color: 0xbb8840,
    emissive: 0xa77321,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  readonly carapace = organicMaterial("chitin", 0x687064);
  readonly abdomen = organicMaterial("abdomen", 0x817756);
  readonly joint = organicMaterial("joint", 0x302d31);
  readonly membrane = organicMaterial("membrane", 0x91485e);
  readonly jumperSkin = organicMaterial("chitin", 0x505b79);
  readonly guardianSkin = organicMaterial("chitin", 0x485560);
  readonly floor: THREE.MeshStandardMaterial;
  readonly wall: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly rubber: THREE.MeshStandardMaterial;
  readonly dark = new THREE.MeshStandardMaterial({
    color: 0x353c43,
    metalness: 0.7,
    roughness: 0.44,
  });
  readonly white = new THREE.MeshStandardMaterial({
    color: 0xa0b6b4,
    metalness: 0.28,
    roughness: 0.63,
  });
  readonly plastic = new THREE.MeshStandardMaterial({
    color: 0x526f65,
    metalness: 0,
    roughness: 0.57,
  });
  readonly brass = new THREE.MeshStandardMaterial({
    color: 0xa38c52,
    metalness: 0.8,
    roughness: 0.4,
  });
  readonly glass = new THREE.MeshPhysicalMaterial({
    color: 0x80cdbf,
    transparent: true,
    opacity: 0.15,
    metalness: 0,
    roughness: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  readonly green = new THREE.MeshStandardMaterial({
    color: 0xbbff08,
    emissive: 0x9aff00,
    emissiveIntensity: 2,
    roughness: 0.22,
  });
  readonly red = new THREE.MeshStandardMaterial({
    color: 0xb72922,
    emissive: 0xd41408,
    emissiveIntensity: 1.7,
  });
  readonly cyan = new THREE.MeshStandardMaterial({
    color: 0x7cdad4,
    emissive: 0x39a69f,
    emissiveIntensity: 1,
  });
  readonly amber = new THREE.MeshStandardMaterial({
    color: 0xcba150,
    emissive: 0xcd6d13,
    emissiveIntensity: 1,
  });
  readonly bio = new THREE.MeshStandardMaterial({
    color: 0x333c2d,
    roughness: 0.8,
  });
  readonly shell = new THREE.MeshStandardMaterial({
    color: 0x586470,
    metalness: 0.6,
    roughness: 0.38,
  });
  readonly flesh = new THREE.MeshStandardMaterial({
    color: 0x79344b,
    roughness: 0.5,
  });
  constructor() {
    const mat = (
      kind: string,
      color: number,
      metalness: number,
      scale: number,
    ) => {
      const m = new THREE.MeshStandardMaterial({
        color,
        metalness,
        roughness: 1,
        ...maps(kind),
        normalScale: new THREE.Vector2(0.5, 0.5),
        aoMapIntensity: 0.5,
      });
      configureWorldSurface(m, scale);
      const prior = m.onBeforeCompile;
      m.onBeforeCompile = (shader, renderer) => {
        prior.call(m, shader, renderer);
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <normal_fragment_maps>",
            THREE.ShaderChunk.normal_fragment_maps.replaceAll(
              "vNormalMapUv",
              "murinoSurfaceUV()",
            ),
          )
          .replace(
            "#include <aomap_fragment>",
            THREE.ShaderChunk.aomap_fragment.replaceAll(
              "vAoMapUv",
              "murinoSurfaceUV()",
            ),
          );
      };
      return m;
    };
    this.floor = mat("floor", 0x617374, 0.35, 3);
    this.wall = mat("wall", 0x9aacaa, 0.15, 4);
    this.steel = mat("metal", 0x667c86, 0.85, 2);
    this.rubber = mat("rubber", 0x3a4140, 0.03, 1);
    const hardware = maps("metal");
    for (const m of [this.dark, this.shell, this.white, this.brass]) {
      Object.assign(m, hardware);
      m.normalScale.set(0.22, 0.22);
    }
    Object.assign(this.plastic, maps("rubber"));
    this.plastic.normalScale.set(0.12, 0.12);
  }
}
