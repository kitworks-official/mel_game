import * as THREE from 'three';
import { CollisionWorld, type Collider } from '../collision';
import { StaticBatch } from '../district/StaticBatch';
import { addMapSign } from '../district/InteriorSystem';
import { prologueMaterials } from './PrologueMaterials';

/** Local front at z=0, cabin extends towards +z. Sliding doors remain physical until clear. */
export class Elevator {
  readonly root = new THREE.Group();
  readonly insideButton: THREE.Vector3;
  readonly callButton: THREE.Vector3;
  private leaves: THREE.Mesh[] = [];
  private blockers: Collider[] = [];
  private display?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private displayText = '';
  openness = 0;
  constructor(scene: THREE.Scene, world: CollisionWorld, readonly x: number, readonly y: number, readonly z: number, label: string, materials = prologueMaterials(), backOpen = false, buttons = 3, readonly facing = 0) {
    this.root.position.set(x, y, z); this.root.rotation.y=facing; this.root.name = `Lift cabin ${label}`; scene.add(this.root);
    const batch = new StaticBatch(this.root, materials);
    const box = (px: number, py: number, pz: number, w: number, h: number, d: number, material: string, solid = false) => {
      batch.box({ x: px, y: py, z: pz, w, h, d, material });
      if (solid) {const c=Math.cos(facing),s=Math.sin(facing);world.addBox(x+px*c+pz*s,y+py,z+pz*c-px*s,Math.abs(w*c)+Math.abs(d*s),h,Math.abs(d*c)+Math.abs(w*s),'lift cabin');}
    };
    box(0, -0.06, 1.6, 2.85, 0.12, 3.3, 'tile', true);
    box(0, 2.95, 1.6, 2.85, 0.12, 3.3, 'ceiling', true);
    for (const side of [-1, 1]) { box(side * 1.38, 1.46, 1.6, 0.12, 2.92, 3.3, 'metal', true); box(side * 1.29, 1, 1.8, 0.055, 0.06, 2.3, 'dark'); }
    if (!backOpen) box(0, 1.46, 3.22, 2.85, 2.92, 0.12, 'wall', true);
    else { for (const side of [-1, 1]) box(side * 1.22, 1.46, 3.22, 0.4, 2.92, 0.12, 'metal', true); }
    box(0, 1, 3.13, 2.3, 0.065, 0.06, 'dark');
    for (const side of [-1, 1]) box(side * 1.25, 1.4, 0, 0.26, 2.8, 0.2, 'dark', true);
    box(0, 2.66, 0, 2.3, 0.4, 0.2, 'metal', true); box(0, 2.87, 1.4, 0.65, 0.05, 1.1, 'lamp');
    box(1.22, 1.4, 1.8, 0.05, 0.75, 0.3, 'dark');
    for (let i = 0; i < buttons; i++) box(1.18, 1.57 - i * 0.17, 1.8, 0.045, 0.08, 0.09, 'lamp');
    box(-1.55, 1.24, -0.09, 0.22, 0.3, 0.09, 'metal'); box(-1.55, 1.27, -0.15, 0.09, 0.09, 0.03, 'lamp');
    batch.flush();
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.42, 0.07), materials.metal); leaf.position.set(side * 0.56, 1.21, 0.03);
      leaf.castShadow = leaf.receiveShadow = true; this.root.add(leaf); this.leaves.push(leaf);
      this.blockers.push(world.addBox(x + side * 0.56, y + 1.21, z + 0.03, 1.12, 2.42, 0.07, 'sliding elevator door'));
    }
    addMapSign(this.root, label, 'ЛИФТ', 0, 2.7, -0.13, 0.62, Math.PI);
    addMapSign(this.root, label, 'ЭТАЖ', 0, 2.5, 3.135, 0.6, Math.PI);
    this.display = addMapSign(this.root, label, 'ЭТАЖ', 0, 2.69, 0.14, 0.58); this.displayText = label;
    this.insideButton = new THREE.Vector3(x + 1.15, y + 1.4, z + 1.8);
    this.callButton = new THREE.Vector3(x - 1.55, y + 1.27, z - 0.17);
    for(const button of [this.insideButton,this.callButton])button.sub(new THREE.Vector3(x,y,z)).applyAxisAngle(new THREE.Vector3(0,1,0),facing).add(new THREE.Vector3(x,y,z));
    this.setOpen(0);
  }
  setDisplay(text: string) {
    if (text === this.displayText || !this.display) return;
    this.displayText = text;
    const map = this.display.material.map!, canvas = map.image as HTMLCanvasElement, ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#314346'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#c4d6af'; ctx.textAlign = 'center'; ctx.font = 'bold 115px monospace'; ctx.fillText(text, 256, 151);
    map.needsUpdate = true;
  }
  contains(p: { x: number; y: number; z: number }) {const local=new THREE.Vector3(p.x-this.x,p.y-this.y,p.z-this.z).applyAxisAngle(new THREE.Vector3(0,1,0),-this.facing);return Math.abs(local.x)<1&&local.z>.4&&local.z<2.8&&Math.abs(local.y)<.3;}
  setOpen(amount: number) {
    this.openness = Math.max(0, Math.min(1, amount));
    this.leaves.forEach((leaf, i) => {
      const side = i ? 1 : -1; leaf.position.x = side * (0.56 + this.openness * 1.1);
      const c = this.blockers[i],cs=Math.cos(this.facing),sn=Math.sin(this.facing),px=this.x+leaf.position.x*cs+.03*sn,pz=this.z+.03*cs-leaf.position.x*sn;
      const hw=.56*Math.abs(cs)+.035*Math.abs(sn),hd=.035*Math.abs(cs)+.56*Math.abs(sn);c.min.x=px-hw;c.max.x=px+hw;c.min.z=pz-hd;c.max.z=pz+hd;
      c.enabled = this.openness < 0.99;
    });
  }
}
