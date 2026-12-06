import * as THREE from 'three';

/** Store-local signs: fit the font rather than clipping long Russian department names.
 * Does not change shared signage on the train/first floor. */
export function addStoreSign(root:THREE.Group,text:string,sub:string,x:number,y:number,z:number,width=2.2,yaw=0){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const c=canvas.getContext('2d')!;
 c.fillStyle='#314346';c.fillRect(0,0,512,256);c.strokeStyle='#98a7a0';c.lineWidth=3;c.strokeRect(12,12,488,232);c.textAlign='center';
 const line=(value:string,size:number,bold:boolean,y:number,color:string)=>{c.fillStyle=color;do{c.font=`${bold?'bold ':''}${size}px sans-serif`;if(c.measureText(value).width<=464)break;size--;}while(size>10);c.fillText(value,256,y);};
 line(text,62,true,116,'#e2e3d3');line(sub,24,false,174,'#bdc6bb');
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,width/2),new THREE.MeshStandardMaterial({map,roughness:1}));mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.name=`Store sign / ${text}`;root.add(mesh);return mesh;
}
