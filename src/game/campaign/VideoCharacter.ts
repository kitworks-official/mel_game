import type {DruunFootage} from './DruunFootage';
import {CollisionNavigator} from './CollisionNavigator';
import type {CollisionWorld} from '../collision';
import * as THREE from 'three';
/** Shared chroma shader for original footage, including the train. */
export function chromaMaterial(texture: THREE.VideoTexture) {
  return new THREE.ShaderMaterial({ transparent: false, side: THREE.DoubleSide, depthTest: true, depthWrite: true, alphaToCoverage: true,
    uniforms: { footage: { value: texture } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `uniform sampler2D footage; varying vec2 vUv;
    void main(){vec4 c=texture2D(footage,vUv);float a=1.0-smoothstep(.07,.28,c.g-max(c.r,c.b));if(a<.08)discard;
    c.g=min(c.g,max(c.r,c.b)*1.12);gl_FragColor=vec4(pow(c.rgb,vec3(2.2)),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
}
/** Keep authored height and pivot; source metadata alone determines width. UVs are never cropped. */
export function fitVideoPlane(mesh: THREE.Mesh<THREE.PlaneGeometry>, width: number, height: number) {
  if (!(width > 0 && height > 0)) return;
  const h=mesh.geometry.parameters.height;
  mesh.scale.x=(h*width/height)/mesh.geometry.parameters.width;
  mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
}
/** World camera position is converted to parent space, so translated/rotated parents cannot skew facing. */
export function faceVideoCamera(root:THREE.Object3D,camera:THREE.Camera) {
  const point=camera.getWorldPosition(new THREE.Vector3());
  root.parent?.worldToLocal(point);
  root.rotation.y=Math.atan2(point.x-root.position.x,point.z-root.position.z);
}
export class VideoCharacter {
  readonly root = new THREE.Group();
  readonly videos: HTMLVideoElement[] = [];
  private meshes: THREE.Mesh[] = [];
  private current = -1;
  private starting=new Set<HTMLVideoElement>();
  expressions?:DruunFootage;
  error = '';
  constructor(name: string, clips: { url: string; width: number; height: number; center: number; muted: boolean; loop?:boolean }[]) {
    this.root.name = name;
    for (const c of clips) {
      const v = document.createElement('video'); v.src = c.url; v.loop = c.loop??true; v.playsInline = true; v.preload = 'metadata'; v.muted = c.muted;
      v.addEventListener('error', () => { this.error = `Не удалось загрузить видео: ${name}`; });
      const texture = new THREE.VideoTexture(v); texture.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(c.width, c.height), chromaMaterial(texture)); mesh.position.y = c.center; mesh.visible = false;
      v.addEventListener('loadedmetadata',()=>fitVideoPlane(mesh,v.videoWidth,v.videoHeight));
      this.root.add(mesh); this.videos.push(v); this.meshes.push(mesh);
    }
  }
  update(camera: THREE.Camera, clip: number, active: boolean) {
    faceVideoCamera(this.root,camera);
    clip=this.expressions?.resolve(clip,active)??clip;
    if (this.current !== clip) { this.videos.forEach(v => v.pause()); this.meshes.forEach((m, i) => { m.visible = i === clip; }); this.current = clip; }
    const v = this.videos[clip];
    if (!active || !this.root.visible) v.pause();
    else if (v.paused && !v.ended && !this.starting.has(v)) {
      this.starting.add(v);
      void v.play().then(()=>{if(this.videos[this.current]!==v||!this.root.visible)v.pause();else this.error='';}).catch((cause:unknown)=>{
        // An intentional pause/switch can reject an in-flight play promise; it is not an autoplay failure.
        if (!(cause instanceof DOMException && cause.name==='AbortError')) this.error='Видео заблокировано браузером · Esc → Resume';
      }).finally(()=>this.starting.delete(v));
    }
  }
  pause() { this.videos.forEach(v => v.pause()); }
  dispose() { this.videos.forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); this.meshes.forEach(m => { m.geometry.dispose(); const mat = m.material as THREE.ShaderMaterial; (mat.uniforms.footage.value as THREE.Texture).dispose(); mat.dispose(); }); this.root.removeFromParent(); }
}
/** Distance-based authored route, with explicit cursor to prevent backtracking. */
export class ScriptedPath {
  index = 0;
  private navigator?:CollisionNavigator;
  constructor(readonly points: readonly (readonly number[])[],world?:CollisionWorld,radius=.28,height=1.8) {if(world)this.navigator=new CollisionNavigator(world,radius,height);}
  update(position: THREE.Vector3, speed: number, dt: number) {
    if(this.navigator){const p=this.points[this.index];if(!p)return true;if(this.navigator.move(position,{x:p[0],y:p[1],z:p[2]},speed,dt))this.index++;return this.index>=this.points.length;}
    let remaining = Math.max(0, dt) * speed;
    while (this.index < this.points.length) {
      const p=this.points[this.index], target=new THREE.Vector3(p[0],p[1],p[2]), distance=position.distanceTo(target);
      if (remaining < distance && distance > .001) { position.lerp(target,remaining/distance); return false; }
      position.copy(target); remaining-=distance; this.index++;
    }
    return true;
  }
}
