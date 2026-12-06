import { chromaMaterial, fitVideoPlane } from './VideoCharacter';
import * as THREE from 'three';
import { ASSETS } from '../assets';
import { StaticBatch } from '../district/StaticBatch';
import { prologueMaterials } from './PrologueMaterials';
import { CAMPAIGN_TIMING as T, trainFootageAt } from './CampaignState';

/** Each original clip uses its own synchronized image/audio source; only one can play at a time. */
export class TrainSequence {
  readonly scene = new THREE.Scene();
  readonly video = document.createElement('video');
  readonly fearVideo = document.createElement('video');
  private singingMesh:THREE.Mesh;private fearMesh:THREE.Mesh;
  private frightened=false;private wantsPlayback=false;private starting:HTMLVideoElement|null=null;
  get activeVideo(){return this.frightened?this.fearVideo:this.video;}
  readonly root = new THREE.Group();
  private fog = new THREE.Group();
  private laser = new THREE.Group();
  private impact = new THREE.Group();
  private light = new THREE.PointLight('#b5c6ad', 9, 12, 2);
  private flash = new THREE.PointLight('#a8e0b3', 0, 8, 2);
  private cup: THREE.Mesh;
  private hangingLamp: THREE.Mesh;
  private texture: THREE.VideoTexture;
  private fearTexture:THREE.VideoTexture;
  private fogTexture?: THREE.Texture;
  private disposed = false;
  mediaError = '';
  private playing = false;
  readonly ready: Promise<void>;

