import * as THREE from 'three';
import { SurfacePalette, configureWorldSurface } from '../SurfaceMaterials';
import { randomSeed } from '../textures';

function finish(kind: 'wood' | 'wallpaper' | 'fabric') {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!, random = randomSeed(kind === 'wood' ? 71 : 19);
  ctx.fillStyle = kind === 'wood' ? '#827a60' : kind === 'fabric' ? '#7c8c7b' : '#a6aa94'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = `rgba(30,45,31,${random() * 0.12})`;
    ctx.fillRect(random() * 512, random() * 512, kind === 'wood' ? 1 : 1.5, kind === 'wood' ? 8 + random() * 70 : 1.5);
  }
  ctx.strokeStyle = 'rgba(31,49,36,.23)'; ctx.lineWidth = 1;
  if (kind === 'wood') for (let x = 0; x < 512; x += 64) { ctx.strokeRect(x, 0, 64, 256); ctx.strokeRect(x, 256, 64, 256); }
  if (kind === 'fabric') for (let i = 0; i < 512; i += 4) { ctx.fillStyle = 'rgba(27,48,34,.06)'; ctx.fillRect(i, 0, 1, 512); ctx.fillRect(0, i, 512, 1); }
  if (kind === 'wallpaper') for (let x = 0; x < 512; x += 32) { ctx.fillStyle = 'rgba(57,79,60,.08)'; ctx.fillRect(x, 0, 3, 512); for (let y = 0; y < 512; y += 64) { ctx.beginPath(); ctx.ellipse(x + 15, y + 20, 4, 10, 0.6, 0, Math.PI * 2); ctx.fill(); } }
  const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}
export function prologueMaterials() {
  const surfaces = new SurfacePalette();
  const textured = (kind: 'wood' | 'wallpaper' | 'fabric', color: string, scale: number) => configureWorldSurface(new THREE.MeshStandardMaterial({ map: finish(kind), color, roughness: 0.95 }), scale);
  const mat = (color: string, roughness = 0.88) => new THREE.MeshStandardMaterial({ color, roughness });
  return {
    wall: textured('wallpaper', '#a9b1a2', 2), wood: textured('wood', '#8b8067', 2), floor: textured('wood', '#777c67', 2),
    cloth: textured('fabric', '#667e6d', 1), curtain: textured('fabric', '#8d9982', 1), paper: textured('wallpaper', '#a6ad95', 1),
    ceiling: surfaces.material('concrete', '#979f92'), concrete: surfaces.material('concrete', '#7f8878'), tile: surfaces.material('concrete', '#a6b2a4', 1.5),
    metal: mat('#637467', 0.55), dark: mat('#263b32'), rust: mat('#7a624e'), red: mat('#805f4c'),
    glass: new THREE.MeshStandardMaterial({ color: '#4c6860', transparent: true, opacity: 0.24, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false }),
    lamp: new THREE.MeshStandardMaterial({ color: '#d1d6b8', emissive: '#aab99a', emissiveIntensity: 0.45 }),
  };
}
