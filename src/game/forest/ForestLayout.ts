import {CHASM} from './RavineGeometry';
import {JOURNEY_PATHS,JOURNEY_CLEARINGS,JOURNEY_LANDMARKS} from './ForestJourney';
import {EXTRA_CLEARINGS,EXTRA_PATHS} from './ForestExpansion';
import { addForestVegetation } from './ForestVegetation';
import { addForestDetails } from './ForestModels';
import { ForestPalette } from './ForestMaterials';
import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { StaticBatch } from '../district/StaticBatch';
import { prologueMaterials } from '../campaign/PrologueMaterials';
import {terrainGeometry,forestPathGeometry} from './ForestSurfaces';
import {addBathhouse} from './ForestBathhouse';
import { randomSeed } from '../textures';
export const LANDMARKS = { arrival: [0, 45], rabbit: [4, 27], hammam: [0, 0], shed: [-26, -10], lowland: [-40, -44], tower: [36, -36], freight: [0, -72], cache: [-21, 19], strange: [48, 18], window: [48, -3] } as const;
export const ROADS = [ [[0,45],[4,27]], [[4,27],[0,12]], [[0,12],[0,7]], [[0,12],[-13,9]], [[-13,9],[-26,-4]], [[-26,-4],[-26,-10]], [[-13,9],[-15,-13]], [[-15,-13],[-40,-31]], [[-40,-31],[-40,-44]], [[-40,-44],[-24,-62]], [[-24,-62],[0,-72]], [[0,12],[14,8]], [[14,8],[26,-14]], [[26,-14],[36,-36]], [[36,-36],[23,-59]], [[23,-59],[0,-72]], [[14,8],[48,18]], [[48,18],[48,-3]], [[-13,9],[-15,14]] ] as const;
export function distanceToSegment(x: number, z: number, a: readonly number[], b: readonly number[]) {
  const dx=b[0]-a[0], dz=b[1]-a[1], t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}
