import * as THREE from 'three';
/** Soft alpha wisps, no opaque bubble geometry or volumetric postprocess. */
export function steamMaterial(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d')!;
 for(let i=0;i<9;i++){const x=30+(i%3)*33,y=30+Math.floor(i/3)*33,g=c.createRadialGradient(x,y,0,x,y,33);g.addColorStop(0,'rgba(203,218,208,.22)');g.addColorStop(1,'rgba(203,218,208,0)');c.fillStyle=g;c.fillRect(x-33,y-33,66,66);}
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map,color:'#d7e3d9',transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide});
}
