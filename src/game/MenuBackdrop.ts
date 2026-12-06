import * as THREE from 'three';
import {FOREST_ASSETS} from './assets';
import {addBathhouse} from './forest/ForestBathhouse';
import {ForestPalette} from './forest/ForestMaterials';
import {boxPart} from './forest/ForestModels';
import {CollisionWorld} from './collision';
import {randomSeed} from './textures';

import {menuEventAt} from './MenuPresentation';
export {menuTheme} from './MenuPresentation';

/** Render-only scenes sharing Game's renderer. No actors, AI, audio, triggers or campaign references. */
export class MenuBackdrop {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, .1, 160);
  readonly visitor = new THREE.Group();
  private time = 0;
  private alive = true;
  private palette?: ForestPalette;
  constructor(readonly theme: 'space' | 'hammam') {
    this.scene.add(this.visitor);
    if (theme === 'space') this.space(); else this.hammam();
  }
  private space() {
    this.scene.background = new THREE.Color('#030910');
    this.scene.add(new THREE.HemisphereLight('#a6c6dd', '#111a24', 2.3));
    const light = new THREE.DirectionalLight('#e4dbbc', 3); light.position.set(4, 8, 12); this.scene.add(light);
    const random = randomSeed(317), points = [];
    for (let i = 0; i < 1100; i++) points.push((random()-.5)*140, (random()-.5)*85, -35-random()*60);
    const geometry = new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    this.scene.add(new THREE.Points(geometry,new THREE.PointsMaterial({color:'#b8cbd2',size:.075,sizeAttenuation:true})));
    // Exterior proportions match the existing 16 × 3.4 m prologue carriage. No replacement footage.
    const shell = new THREE.MeshStandardMaterial({color:'#344e50',roughness:.72,metalness:.45});
    const trim = new THREE.MeshStandardMaterial({color:'#a6ab9a',roughness:.6,metalness:.55});
    const dark = new THREE.MeshStandardMaterial({color:'#131e25',roughness:.8});
    const window = new THREE.MeshStandardMaterial({color:'#d6c38a',emissive:'#b09b5e',emissiveIntensity:.6,roughness:.25});
    boxPart(this.visitor,0,0,0,16,2.9,3.4,shell);
    boxPart(this.visitor,0,1.5,0,16.15,.22,3.55,trim);
    boxPart(this.visitor,0,-1.5,0,16.1,.28,3.45,dark);
    for(const z of [-1.71,1.71]){
      boxPart(this.visitor,0,-.65,z,15.6,.08,.025,trim);
      for(let i=0;i<8;i++){
        const x=-6.3+i*1.8;boxPart(this.visitor,x,.35,z,1.28,1.18,.06,trim);
        boxPart(this.visitor,x,.35,z+Math.sign(z)*.04,1.12,1.03,.035,window);
        boxPart(this.visitor,x,.35,z+Math.sign(z)*.07,.035,1.02,.035,dark);
      }
    }
    for(const x of [-5.3,5.3]){boxPart(this.visitor,x,-1.85,0,2,.4,2.5,dark);for(const dx of [-.65,.65])for(const z of [-1.25,1.25]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.18,14),dark);wheel.rotation.x=Math.PI/2;wheel.position.set(x+dx,-1.95,z);this.visitor.add(wheel);
    }}
    for(const x of [-8.25,8.25])boxPart(this.visitor,x,-1.1,0,.5,.18,.22,trim);
    this.camera.position.set(0,4,34);this.camera.lookAt(0,0,0);
  }
  private hammam() {
    this.scene.background=new THREE.Color('#102523');this.scene.fog=new THREE.FogExp2('#102523',.027);
    this.scene.add(new THREE.HemisphereLight('#b3cdc3','#1c261e',2));
    const moon=new THREE.DirectionalLight('#a4c2c8',2);moon.position.set(-4,12,9);this.scene.add(moon);
    this.palette=new ForestPalette();
    // Reuse the actual first-floor bathhouse, with a throwaway build-time collision sink only.
    addBathhouse(this.scene,new CollisionWorld(),this.palette);
    const wood=this.palette.material('wood',1.5),metal=this.palette.material('metal',1),stone=this.palette.material('stone',2);
    for(const x of [-5.6,5.6])boxPart(this.scene,x,.45,0,1.4,.9,9,wood);
    boxPart(this.scene,-3,.7,-4.5,1.4,1.4,1.4,metal);boxPart(this.scene,-3,1.5,-4.5,1.5,.2,1.5,stone);
    const warm=new THREE.PointLight('#e7ae67',45,20,2);warm.position.set(-2,2,3);this.scene.add(warm);
    const floor=new THREE.Mesh(new THREE.CircleGeometry(70,48),this.palette.material('ground',3));floor.rotation.x=-Math.PI/2;floor.position.y=-.12;this.scene.add(floor);
    const random=randomSeed(84),bark=this.palette.material('bark',1.5),foliage=new THREE.MeshStandardMaterial({color:'#203e36',roughness:1});
    for(let i=0;i<38;i++){
      const x=(random()-.5)*68,z=-12-random()*32;
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.38,12,7),bark);trunk.position.set(x,5,z);this.scene.add(trunk);
      for(let j=0;j<3;j++){const crown=new THREE.Mesh(new THREE.ConeGeometry(2.8-j*.5,5,7),foliage);crown.position.set(x,6+j*2,z);this.scene.add(crown);}
    }
    new THREE.TextureLoader().load(FOREST_ASSETS.rabbit,texture=>{
      if(!this.alive){texture.dispose();return;}
      texture.colorSpace=THREE.SRGBColorSpace;
      const rabbit=new THREE.Mesh(new THREE.PlaneGeometry(1.25*texture.image.width/texture.image.height,1.25),new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.1,side:THREE.DoubleSide}));rabbit.position.y=.65;this.visitor.add(rabbit);
    });
    this.camera.position.set(18,7,26);this.camera.lookAt(1,2.4,1);
  }
  update(dt: number, aspect: number, reducedMotion = false) {
    this.time += Math.min(.1,Math.max(0,dt));
    this.camera.aspect=aspect;this.camera.updateProjectionMatrix();
    const event=menuEventAt(this.time,this.theme);this.visitor.visible=!reducedMotion&&event.visible;
    if(this.theme==='space'){
      this.visitor.position.set(-34+event.progress*68,-1+Math.sin(event.progress*Math.PI)*.65,-3);
      this.visitor.rotation.set(.035*Math.sin(this.time*1.1),-.28,.035*Math.sin(this.time*1.8));
    }else{
      this.visitor.position.set(-13+event.progress*26,Math.abs(Math.sin(event.progress*26*7/2.2))*.1,10.8);
      this.visitor.rotation.y=Math.atan2(this.camera.position.x-this.visitor.position.x,this.camera.position.z-this.visitor.position.z);
    }
  }
  dispose() {
    this.alive=false;
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
    this.scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
    for(const m of materials){for(const value of Object.values(m))if(value instanceof THREE.Texture)textures.add(value);m.dispose();}
    geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());this.scene.clear();
  }
}
