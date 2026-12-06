import * as THREE from 'three';
type ImageResource={texture:THREE.Texture;width:number;height:number;bottom:number};
/** Original-alpha Y billboards; one decoded/ground-scanned image per URL, with reference-counted cleanup. */
export class BillboardCollectible {
 private static images=new Map<string,{refs:number;ready:Promise<ImageResource>}>();
 readonly root=new THREE.Group();readonly ready:Promise<void>;private disposed=false;
 constructor(private url:string,height=.48,glow=.12){
  this.root.userData.billboardCollectible=true;
  let resource=BillboardCollectible.images.get(url);
  if(!resource){resource={refs:0,ready:new THREE.TextureLoader().loadAsync(url).then(texture=>{
   texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;const image=texture.image as HTMLImageElement;
   const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(image,0,0);
   const data=ctx.getImageData(0,0,image.width,image.height).data;let bottom=image.height;
   scan:for(let y=image.height-1;y>=0;y--)for(let x=0;x<image.width;x++)if(data[(y*image.width+x)*4+3]>32){bottom=y+1;break scan;}
   return {texture,width:image.width,height:image.height,bottom};
  })};BillboardCollectible.images.set(url,resource);}resource.refs++;
  this.ready=resource.ready.then(({texture,width,height:imageHeight,bottom})=>{
   if(this.disposed)return;
   const mat=new THREE.MeshStandardMaterial({map:texture,transparent:true,alphaTest:.1,side:THREE.DoubleSide,roughness:1,emissive:'#bacbb0',emissiveMap:texture,emissiveIntensity:glow});
   const plane=new THREE.Mesh(new THREE.PlaneGeometry(height*width/imageHeight,height),mat);plane.position.y=height*(bottom/imageHeight-.5);this.root.add(plane);
  });
 }
 update(camera:THREE.Camera){this.root.rotation.y=Math.atan2(camera.position.x-this.root.position.x,camera.position.z-this.root.position.z);}
 dispose(){if(this.disposed)return;this.disposed=true;this.root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(o.material as THREE.Material).dispose();}});this.root.clear();this.root.removeFromParent();const r=BillboardCollectible.images.get(this.url);if(r&&--r.refs===0){BillboardCollectible.images.delete(this.url);void r.ready.then(({texture})=>texture.dispose()).catch(()=>{});}}
}