export function createForestGeometry(scene: THREE.Scene, world: CollisionWorld) {
  world.groundVoids.push(CHASM);
  const palette = new ForestPalette();
  const m = { ...prologueMaterials(), ground:palette.material('ground',3),path:palette.material('path',2.5),bark:palette.material('bark',1.2) };
  m.tile=palette.material('stone',2);m.wood=palette.material('wood',1.5);m.floor=palette.material('wood',2);m.metal=palette.material('metal',1.2);m.rust=palette.material('rust',1.3);m.dark=palette.material('metal',1.3,'#35443c');m.concrete=palette.material('concrete',2);m.ceiling=palette.material('concrete',2,'#a6ad9b');m.cloth=palette.material('moss',2);
  const root = new THREE.Group();root.name='Forest surface batches';scene.add(root);
  const batch = new StaticBatch(root,m,world);
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,material:string,solid=false,yaw=0) => batch.box({x,y,z,w,h,d,material,solid,yaw});
  const ground=new THREE.Mesh(terrainGeometry(),m.ground);ground.name='Terrain with building footprints removed';root.add(ground);
  for (const x of [-123,123]) box(x,4,-27,2,8,220,'dark',true);
  for (const z of [-138,80]) box(0,4,z,246,8,2,'dark',true);
  // Connected broad paths, not corridor walls. Narrow material strips are framed by vegetation.
  const pathMaterial=m.path.clone();const prior=m.path.onBeforeCompile;
  pathMaterial.transparent=true;pathMaterial.depthWrite=false;
  pathMaterial.onBeforeCompile=(shader,renderer)=>{prior.call(pathMaterial,shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`diffuseColor.a*=smoothstep(0.0,0.16,min(vMapUv.x,1.0-vMapUv.x)+sin(vSurfaceWorld.z*4.0+vSurfaceWorld.x*3.0)*0.025);
#include <alphatest_fragment>`);};pathMaterial.customProgramCacheKey=()=> 'forest-soft-path-v1';
  const paths=new THREE.Mesh(forestPathGeometry([...ROADS,...EXTRA_PATHS,...JOURNEY_PATHS]),pathMaterial);paths.name='Clipped forest paths';scene.add(paths);
  addBathhouse(scene,world,palette);
  for (const x of [-5.6,5.6]) { box(x,.45,0,1.4,.9,9,'tile',true); box(x,.95,0,1.45,.08,9,'concrete'); }
  box(-3,.7,-4.5,1.4,1.4,1.4,'dark',true); box(-3,1.5,-4.5,1.5,.2,1.5,'rust'); box(-3,2.4,-4.7,.28,2.2,.28,'metal');
  box(-3,.65,-3.77,.75,.65,.08,'rust');
  for (const x of [3,4]) { box(x,.55,-4.9,.75,1.1,.75,'metal',true); box(x,1.12,-4.9,.8,.07,.8,'dark'); }
  for (const x of [-4,4]) { box(x,3.2,0,.5,.2,.5,'lamp'); box(x,2.9,0,.045,.5,.045,'metal'); }
  // Shed with lockable physical doorway, shelving, containers and tool silhouettes.
  box(-26,-.04,-10,9,.08,8,'wood'); box(-30.5,1.5,-10,.25,3,8,'wood',true); box(-21.5,1.5,-10,.25,3,8,'wood',true); box(-26,1.5,-14,9,3,.25,'wood',true);
  for (const x of [-29,-23]) box(x,1.5,-6,3,3,.25,'wood',true);
  box(-26,3,-10,9.6,.2,8.6,'rust',true);
  for (const y of [.5,1.2,2]) { box(-29.5,y,-10,1.4,.09,6,'wood',true); for (const z of [-12,-10,-8]) box(-29.5,y+.27,z,.7,.5,.55,'metal'); }
  for (const z of [-12,-11]) box(-23,.5,z,1.2,1,1,'rust',true);
  for (let i=0;i<5;i++) box(-22,1.5,-12+i*.6,.06,.9,.06,'metal');
  // Tower is fallen, not a vertical landmark that can be climbed out of bounds.
  for (const dz of [-1.4,1.4]) for (const dx of [-1.4,1.4]) batch.beam(new THREE.Vector3(30+dx,.4,-42+dz),new THREE.Vector3(44+dx,3.4,-32+dz),.14,'rust');
  for (let i=0;i<6;i++) { const x=30+i*2.8,z=-42+i*2; batch.beam(new THREE.Vector3(x-1.4,.6,z),new THREE.Vector3(x+1.4,3,z+1.5),.1,'metal'); }
  world.addBox(37,1,-32,1.5,2,.12,'cabinet back');for(const side of [-1,1])world.addBox(37+side*.72,1,-31.68,.08,2,.65,'cabinet side');
  // Old freight structure and rails; space around it is a 26m wide combat clearing.
  for (const x of [-2.4,2.4]) { box(x,4,-77,.22,8,.3,'rust',true); box(x,4,-81,.22,8,.3,'metal',true); }
  box(0,8,-79,5.3,.3,5,'rust'); box(0,.08,-76,7,.16,9,'concrete');
  world.addBox(3.8,1,-72,1.2,2,.7,'freight control cabinet');
  // Unsupported window only: no wall, facade, room or building collider.
  for(const x of [46.6,48,49.4])box(x,8,-4.4,.09,2.3,.14,'wood');
  for(const y of [6.85,8,9.15])box(48,y,-4.4,2.9,.09,.14,'wood');
  box(48,8,-4.43,2.7,2.2,.03,'lamp');box(48,8,-4.35,2.7,2.2,.02,'glass');
  const resourceClearings=[...EXTRA_CLEARINGS,...JOURNEY_CLEARINGS,[-21,19],[-11,16],[13,13],[-15,-10],[5,12],[-48,-40],[49,20],[55,12]];
  const random=randomSeed(90817), treePositions: [number,number,number][]=[];const fallen:THREE.Matrix4[]=[];
  for (let i=0;i<3000;i++) {
    const x=random()*240-120,z=random()*211-134;
    const inClearing=Object.values({...LANDMARKS,...JOURNEY_LANDMARKS}).some(([a,b])=>Math.hypot(x-a,z-b)<(a===0&&b===-72?15: a===0&&b===0?12:8));
    if ((x>CHASM.minX-1&&x<CHASM.maxX+1)||(x>58&&x<122&&z<-45&&z>-129)||(x<-69&&x>-98&&z<-4&&z>-32)||inClearing || resourceClearings.some(([a,b])=>Math.hypot(x-a,z-b)<5) || [...ROADS,...EXTRA_PATHS,...JOURNEY_PATHS].some(([a,b])=>distanceToSegment(x,z,a,b)<3.5)) continue;
    const h=9+random()*12; treePositions.push([x,z,h]);
    world.addBox(x,h/2,z,.65,h,.65,'tree trunk');
    if (i%4===0&&![...ROADS,...EXTRA_PATHS,...JOURNEY_PATHS].some(([a,b])=>distanceToSegment(x+1,z+1,a,b)<3)) world.addBox(x+1,.22,z+1,1.4,.44,1.1,'rock');
    if (i%13===0&&![...ROADS,...EXTRA_PATHS,...JOURNEY_PATHS].some(([a,b])=>distanceToSegment(x+1.2,z+1.5,a,b)<4)) { const log=new THREE.Object3D();log.position.set(x+1.2,.29,z+1.5);log.rotation.set(0,.7,Math.PI/2);log.updateMatrix();fallen.push(log.matrix.clone());world.addBox(x+1.2,.29,z+1.5,3,.58,2.4,'fallen log');}
  }
  const logs=new THREE.InstancedMesh(new THREE.CylinderGeometry(.2,.29,3.4,9),[m.bark,m.wood,m.wood],fallen.length);fallen.forEach((matrix,i)=>logs.setMatrixAt(i,matrix));logs.name='Fallen timber / bark and exposed cut ends';logs.computeBoundingSphere();root.add(logs);
  const updateVegetation=addForestVegetation(scene,treePositions,palette);
  const obj=new THREE.Object3D();
  const rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),palette.material('rock',1.5),120),fern=new THREE.InstancedMesh(new THREE.ConeGeometry(.2,.7,4),m.cloth,600);
  let ri=0,fi=0;
  for(let i=0;i<1600&&fi<600;i++){const x=random()*136-68,z=random()*150-90;if(Object.values({...LANDMARKS,...JOURNEY_LANDMARKS}).some(([a,b])=>Math.hypot(x-a,z-b)<8)||[...ROADS,...EXTRA_PATHS,...JOURNEY_PATHS].some(([a,b])=>distanceToSegment(x,z,a,b)<3.5)||resourceClearings.some(([a,b])=>Math.hypot(x-a,z-b)<5))continue;
    if(ri<120&&i%4===0){obj.position.set(x,.25,z);obj.rotation.set(random(),random()*6,.1);obj.scale.set(.5+random(),.4+random()*.3,.5+random());obj.updateMatrix();rocks.setMatrixAt(ri++,obj.matrix);}
    for(let j=0;j<3&&fi<600;j++){obj.position.set(x+j*.13,.15,z+j*.15);obj.rotation.set(random()*.7,random()*6,random()*.7);obj.scale.set(1,1,1);obj.updateMatrix();fern.setMatrixAt(fi++,obj.matrix);}
  }
  rocks.count=ri;fern.count=fi;scene.add(rocks,fern);rocks.computeBoundingSphere();fern.computeBoundingSphere();
  batch.flush(false);
  addForestDetails(scene,palette);
  return { materials:m, palette, updateVegetation, trees:treePositions.length };
}
