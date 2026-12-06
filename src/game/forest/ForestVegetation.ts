import * as THREE from 'three';
import { randomSeed } from '../textures';
import { ForestPalette,boughGeometry } from './ForestMaterials';
export function addForestVegetation(scene:THREE.Scene,positions:readonly [number,number,number][],palette:ForestPalette){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d')!,random=randomSeed(304);
 c.strokeStyle='#344d37';c.lineWidth=3;c.beginPath();c.moveTo(120,256);c.lineTo(134,0);c.stroke();
 for(let y=0;y<256;y+=4){for(const side of [-1,1]){c.strokeStyle=y%3?'#56744d':'#2e4732';c.lineWidth=1+random();c.beginPath();c.moveTo(128,y);c.lineTo(128+side*(22+random()*82),y-8-random()*40);c.stroke();}}
 const needles=new THREE.CanvasTexture(canvas);needles.colorSpace=THREE.SRGBColorSpace;needles.wrapS=needles.wrapT=THREE.RepeatWrapping;
 const bark=palette.material('bark',1.2),leaf=new THREE.MeshStandardMaterial({map:needles,alphaTest:.28,side:THREE.DoubleSide,roughness:1,color:'#779174'});
 const records:{trees:readonly [number,number,number][];meshes:{mesh:THREE.InstancedMesh;per:number;matrices:Float32Array}[]}[]=[];
 const o=new THREE.Object3D();
 for(let variant=0;variant<3;variant++){
  const trees=positions.filter((_,i)=>i%3===variant),g=new THREE.CylinderGeometry(.14+variant*.015,.32+variant*.03,1,9,5),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),w=1+Math.sin(a*5+y*12)*.07;p.setXYZ(i,p.getX(i)*w+Math.sin(y*4)*.025,p.getY(i),p.getZ(i)*w);}g.computeVertexNormals();
  const trunk=new THREE.InstancedMesh(g,bark,trees.length),crown=new THREE.InstancedMesh(boughGeometry(variant),leaf,trees.length*2),root=new THREE.InstancedMesh(new THREE.CylinderGeometry(.025,.17,1,6),bark,trees.length*4),branch=new THREE.InstancedMesh(new THREE.CylinderGeometry(.015,.065,1,5),bark,trees.length*3);
  trunk.name=`Bark trunk variation ${variant}`;crown.name=`Needle crown variation ${variant}`;root.name='Exposed tapered roots';
  trees.forEach(([x,z,h],i)=>{
   o.rotation.set(0,i*1.73,0);o.position.set(x,h/2,z);o.scale.setScalar(1);o.scale.y=h;o.updateMatrix();trunk.setMatrixAt(i,o.matrix);
   for(let j=0;j<2;j++){o.position.set(x,h*.48+j*h*.2,z);o.rotation.set(0,i*2.1+j,0);o.scale.set(3.1-j*.85,h*.29,3.1-j*.85);o.updateMatrix();crown.setMatrixAt(i*2+j,o.matrix);}
   for(let j=0;j<4;j++){const a=j*Math.PI/2+i*2.3,dir=new THREE.Vector3(Math.cos(a)*.65,-.22,Math.sin(a)*.65);o.position.set(x+dir.x*.5,.15,z+dir.z*.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());o.scale.set(1,dir.length(),1);o.updateMatrix();root.setMatrixAt(i*4+j,o.matrix);}
   for(let j=0;j<3;j++){const a=i+j*2.1,dir=new THREE.Vector3(Math.cos(a)*1.2,.3,Math.sin(a)*1.2);o.position.set(x+dir.x*.5,h*(.4+j*.1),z+dir.z*.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());o.scale.set(1,dir.length(),1);o.updateMatrix();branch.setMatrixAt(i*3+j,o.matrix);}
  });
  records.push({trees,meshes:[[trunk,1],[crown,2],[root,4],[branch,3]].map(([mesh,per])=>({mesh:mesh as THREE.InstancedMesh,per:per as number,matrices:new Float32Array((mesh as THREE.InstancedMesh).instanceMatrix.array)}))});
  for(const m of [trunk,crown,root,branch]){m.computeBoundingSphere();scene.add(m);}
 }
 let lastX=Infinity,lastZ=Infinity;
 return (camera:THREE.Camera)=>{
  if(Math.hypot(camera.position.x-lastX,camera.position.z-lastZ)<8)return;lastX=camera.position.x;lastZ=camera.position.z;
  for(const record of records){const selected=record.trees.map((p,i)=>({p,i})).filter(({p})=>Math.hypot(p[0]-lastX,p[1]-lastZ)<68);
   for(const {mesh,per,matrices} of record.meshes){let count=0;for(const {i} of selected)for(let n=0;n<per;n++){(mesh.instanceMatrix.array as Float32Array).set(matrices.subarray((i*per+n)*16,(i*per+n+1)*16),count++*16);}mesh.count=count;mesh.instanceMatrix.needsUpdate=true;}
  }
 };

}
