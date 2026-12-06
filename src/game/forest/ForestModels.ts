import * as THREE from 'three';
import { StaticBatch } from '../district/StaticBatch';
import { addMapSign } from '../district/InteriorSystem';
import { ForestPalette } from './ForestMaterials';
export function boxPart(root:THREE.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);root.add(mesh);return mesh;}
export function pipe(root:THREE.Object3D,a:THREE.Vector3,b:THREE.Vector3,r:number,m:THREE.Material){const d=b.clone().sub(a),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),8),m);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());root.add(mesh);return mesh;}
/** Fold fixed box fittings into material batches while keeping the door hinge independently animated. */
function batchFixedBoxes(root:THREE.Group){
 const boxes=root.children.filter((o):o is THREE.Mesh<THREE.BoxGeometry,THREE.Material>=>o instanceof THREE.Mesh&&o.geometry instanceof THREE.BoxGeometry&&!Array.isArray(o.material));
 const materials:Record<string,THREE.Material>={};boxes.forEach(o=>{materials[o.material.uuid]=o.material;});const batch=new StaticBatch(root,materials);
 for(const mesh of boxes){const p=mesh.geometry.parameters;batch.box({x:mesh.position.x,y:mesh.position.y,z:mesh.position.z,w:p.width,h:p.height,d:p.depth,material:mesh.material.uuid});mesh.removeFromParent();mesh.geometry.dispose();}batch.flush(false);
}
export class IndustrialCabinet {
 readonly root=new THREE.Group();readonly hinge=new THREE.Group();private angle=0;
 constructor(scene:THREE.Scene,x:number,z:number,readonly palette:ForestPalette,freight=false){
  this.root.name=freight?'Freight control cabinet':'Tower electrical cabinet';this.root.position.set(x,0,z);scene.add(this.root);
  const metal=palette.material('metal',.8),rust=palette.material('rust',.7),inside=palette.material('metal',.8,'#35483e'),ceramic=palette.material('stone',.3);
  boxPart(this.root,0,1,0,1.46,2,.12,inside);
  for(const side of [-1,1]){boxPart(this.root,side*.71,1,.32,.08,2,.64,metal);boxPart(this.root,0,1+side*.96,.32,1.5,.08,.64,metal);for(const y of [.16,1.83]){boxPart(this.root,side*.81,y,.05,.22,.16,.07,rust);const screw=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.025,6),metal);screw.rotation.x=Math.PI/2;screw.position.set(side*.81,y,.1);this.root.add(screw);}}
  for(const x of [-.4,0,.4]){boxPart(this.root,x,1.08,.17,.23,.55,.09,inside);for(const y of [.88,1.26])boxPart(this.root,x,y,.24,.22,.12,.12,ceramic);pipe(this.root,new THREE.Vector3(x,.2,.19),new THREE.Vector3(x, .83,.19),.017,rust);}
  // Collected fuse remains the existing unique pickup; its holder is legible through the open door.
  boxPart(this.root,0,1.07,.3,.09,.27,.05,rust);
  this.hinge.position.set(-.72,0,.7);this.root.add(this.hinge);
  boxPart(this.hinge,.72,1,0,1.4,1.95,.055,metal);
  for(const y of [.35,1.6])boxPart(this.hinge,0,y,-.02,.08,.24,.11,rust);
  boxPart(this.hinge,1.2,1,.06,.05,.3,.07,rust);boxPart(this.hinge,1.25,1.15,.06,.15,.04,.07,metal);
  for(const y of [.1,1.9])for(const xx of [.12,1.3]){const s=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.025,6),rust);s.rotation.x=Math.PI/2;s.position.set(xx,y,.05);this.hinge.add(s);}
  addMapSign(this.hinge,'⚡ 380 В',freight?'КНОПКА / ПРЕДОХРАНИТЕЛЬ':'ОТКЛЮЧИТЬ ПЕРЕД РАБОТОЙ',.72,1.55,.04,.62);
  for(const xx of [-.4,.4]){pipe(this.root,new THREE.Vector3(xx,0,0),new THREE.Vector3(xx,-.0,-.4),.035,rust);pipe(this.root,new THREE.Vector3(xx,0,-.4),new THREE.Vector3(xx,2.3,-.4),.035,rust);}
  batchFixedBoxes(this.root);batchFixedBoxes(this.hinge);
 }
 update(dt:number,open:boolean){const target=open?-Math.PI*.67:0;this.angle=THREE.MathUtils.damp(this.angle,target,4,dt);this.hinge.rotation.y=this.angle;}
 restore(open:boolean){this.angle=open?-Math.PI*.67:0;this.hinge.rotation.y=this.angle;}
}
/** Added decoration stays inside existing collider footprints or above head height. */
export function addForestDetails(scene:THREE.Scene,p:ForestPalette){
 const root=new THREE.Group();root.name='Forest architectural finishing';scene.add(root);
 const mats={wood:p.material('wood',1.5),metal:p.material('metal',1),rust:p.material('rust',1),stone:p.material('stone',2),dark:p.material('metal',1,'#384238')};
 const b=new StaticBatch(root,mats);const box=(x:number,y:number,z:number,w:number,h:number,d:number,material:string)=>b.box({x,y,z,w,h,d,material});
 // Stove firebox, raised riveted frame, cooling slots and stone tray.
 for(const x of [-3.63,-2.37]){box(x,.7,-3.77,.06,1.2,.09,'metal');}
 box(-3,.1,-3.72,1.4,.12,.3,'rust');box(-3,1.3,-3.72,1.4,.09,.1,'metal');
 for(let i=0;i<7;i++)box(-3.45+i*.15,.35,-3.71,.075,.025,.03,'dark');
 for(let i=0;i<8;i++)box(-3.6+(i%4)*.4,1.65,-4.85+Math.floor(i/4)*.55,.29,.2,.3,'stone');
 for(const x of [3,4]){for(const y of [.25,.7,1.05])box(x,y,-4.9,.79,.04,.8,'rust');box(x+.3,.7,-4.45,.04,.3,.06,'metal');}
 // Timber framing, board seams, shelf brackets and crate bands in shed.
 for(const x of [-30.3,-21.7])for(const z of [-13.8,-6.2])box(x,1.5,z,.2,3,.2,'wood');
 for(let z=-13.5;z<-6;z+=.5)for(const x of [-30.34,-21.66])box(x,1.5,z,.045,2.9,.04,'dark');
 for(const y of [.5,1.2,2])for(const z of [-12,-10,-8]){box(-29.1,y-.17,z,.6,.04,.04,'metal');box(-29.55,y+.25,z,.73,.035,.58,'rust');}
 for(const z of [-12,-11])for(const x of [-23.4,-22.6])box(x,.5,z,.04,1.01,1.02,'rust');
 // Tower joints, cross ties and a dangling cable.
 for(let i=0;i<6;i++){const x=30+i*2.8,z=-42+i*2;box(x,1.3+i*.36,z,.35,.3,.1,'metal');b.beam(new THREE.Vector3(x, .7+i*.4,z-1.4),new THREE.Vector3(x, .7+i*.4,z+1.4),.08,'rust');}
 // Freight lift lattice, guides, overhead winch, rope and threshold tread.
 for(const x of [-2.4,2.4]){for(let y=1;y<8;y+=1.4){b.beam(new THREE.Vector3(x,y,-77),new THREE.Vector3(x,y+1.4,-81),.08,'rust');b.beam(new THREE.Vector3(x,y,-81),new THREE.Vector3(x,y+1.4,-77),.08,'metal');}}
 // Cabin exterior ribs, framed service hatches and sill guards make its rear readable on approach.
 for(const x of [-1.25,0,1.25])box(x,1.45,-73.71,.055,2.8,.08,'metal');
 for(const y of [.15,.7,2.8])box(0,y,-73.7,2.7,.055,.08,'rust');
 box(0,1.7,-73.66,.8,.9,.05,'dark');for(let i=0;i<7;i++)box(0,1.35+i*.1,-73.62,.7,.025,.03,'metal');
 for(const side of [-1,1])for(const z of [-76.6,-74.1])box(side*1.46,1.4,z,.07,2.7,.055,'rust');
 box(0,8.3,-79,1.5,.5,.9,'metal');box(0,7.5,-79,.035,1.4,.035,'rust');
 for(let x=-1;x<=1;x+=.16)box(x,.18,-77,.055,.02,.3,'metal');
 b.flush(false);
 const fittings=new THREE.Group();root.add(fittings);
 const drum=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.8,12),mats.metal);drum.rotation.z=Math.PI/2;drum.position.set(0,8.4,-79);fittings.add(drum);
 for(const x of [-.44,.44]){const rim=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.055,12),mats.rust);rim.rotation.z=Math.PI/2;rim.position.set(x,8.4,-79);fittings.add(rim);}
 for(const x of [-1.1,1.1])for(const y of [.28,2.65]){const bolt=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.025,6),mats.rust);bolt.rotation.x=Math.PI/2;bolt.position.set(x,y,-73.63);fittings.add(bolt);}

 for(const [x,z] of [[-3,-4.7],[3,-4.9],[4,-4.9]]){
  const wheel=new THREE.Mesh(new THREE.TorusGeometry(.11,.018,6,12),mats.rust);wheel.position.set(x,1.15,z+.45);fittings.add(wheel);
  pipe(fittings,new THREE.Vector3(x,1,z+.4),new THREE.Vector3(x,2.9,z+.4),.028,mats.metal);
 }
 for(const x of [-4,4]){const guard=new THREE.Mesh(new THREE.TorusGeometry(.27,.015,5,12),mats.metal);guard.rotation.x=Math.PI/2;guard.position.set(x,3.05,0);fittings.add(guard);}
 for(let i=0;i<12;i++){const bolt=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.025,6),mats.metal);bolt.rotation.x=Math.PI/2;bolt.position.set(-3.6+(i%4)*.4,.2+Math.floor(i/4)*.45,-3.69);fittings.add(bolt);}
 pipe(fittings,new THREE.Vector3(39,1,-33),new THREE.Vector3(41,.2,-35),.023,mats.dark);
 return root;
}
