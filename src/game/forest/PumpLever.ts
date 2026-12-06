import * as THREE from 'three';
/** The existing pump-start action gets a physical wall switch; this class contains no quest logic. */
export class PumpLever {
 readonly root=new THREE.Group();
 readonly handle=new THREE.Group();
 readonly indicator:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>;
 constructor(metal:THREE.Material,rust:THREE.Material){
  this.root.name='Pump starter / wall-mounted lever';this.root.position.set(-25.6,1.3,-27.72);
  const part=(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material,parent:THREE.Object3D=this.root)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;};
  part(.45,.75,.12,0,0,0,metal);part(.32,.52,.06,0,0,.09,rust);
  for(const x of [-.17,.17])for(const y of [-.3,.3])part(.035,.035,.035,x,y,.08,metal);
  this.handle.position.set(0,-.08,.17);this.root.add(this.handle);
  const axle=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.36,10),metal);axle.rotation.z=Math.PI/2;this.handle.add(axle);
  part(.055,.4,.055,0,.18,.08,metal,this.handle);part(.23,.09,.09,0,.38,.08,new THREE.MeshStandardMaterial({color:'#b7aa7b',roughness:.75,metalness:.15}),this.handle);
  this.indicator=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshBasicMaterial({color:'#a65b45'}));this.indicator.position.set(0,.29,.13);this.root.add(this.indicator);
 }
 update(running:boolean){this.handle.rotation.x=running?Math.PI*.65:-.25;this.indicator.material.color.set(running?'#a5b987':'#a65b45');}
}