  constructor() {
    this.scene.background = new THREE.Color('#010403'); this.scene.fog = new THREE.FogExp2('#010403', 0.035);
    this.scene.add(new THREE.HemisphereLight('#a5b9a5', '#263b32', 0.5), this.root, this.fog, this.laser, this.impact, this.light, this.flash);
    this.light.position.set(0, 2.85, 0); this.flash.position.set(-1.3, 1.7, 0.2);
    const m = prologueMaterials(), batch = new StaticBatch(this.root, m);
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: string) => batch.box({ x, y, z, w, h, d, material });
    box(0, -0.1, 0, 3.4, 0.2, 16, 'floor'); box(0, 3.05, 0, 3.4, 0.18, 16, 'ceiling');
    box(1.68, 1.5, 0, 0.16, 3, 16, 'wall');
    // Windowed side: solid strips and separated piers, never an opaque wall over the view.
    box(-1.68, 0.52, 0, 0.16, 1.04, 16, 'wall'); box(-1.68, 2.82, 0, 0.16, 0.36, 16, 'wall');
    for (const z of [-6.6, -3.3, 0, 3.3, 6.6]) {
      for (const dz of [-1.43, 1.43]) box(-1.68, 1.83, z + dz, 0.16, 1.62, 0.66, 'wall');
      box(-1.64, 1.83, z, 0.035, 1.52, 2.15, 'glass');
      for (const y of [1.06, 2.6]) box(-1.57, y, z, 0.17, 0.08, 2.27, 'metal');
      for (const dz of [-1.1, 1.1]) box(-1.57, 1.83, z + dz, 0.17, 1.6, 0.07, 'metal');
      box(-1.52, 1.05, z, 0.3, 0.055, 2.4, 'wood');
      // Gathered curtain folds leave the view unobscured.
      for (const dz of [-0.99, 0.99]) for (let fold = 0; fold < 4; fold++) box(-1.47 + fold % 2 * 0.035, 1.85, z + dz + fold * 0.032, 0.07, 1.4, 0.06, 'curtain');
      box(-1.3, 0.78, z, 0.65, 0.07, 0.72, 'wood'); box(-1.3, 0.39, z, 0.06, 0.78, 0.06, 'metal');
    }
    for (const z of [-7.9, 7.9]) box(0, 1.5, z, 3.4, 3, 0.16, 'wall');
    // Open bays with transverse lower/upper bunks, plus longitudinal side berths across the aisle.
    for (const z of [-4.9, -1.55, 1.55, 4.9]) {
      for (const y of [0.47, 2.08]) {
        box(-0.48, y, z, 2.14, 0.12, 0.75, 'wood'); box(-0.48, y + 0.11, z, 2.08, 0.14, 0.70, 'cloth');
        box(-1.20, y + 0.22, z, 0.43, 0.12, 0.57, 'paper');
        for (const end of [-1.50, 0.55]) box(end, y - 0.12, z, 0.05, 0.3, 0.7, 'metal');
        box(1.28, y, z, 0.68, 0.12, 2.35, 'wood'); box(1.28, y + 0.10, z, 0.64, 0.12, 2.25, 'cloth');
      }
      box(0.65, 1.45, z + 0.47, 0.065, 2.8, 0.065, 'metal');
      for (let y = 0.6; y < 2; y += 0.35) box(0.65, y, z + 0.18, 0.06, 0.04, 0.5, 'metal');
      box(-0.55, 2.65, z, 2.15, 0.045, 0.65, 'metal');
      for (let u = -1.4; u < 0.5; u += 0.2) box(u, 2.69, z, 0.035, 0.05, 0.62, 'wood');
    }
    // Low partitions, berth backs, heaters, coat hooks and luggage make this a carriage, not a box.
    for (const z of [-2.1, 2.1, -5.5, 5.5]) {
      box(-0.54, 1.35, z, 2.25, 2.7, 0.09, 'wall');
      for (const x of [-1, 0.1]) box(x, 1.8, z - 0.075, 0.04, 0.12, 0.09, 'metal');
    }
    for (let z = -6; z <= 6; z += 0.3) box(-1.5, 0.35, z, 0.11, 0.35, 0.07, 'metal');
    for (const z of [-6.6, 0, 6.6]) box(0.1, 2.94, z, 0.55, 0.06, 0.75, 'lamp');
    box(-1.15, 0.85, 0.2, 0.2, 0.08, 0.24, 'paper');
    batch.flush();
    this.cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.15, 12), m.metal); this.cup.position.set(-1.23, 0.89, -0.12); this.root.add(this.cup);
    this.hangingLamp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 0.55), m.lamp); this.hangingLamp.position.set(0.2, 2.90, 0); this.root.add(this.hangingLamp);
    this.video.src = ASSETS.druun; this.video.preload = 'auto'; this.video.loop = true; this.video.playsInline = true; this.video.muted = false;
    this.texture = new THREE.VideoTexture(this.video); this.texture.colorSpace = THREE.SRGBColorSpace;
    const material = chromaMaterial(this.texture);
    const druun = new THREE.Mesh(new THREE.PlaneGeometry(2.60, 2.60 * 576 / 1024), material);
    this.video.addEventListener('loadedmetadata',()=>fitVideoPlane(druun,this.video.videoWidth,this.video.videoHeight));
    this.singingMesh=druun;
    druun.name = 'Druun / original synchronized chroma-key MP4'; druun.position.set(-0.43, 1.36, -1.48); druun.rotation.y = 0.27; this.root.add(druun);
    this.fearVideo.src=ASSETS.druunFear;this.fearVideo.preload='auto';this.fearVideo.playsInline=true;this.fearVideo.muted=false;this.fearVideo.loop=false;
    this.fearTexture=new THREE.VideoTexture(this.fearVideo);this.fearTexture.colorSpace=THREE.SRGBColorSpace;
    // The portrait source has large intentional green margins. Register its visible torso to the same berth,
    // keeping all source pixels/UVs and its true aspect, rather than stretching it over the landscape plane.
    this.fearMesh=new THREE.Mesh(new THREE.PlaneGeometry(3.9*576/1024,3.9),chromaMaterial(this.fearTexture));
    this.fearMesh.name='Druun / original frightened MP4';this.fearMesh.position.set(-.64,1.19,-1.48);this.fearMesh.rotation.y=.27;this.fearMesh.visible=false;this.root.add(this.fearMesh);
    this.fearVideo.addEventListener('loadedmetadata',()=>fitVideoPlane(this.fearMesh as THREE.Mesh<THREE.PlaneGeometry>,this.fearVideo.videoWidth,this.fearVideo.videoHeight));
    this.fog.visible = false; this.laser.visible = false; this.impact.visible = false;
    this.ready = new THREE.TextureLoader().loadAsync(ASSETS.fog).then(texture => {
      if (this.disposed) { texture.dispose(); return; }
      this.fogTexture = texture; texture.colorSpace = THREE.SRGBColorSpace;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.7 * 939 / 1280, 2.7), new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide }));
      plane.rotation.y = Math.PI / 2; this.fog.position.set(-4.1, 2.0, 0.05); this.fog.add(plane);
      // Eye positions are registered against the original face image, not a redesigned character.
      for (const z of [-0.34, 0.34]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#d4f7df' }));
        eye.position.set(-4.06, 2.45, z + 0.05); this.laser.add(eye);
        const start = eye.position.clone(), end = new THREE.Vector3(-1.5, 1.75, 0.05), delta = end.clone().sub(start);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, delta.length(), 8), new THREE.MeshBasicMaterial({ color: '#b7f3c7', transparent: true, opacity: 0.9 }));
        beam.position.copy(start).add(end).multiplyScalar(0.5); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); this.laser.add(beam);
      }
      for (let i = 0; i < 12; i++) {
        const spark = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.18 + i % 3 * 0.08), new THREE.MeshBasicMaterial({ color: '#d8e7bc' }));
        spark.position.set(-1.48 + i * 0.035, 1.75 + Math.sin(i * 2) * 0.25, 0.05 + Math.cos(i * 2) * 0.26); spark.rotation.set(i, i * 2, i * 0.7); this.impact.add(spark);
      }
    });
  }
  private selectFootage(elapsed:number){
    const frightened=trainFootageAt(elapsed)==='fear';if(frightened===this.frightened)return false;
    this.video.pause();this.fearVideo.pause();this.playing=false;this.frightened=frightened;
    this.singingMesh.visible=!frightened;this.fearMesh.visible=frightened;return true;
  }
  async play(elapsed: number) {
    if (this.disposed || elapsed >= T.crash) return;
    this.wantsPlayback=true;this.selectFootage(elapsed);const video=this.activeVideo;
    if(this.starting===video)return;this.starting=video;
    try {
      if(!this.playing){const offset=Math.max(0,this.frightened?elapsed-T.fog:elapsed);video.currentTime=Number.isFinite(video.duration)&&video.duration>0?(this.frightened?Math.min(offset,video.duration-.04):offset%video.duration):offset;}
      await video.play();
      if(this.disposed||!this.wantsPlayback||video!==this.activeVideo){video.pause();return;}
      this.playing=true;this.mediaError='';
    } catch(error) {
      if(this.wantsPlayback&&video===this.activeVideo&&!(error instanceof DOMException&&error.name==='AbortError')){this.playing=false;this.mediaError='Video/audio playback blocked · click Resume to retry';}
    } finally {if(this.starting===video)this.starting=null;}
  }
  pause() { this.wantsPlayback=false;this.video.pause();this.fearVideo.pause();this.playing=false; }
  get canAdvance() { const video=this.activeVideo;return video.readyState>=2&&!video.paused&&!this.mediaError; }
  update(t: number, camera: THREE.PerspectiveCamera, reducedMotion: boolean) {
    const hit = t >= T.laser, crashing = t >= T.crash;
    if(this.selectFootage(t)&&this.wantsPlayback&&!crashing)void this.play(t);
    this.fog.visible = t >= T.fog; this.laser.visible = hit && t < T.crash; this.impact.visible = hit && t < T.crash + 0.9;
    if (crashing) this.pause();
    const shake = crashing ? Math.min(1, (t - T.crash) / 2) * (reducedMotion ? 0.035 : 0.15) : hit ? 0.075 : 0.002;
    camera.position.set(0.45 + Math.sin(t * 31) * shake, 1.28 + Math.sin(t * 43) * shake * 0.5, 1.23 + Math.cos(t * 27) * shake * 0.4);
    camera.rotation.set(-0.025 + Math.sin(t * 29) * shake * 0.3, 0.84 + Math.sin(t * 0.45) * 0.015 + Math.cos(t * 37) * shake * 0.3, Math.sin(t * 24) * shake * 0.3 + (crashing ? Math.min(0.18, (t - T.crash) * 0.045) : 0));
    this.light.intensity = hit ? (Math.sin(t * 59) > -0.1 ? 5 : 0.2) : 9;
    if (t >= T.blackout) this.light.intensity = 0;
    this.flash.intensity = hit && t < T.crash ? 18 * (0.7 + Math.sin(t * 53) * 0.3) : 0;
    this.cup.position.x = -1.23 + (crashing ? Math.min(0.7, (t - T.crash) * 0.3) : 0);
    this.cup.position.y = crashing ? Math.max(0.08, 0.89 - (t - T.crash) * 0.6) : 0.89; this.cup.rotation.z = crashing ? t * 2 : 0;
    this.hangingLamp.rotation.z = Math.sin(t * 17) * shake * 2;
  }
  dispose() { this.disposed = true; this.pause(); for(const video of [this.video,this.fearVideo]){video.removeAttribute('src');video.load();}this.texture.dispose();this.fearTexture.dispose(); this.fogTexture?.dispose(); }
}
