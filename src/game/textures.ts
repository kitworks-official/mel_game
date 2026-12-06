import * as THREE from 'three';

export function randomSeed(seed: number) {
  return () => { seed = (Math.imul(1664525, seed) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
}

function canvasTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  paint(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export type GroundKind = 'asphalt' | 'grass' | 'concrete' | 'soil';

/** Seamless periodic low-frequency wear plus fine aggregate; no external texture dependencies. */
export function groundTexture(kind: GroundKind) {
  const random = randomSeed(kind === 'grass' ? 8 : kind === 'soil' ? 21 : 42);
  const size = 512;
  return canvasTexture(size, size, ctx => {
    const base = kind === 'grass' ? [94, 103, 77] : kind === 'soil' ? [100, 94, 75]
      : kind === 'asphalt' ? [85, 93, 91] : [146, 150, 137];
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
      const wear = Math.sin(u + 0.6 * Math.sin(v * 2)) * 5 + Math.cos(v * 3 - u * 2) * 3 + Math.sin(u * 5 + v * 4) * 2;
      const grain = (random() - 0.5) * (kind === 'asphalt' ? 35 : 23);
      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) image.data[i + c] = base[c] + wear + grain;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    if (kind === 'concrete') {
      // Slab joints tile at the same world scale on a 3m pad or a 280m sidewalk.
      ctx.strokeStyle = 'rgba(57,67,60,.38)'; ctx.lineWidth = 2;
      for (const p of [0, 256, 512]) { ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(193,198,181,.18)'; ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 248, 248);
    }
    if (kind === 'grass' || kind === 'soil') {
      for (let i = 0; i < 9000; i++) {
        const x = random() * size, y = random() * size;
        ctx.fillStyle = random() > 0.5 ? 'rgba(41,55,34,.26)' : 'rgba(167,157,110,.19)';
        ctx.fillRect(x, y, 1 + random() * 2, kind === 'grass' ? 2 + random() * 5 : 1.4);
      }
    } else if (kind === 'asphalt') {
      // Wrapped hairline crack network, kept sparse rather than a grid on every road.
      for (let i = 0; i < 3; i++) {
        const points = [[random() * size, random() * size]];
        for (let j = 0; j < 7; j++) { const p = points[points.length - 1]; points.push([p[0] + random() * 35 - 16, p[1] + 9 + random() * 20]); }
        for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
          ctx.strokeStyle = 'rgba(32,44,39,.5)'; ctx.lineWidth = 1.3; ctx.beginPath();
          points.forEach(([x, y], index) => index ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy)); ctx.stroke();
        }
      }
    }
  });
}

/** Four-by-four modular panel atlas: worn, boarded, dark and dimly lit window states. */
export function facadeTexture() {
  const random = randomSeed(13);
  return canvasTexture(1024, 1024, ctx => {
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      ctx.save(); ctx.translate(col * 256, row * 256);
      const shade = 142 + Math.floor(random() * 24);
      ctx.fillStyle = `rgb(${shade},${shade + 5},${shade - 2})`; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1500; i++) {
        ctx.fillStyle = `rgba(28,39,32,${random() * 0.08})`;
        ctx.fillRect(random() * 256, random() * 256, 1 + random() * 3, 2 + random() * 25);
      }
      ctx.fillStyle = '#68746b'; ctx.fillRect(0, 0, 3, 256); ctx.fillRect(0, 253, 256, 3);
      ctx.fillStyle = '#b0b5a5'; ctx.fillRect(4, 2, 1, 248);
      ctx.fillStyle = '#5a685f'; ctx.fillRect(57, 42, 143, 164);
      ctx.fillStyle = '#abb3a2'; ctx.fillRect(62, 46, 133, 154);
      const state = (col + row * 3) % 6;
      const gradient = ctx.createLinearGradient(68, 52, 188, 195);
      gradient.addColorStop(0, state === 4 ? '#858565' : '#536a64');
      gradient.addColorStop(1, state === 4 ? '#494e36' : '#1e332e');
      ctx.fillStyle = gradient; ctx.fillRect(67, 51, 123, 144);
      ctx.fillStyle = '#93a18f'; ctx.fillRect(126, 49, 5, 148); ctx.fillRect(65, 99, 128, 4);
      ctx.fillStyle = '#b3bcaa'; ctx.fillRect(57, 200, 145, 5);
      ctx.fillStyle = 'rgba(16,30,24,.2)'; ctx.fillRect(59, 206, 140, 12);
      if (state === 2) {
        ctx.fillStyle = '#726c53'; ctx.fillRect(65, 80, 128, 19); ctx.fillRect(65, 143, 128, 23);
        ctx.strokeStyle = '#494e3d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(70, 55); ctx.lineTo(185, 195); ctx.stroke();
      }
      if (state === 3) {
        ctx.fillStyle = '#182e27'; ctx.fillRect(132, 105, 53, 85);
        ctx.strokeStyle = '#839787'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(130, 103); ctx.lineTo(157, 138); ctx.lineTo(148, 168); ctx.stroke();
      }
      ctx.fillStyle = '#7d8877'; ctx.fillRect(211, 151, 27, 22);
      ctx.strokeStyle = '#566653'; ctx.lineWidth = 1;
      for (let y = 155; y < 171; y += 3) { ctx.beginPath(); ctx.moveTo(213, y); ctx.lineTo(235, y); ctx.stroke(); }
      ctx.strokeStyle = '#6a7668'; ctx.lineWidth = 0.8; ctx.beginPath();
      ctx.moveTo(28, 3); ctx.lineTo(33, 29); ctx.lineTo(25, 51); ctx.lineTo(30, 78); ctx.stroke();
      ctx.restore();
    }
  });
}

export function signTexture(text: string, subtext: string, background = '#314346') {
  return canvasTexture(512, 256, ctx => {
    ctx.fillStyle = background; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#98a7a0'; ctx.lineWidth = 3; ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = '#e2e3d3'; ctx.textAlign = 'center'; ctx.font = 'bold 62px sans-serif';
    ctx.fillText(text, 256, 116);
    ctx.font = '24px sans-serif'; ctx.fillStyle = '#bdc6bb'; ctx.fillText(subtext, 256, 174);
  });
}
