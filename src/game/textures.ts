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

export function groundTexture(kind: 'asphalt' | 'grass' | 'concrete') {
  const random = randomSeed(kind === 'grass' ? 8 : 42);
  return canvasTexture(256, 256, ctx => {
    ctx.fillStyle = kind === 'grass' ? '#626754' : kind === 'asphalt' ? '#555b5c' : '#92948e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 15000; i++) {
      const value = random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${value},${value},${value},${random() * 0.09})`;
      ctx.fillRect(random() * 256, random() * 256, 1 + random() * 2, kind === 'grass' ? random() * 6 : 1);
    }
    if (kind === 'concrete') {
      ctx.strokeStyle = '#6b706d'; ctx.lineWidth = 1;
      ctx.strokeRect(1, 1, 254, 254);
      ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(256, 128); ctx.stroke();
    } else if (kind === 'asphalt') {
      ctx.strokeStyle = '#41484a'; ctx.lineWidth = 0.65;
      for (let i = 0; i < 5; i++) {
        let x = random() * 256, y = random() * 256;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 5; j++) { x += random() * 30 - 15; y += random() * 22; ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }
  });
}

export function facadeTexture() {
  const random = randomSeed(13);
  return canvasTexture(256, 256, ctx => {
    ctx.fillStyle = '#a1a49f'; ctx.fillRect(0, 0, 256, 256);
    // Weather-stained precast panels, seams and slightly recessed window frames.
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = `rgba(36,42,43,${random() * 0.045})`;
      ctx.fillRect(random() * 256, random() * 256, random() * 3 + 1, random() * 18);
    }
    ctx.fillStyle = '#777e7b'; ctx.fillRect(0, 0, 2, 256); ctx.fillRect(0, 253, 256, 3);
    ctx.fillStyle = '#b5b7af'; ctx.fillRect(3, 2, 1, 250);
    ctx.fillStyle = '#6e7674'; ctx.fillRect(57, 42, 143, 164);
    ctx.fillStyle = '#bac1b8'; ctx.fillRect(62, 46, 133, 154);
    ctx.fillStyle = '#36474c'; ctx.fillRect(67, 51, 123, 144);
    const gradient = ctx.createLinearGradient(67, 51, 190, 195);
    gradient.addColorStop(0, '#607278'); gradient.addColorStop(0.6, '#394b51'); gradient.addColorStop(1, '#283a41');
    ctx.fillStyle = gradient; ctx.fillRect(68, 52, 121, 142);
    ctx.fillStyle = '#9baaa7'; ctx.fillRect(126, 49, 5, 148);
    ctx.fillRect(65, 99, 128, 4);
    ctx.fillStyle = '#c1c5ba'; ctx.fillRect(57, 200, 145, 5);
    ctx.fillStyle = 'rgba(20,31,34,.13)'; ctx.fillRect(60, 206, 139, 7);
    ctx.fillStyle = '#7a827d'; ctx.fillRect(212, 155, 24, 24);
    ctx.fillStyle = '#acb2a7'; ctx.fillRect(210, 151, 28, 21);
    ctx.strokeStyle = '#707b76'; ctx.lineWidth = 1;
    for (let y = 155; y < 171; y += 3) { ctx.beginPath(); ctx.moveTo(213, y); ctx.lineTo(235, y); ctx.stroke(); }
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
