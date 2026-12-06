import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { StaticBatch } from '../district/StaticBatch';
import { DoorSystem } from '../district/DoorSystem';
import { addMapSign } from '../district/InteriorSystem';
import { BillboardSystem } from '../BillboardSystem';
import { ItemSystem } from '../ItemSystem';
import { Inventory } from '../Inventory';
import { ASSETS } from '../assets';
import { FlashlightBattery } from '../FlashlightBattery';
import { CampaignState } from './CampaignState';
import { InteractionTrigger } from './InteractionTrigger';
import { Elevator } from './Elevator';
import { createApartmentLayout, STARTER_POSITIONS } from './ApartmentLayout';
import { prologueMaterials } from './PrologueMaterials';

export class ApartmentScene {
  readonly scene = new THREE.Scene();
  readonly world = new CollisionWorld();
  readonly doors = new DoorSystem(this.scene, this.world);
  readonly billboards = new BillboardSystem(this.scene);
  readonly items: ItemSystem;
  readonly elevator: Elevator;
  readonly ready: Promise<void>;
  readonly equipment = new Map<string, THREE.Group>();
  readonly triggers: InteractionTrigger[] = [];
  liftCalled = false;
  constructor(readonly campaign: CampaignState, battery: FlashlightBattery, inventory: Inventory, private onTrip: () => void) {
    this.scene.background = new THREE.Color('#1f2d27'); this.scene.fog = new THREE.FogExp2('#26352d', 0.023);
    this.scene.add(new THREE.HemisphereLight('#a8b6a6', '#4f604c', 0.78));
    const m = prologueMaterials(), root = new THREE.Group(); root.name = 'Crashed apartment / first playable section'; this.scene.add(root);
    const batch = new StaticBatch(root, m, this.world); createApartmentLayout().forEach(spec => batch.box(spec)); batch.flush();
    for (const [x, z, intensity] of [[-4, -1, 13], [4.4, -1.8, 12], [0, 10, 9]]) {
      const light = new THREE.PointLight('#a7bca8', intensity, 11, 2); light.position.set(x, 2.75, z); this.scene.add(light);
    }
    this.doors.add({ id: 'apt-living', label: 'Комната', x: -3, y: 0, z: 2, width: 1.6, height: 2.5 });
    this.doors.add({ id: 'apt-kitchen', label: 'Кухня', x: 4.2, y: 0, z: 2, width: 1.6, height: 2.5 });
    this.doors.add({ id: 'apt-exit', label: 'Выход из квартиры', x: 0, y: 0, z: 6, width: 1.75, height: 2.5, locked: !campaign.starterComplete || !campaign.state.forest?.intro });
    this.elevator = new Elevator(this.scene, this.world, 0, 0, 14, '—');
    addMapSign(root, 'ЛИФТ', '→', 2.3, 2.3, 13.85, 1, Math.PI);
    for (const x of [-5, 5]) addMapSign(root, 'ЛЕСТНИЦА', 'ПРОХОД ЗАВАЛЕН', x, 2.5, 11.18, 1.3, Math.PI);
    const equipment = (id: 'flashlight' | 'battery', label: string, group: THREE.Group) => {
      group.name = label; this.scene.add(group); this.equipment.set(id, group); group.visible = !campaign.state.flags[id];
      const point = new THREE.Vector3().copy(STARTER_POSITIONS[id]);
      this.triggers.push(new InteractionTrigger(point, `Подобрать · ${label}`, () => {
        if (!campaign.collect(id)) return false;
        if (id === 'flashlight') battery.acquireFlashlight(); else battery.spares++;
        group.visible = false; return true;
      }, () => !campaign.state.flags[id], 2.2, 0.32));
    };
    const torch = new THREE.Group(); torch.position.copy(STARTER_POSITIONS.flashlight); torch.position.y = 0.985;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.30, 12), m.dark); body.rotation.z = Math.PI / 2; torch.add(body);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.064, 0.09, 12), m.metal); head.rotation.z = -Math.PI / 2; head.position.x = 0.18; torch.add(head);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.068, 12), m.glass); lens.rotation.y = Math.PI / 2; lens.position.x = 0.227; torch.add(lens);
    const switchMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.035), m.metal); switchMesh.position.set(0.02, 0.055, 0); torch.add(switchMesh);
    equipment('flashlight', 'Фонарик', torch);
    const cell = new THREE.Group(); cell.position.copy(STARTER_POSITIONS.battery); cell.position.y = 1.06;
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.15, 12), m.metal); cell.add(cylinder);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.082, 12), m.cloth); cell.add(stripe);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 10), m.metal); cap.position.y = 0.08; cell.add(cap);
    equipment('battery', 'Запасная батарейка', cell);
    this.items = new ItemSystem(this.billboards, this.world, inventory, ASSETS.items, [
      { id: 'meat', key: 'apt-meat', position: [STARTER_POSITIONS.meat.x, 0.985, STARTER_POSITIONS.meat.z] },
      { id: 'vkusnost', key: 'apt-vkusnost', position: [STARTER_POSITIONS.vkusnost.x, STARTER_POSITIONS.vkusnost.y, STARTER_POSITIONS.vkusnost.z] },
    ]);
    this.ready = this.items.ready.then(() => this.items.restoreCollected(['meat', 'vkusnost'].filter(id => campaign.state.flags[id as 'meat']).map(id => `apt-${id}`)));
    this.triggers.push(new InteractionTrigger(this.elevator.callButton, 'Вызвать лифт', () => { this.liftCalled = true; return true; }, () => campaign.starterComplete && !!campaign.state.forest?.intro && campaign.state.forest.companion === 'waiting' && !this.liftCalled));
    this.triggers.push(new InteractionTrigger(this.elevator.insideButton, 'Ехать · лифт', () => {
      if (!this.elevator.contains(this.playerPosition)) return false;
      if (campaign.selectForestDestination()) { this.onTrip(); return true; } return false;
    }, () => this.liftCalled && campaign.state.phase === 'apartment' && this.elevator.contains(this.playerPosition)));
  }
  private playerPosition = new THREE.Vector3();
  target(camera: THREE.Camera) { return this.triggers.find(t => t.target(camera, this.world)); }
  update(dt: number, camera: THREE.Camera, player: { x: number; y: number; z: number }) {
    const previousOpen = this.elevator.openness;
    this.playerPosition.copy(player); this.doors.setLocked('apt-exit', !this.campaign.starterComplete || !this.campaign.state.forest?.intro);
    if (this.campaign.state.phase === 'apartment') this.elevator.setOpen(Math.min(1, this.elevator.openness + (this.liftCalled ? dt / 1.2 : 0)));
    const moving = this.doors.update(dt, camera.position); this.billboards.update(camera);
    return moving || previousOpen !== this.elevator.openness;
  }
  dispose() { this.items.dispose(); this.billboards.dispose(); }
}
