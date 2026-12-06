import * as THREE from 'three';
import {CollisionWorld} from '../collision';
import {ForestPalette} from './ForestMaterials';
import {StaticBatch} from '../district/StaticBatch';
/** Detached log bathhouse; its old stove, benches, rest and actors remain owned by ForestScene. */
export function addBathhouse(scene:THREE.Scene,world:CollisionWorld,p:ForestPalette){
 const root=new THREE.Group();root.name='Detached wooden bathhouse';scene.add(root);
 const wood=p.material('wood',1.5),bark=p.material('bark',1.2),roof=p.material('wood',2,'#514e3d'),stone=p.material('rock',1),metal=p.material('metal',1),glass=new THREE.MeshStandardMaterial({color:'#aabdae',roughness:.3,transparent:true,opacity:.35});
 const batch=new StaticBatch(root,{wood,stone,metal},world),box=(x:number,y:number,z:number,w:number,h:number,d:number,material='wood',solid=false)=>batch.box({x,y,z,w,h,d,material,solid});
 // The foundation ends below grade: no second visible floor beneath the timber floor.
 box(0,-.22,0,14.4,.42,14.4,'stone');box(0,-.06,0,14,.12,14);
 for(const x of [-7,7]){world.addBox(x,.6,0,.4,1.2,14,'bathhouse log sill');world.addBox(x,3,0,.4,1.2,14,'bathhouse log header');for(const z of [-4.6,4.6])world.addBox(x,1.8,z,.4,1.2,4.8,'bathhouse window wall');}
 world.addBox(0,1.8,-7,14,3.6,.4,'bathhouse north wall');for(const x of [-4.4,4.4])world.addBox(x,1.8,7,5.2,3.6,.4,'bathhouse entrance wall');world.addBox(0,3.3,7,3.6,.6,.4,'bathhouse door header');
 const logs:{x:number;y:number;z:number;length:number;axis:'x'|'z'}[]=[];
 for(let n=0;n<12;n++){const y=.15+n*.3;logs.push({x:0,y,z:-7,length:14.5,axis:'x'});if(y>3)logs.push({x:0,y,z:7,length:14.5,axis:'x'});else for(const x of [-4.5,4.5])logs.push({x,y,z:7,length:5.5,axis:'x'});
  for(const x of [-7,7])if(y<1.2||y>2.4)logs.push({x,y,z:0,length:14.5,axis:'z'});else for(const z of [-4.7,4.7])logs.push({x,y,z,length:4.9,axis:'z'});
 }
 const inst=new THREE.InstancedMesh(new THREE.CylinderGeometry(.185,.185,1,10),[bark,wood,wood],logs.length),o=new THREE.Object3D();logs.forEach((v,i)=>{o.position.set(v.x,v.y,v.z);o.rotation.set(v.axis==='z'?Math.PI/2:0,0,v.axis==='x'?Math.PI/2:0);o.scale.set(1,v.length,1);o.updateMatrix();inst.setMatrixAt(i,o.matrix);});inst.name='Interlocking horizontal logs';inst.computeBoundingSphere();root.add(inst);
 // Framed, genuinely interrupted side walls, not painted window stickers.
 for(const x of [-7.22,7.22]){for(const y of [1.2,2.4])box(x,y,0,.16,.12,4.6);for(const z of [-2.2,0,2.2])box(x,1.8,z,.16,1.3,.12);const pane=new THREE.Mesh(new THREE.BoxGeometry(.025,1.05,4.2),glass);pane.position.set(x,1.8,0);root.add(pane);}
 for(const x of [-1.85,1.85])box(x,1.55,7.2,.18,3.1,.2);box(0,3.1,7.2,3.9,.15,.2);
 // Two pitched roof slopes meet at the ridge. Gables close the roof ends.
 const pitch=Math.atan2(2.2,7.7),length=Math.hypot(7.7,2.2);
 for(const side of [-1,1]){const mesh=new THREE.Mesh(new THREE.BoxGeometry(length,.18,15.5),roof);mesh.position.set(side*3.85,4.7,0);mesh.rotation.z=-side*pitch;root.add(mesh);}
 for(const z of [-7,7]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-7,3.6,z,7,3.6,z,0,5.8,z],3));g.computeVertexNormals();const mat=wood.clone();mat.side=THREE.DoubleSide;root.add(new THREE.Mesh(g,mat));}
 // Chimney above the roof, capped against rain, connected to the existing stove.
 box(-3,4.2,-4.7,.38,4,.38,'metal');box(-3,6.25,-4.7,.7,.12,.7,'metal');
 box(0,.055,8.4,5,.11,2.4,'wood',true);box(0,.025,9.8,5.4,.05,.4,'wood',true);
 for(const x of [-2.2,2.2]){box(x,1.6,8.6,.15,3.2,.15);box(x,1,8.6,.12,.12,2.2);}
 const canopy=new THREE.Mesh(new THREE.BoxGeometry(5,.14,2.8),roof);canopy.position.set(0,3.1,8.3);canopy.rotation.x=.12;root.add(canopy);
 // Door is hung open, leaving the original 3.6m entrance and all interior triggers accessible.
 const hinge=new THREE.Group();hinge.position.set(-1.7,0,7.2);hinge.rotation.y=-Math.PI*.47;root.add(hinge);const door=new THREE.Mesh(new THREE.BoxGeometry(1.55,2.9,.1),wood);door.position.set(.775,1.45,0);hinge.add(door);
 batch.flush(false);return root;
}
