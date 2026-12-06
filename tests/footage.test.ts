import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {chromaMaterial,fitVideoPlane,faceVideoCamera} from '../src/game/campaign/VideoCharacter';
test('chroma is depth-tested cutout, not whole-plane transparent sorting; bounds and UVs remain valid',()=>{
 const m=chromaMaterial(new THREE.Texture() as THREE.VideoTexture);assert.equal(m.depthTest,true);assert.equal(m.depthWrite,true);assert.equal(m.transparent,false);assert.equal(m.side,THREE.DoubleSide);
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.35,1.95));const uv=Array.from(mesh.geometry.attributes.uv.array);fitVideoPlane(mesh,1088,1552);assert.ok(Math.abs(1.35*mesh.scale.x/1.95-1088/1552)<1e-9);assert.deepEqual(Array.from(mesh.geometry.attributes.uv.array),uv);assert.ok(mesh.geometry.boundingSphere);assert.equal(mesh.scale.y,1);
});
test('cylindrical facing is stable through 360 degrees, pitch, distance and parent rotation',()=>{
 const parent=new THREE.Group();parent.position.set(12,0,-5);parent.rotation.y=.7;const root=new THREE.Group();parent.add(root);root.position.set(3,0,2);const camera=new THREE.PerspectiveCamera();
 for(const distance of [2,5,15])for(let angle=0;angle<360;angle+=15)for(const y of [.4,1.64,3]){parent.updateMatrixWorld(true);const p=root.getWorldPosition(new THREE.Vector3());camera.position.set(p.x+Math.sin(angle*Math.PI/180)*distance,y,p.z+Math.cos(angle*Math.PI/180)*distance);faceVideoCamera(root,camera);parent.updateMatrixWorld(true);const normal=new THREE.Vector3(0,0,1).transformDirection(root.matrixWorld);const toward=camera.position.clone().sub(p);toward.y=0;toward.normalize();assert.ok(normal.dot(toward)>.99999);assert.deepEqual(root.scale.toArray(),[1,1,1]);}
});

test('train fear starts exactly with the Fog, not before, and survives checkpoint time selection',async()=>{const {trainFootageAt,CAMPAIGN_TIMING:T}=await import('../src/game/campaign/CampaignState');assert.equal(trainFootageAt(0),'singing');assert.equal(trainFootageAt(T.fog-.001),'singing');assert.equal(trainFootageAt(T.fog),'fear');assert.equal(trainFootageAt(T.fog+2),'fear');assert.equal(trainFootageAt(T.crash),'fear');});
