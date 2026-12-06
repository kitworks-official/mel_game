import {CHASM} from './RavineGeometry';
import * as THREE from 'three';
export interface SurfaceRect {minX:number;maxX:number;minZ:number;maxZ:number}
export const FOREST_BOUNDS={minX:-125,maxX:125,minZ:-140,maxZ:82};
export const FLOOR_CUTOUTS:SurfaceRect[]=[{minX:-7.2,maxX:7.2,minZ:-7.2,maxZ:7.2},{minX:-30.6,maxX:-21.4,minZ:-14.1,maxZ:-5.9}];
type P={x:number;z:number};
function clip(poly:P[],axis:'x'|'z',value:number,greater:boolean){const out:P[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],inside=(p:P)=>greater?p[axis]>=value:p[axis]<=value;const aa=inside(a),bb=inside(b);if(aa)out.push(a);if(aa!==bb){const t=(value-a[axis])/(b[axis]-a[axis]);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}}return out;}
/** Exact polygon subtraction. The remainder is disjoint, so paths never compete with building floors. */
export function subtractSurface(poly:P[],r:SurfaceRect){let rest=poly;const parts:P[][]=[];for(const [axis,value,greater]of [['x',r.minX,false],['x',r.maxX,true],['z',r.minZ,false],['z',r.maxZ,true]] as const){const outside=clip(rest,axis,value,greater);if(outside.length>=3)parts.push(outside);rest=clip(rest,axis,value,!greater);if(!rest.length)break;}return parts;}
export function surfaceGeometry(polygons:P[][],y:number,uv:(p:P)=>[number,number]=(p)=>[p.x,p.z]){const vertices:number[]=[],coords:number[]=[];for(const p of polygons)for(let i=1;i<p.length-1;i++){if(Math.abs((p[i].x-p[0].x)*(p[i+1].z-p[0].z)-(p[i].z-p[0].z)*(p[i+1].x-p[0].x))<1e-8)continue;for(const v of [p[0],p[i+1],p[i]]){vertices.push(v.x,y,v.z);coords.push(...uv(v));}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));g.computeVertexNormals();g.computeBoundingSphere();return g;}
export function terrainGeometry(){let pieces:P[][]=[[{x:FOREST_BOUNDS.minX,z:FOREST_BOUNDS.minZ},{x:FOREST_BOUNDS.maxX,z:FOREST_BOUNDS.minZ},{x:FOREST_BOUNDS.maxX,z:FOREST_BOUNDS.maxZ},{x:FOREST_BOUNDS.minX,z:FOREST_BOUNDS.maxZ}]];for(const rect of [...FLOOR_CUTOUTS,CHASM])pieces=pieces.flatMap(p=>subtractSurface(p,rect));return surfaceGeometry(pieces,0);}
function clipEdge(poly:P[],a:P,b:P,inside:boolean){const cross=(p:P)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);const out:P[]=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],u=cross(p),v=cross(q),pi=inside?u>=0:u<=0,qi=inside?v>=0:v<=0;if(pi)out.push(p);if(pi!==qi){const t=u/(u-v);out.push({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t});}}return out;}
function subtractConvex(poly:P[],cut:P[]){let rest=poly;const out:P[][]=[];const area=cut.reduce((v,a,i)=>{const b=cut[(i+1)%cut.length];return v+a.x*b.z-b.x*a.z;},0),c=area>0?cut:[...cut].reverse();for(let i=0;i<c.length&&rest.length;i++){const a=c[i],b=c[(i+1)%c.length],part=clipEdge(rest,a,b,false);if(part.length>=3)out.push(part);rest=clipEdge(rest,a,b,true);}return out;}
export function forestPathGeometry(roads:readonly (readonly (readonly number[])[])[]){
 const vertices:number[]=[],uvs:number[]=[],prior:P[][]=[];
 for(const [a,b]of roads){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(!len)continue;const sx=-dz/len*2.5,sz=dx/len*2.5,rect=[{x:a[0]+sx,z:a[1]+sz},{x:a[0]-sx,z:a[1]-sz},{x:b[0]-sx,z:b[1]-sz},{x:b[0]+sx,z:b[1]+sz}];let ps:P[][]=[rect];
  for(const hole of [...FLOOR_CUTOUTS,CHASM])ps=ps.flatMap(p=>subtractSurface(p,hole));
  for(const cut of prior)ps=ps.flatMap(p=>subtractConvex(p,cut));prior.push(rect);
  const g=surfaceGeometry(ps,.018,p=>[.5+((p.x-a[0])*sx+(p.z-a[1])*sz)/12.5,((p.x-a[0])*dx+(p.z-a[1])*dz)/(len*len)]);vertices.push(...Array.from(g.attributes.position.array));uvs.push(...Array.from(g.attributes.uv.array));g.dispose();
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
