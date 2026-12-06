import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { DESTINATIONS } from './CampaignState';
import { Elevator } from './Elevator';
import { prologueMaterials } from './PrologueMaterials';

/** Physical annex landings at the six real corridor floors. Ground passage remains open outside. */
export class ArrivalLifts {
  readonly cabins = new Map<string, Elevator>();
  constructor(scene: THREE.Scene, world: CollisionWorld) {
    const materials = prologueMaterials();
    for (const d of DESTINATIONS) {
      const cabin = new Elevator(scene, world, d.x, d.y, d.z - 1.65, String(d.floor), materials, d.floor === 1);
      cabin.root.name = `Murino arrival lift / ${d.id}`; cabin.setOpen(1); this.cabins.set(d.id, cabin);
    }
  }
}
