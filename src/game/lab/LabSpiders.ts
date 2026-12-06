import * as THREE from "three";
import { CollisionWorld } from "../collision";
import { CollisionNavigator } from "../campaign/CollisionNavigator";
import { LabModels } from "./LabModels";
import {
  hasLab,
  labFlag,
  type LabSave,
  type SpiderKind,
  type SpiderSave,
} from "./LabState";
import {
  createSpiderAnatomy,
  poseSpider,
  spiderRootHeight,
} from "./LabSpiderVisuals";
import { VENTS } from "./LabLayout";
export const SPIDER_STATS = {
  sample: { hp: 20, damage: 8, speed: 2.2, radius: 0.32 },
  jumper: { hp: 60, damage: 20, speed: 1.8, radius: 0.5 },
  guardian: { hp: 400, damage: 25, speed: 1.35, radius: 1.4 },
};
export const SPIDER_GROUPS: Record<
  string,
  { vent: string; kind: SpiderKind; count: number }[]
> = {
  first: [{ vent: "first", kind: "sample", count: 4 }],
  station: [
    { vent: "station", kind: "sample", count: 3 },
    { vent: "station", kind: "jumper", count: 1 },
  ],
  insect: [{ vent: "insect", kind: "sample", count: 3 }],
  insect2: [{ vent: "insect2", kind: "jumper", count: 2 }],
  a: [{ vent: "a", kind: "sample", count: 3 }],
  c: [{ vent: "c", kind: "jumper", count: 2 }],
  guardian: [
    { vent: "arenaL", kind: "sample", count: 3 },
    { vent: "arenaR", kind: "sample", count: 3 },
  ],
  warm1: [{ vent: "hangarL", kind: "sample", count: 4 }],
  warm2: [
    { vent: "hangarR", kind: "sample", count: 3 },
    { vent: "hangarL", kind: "jumper", count: 2 },
  ],
  warm3: [
    { vent: "hangarR", kind: "jumper", count: 3 },
    { vent: "hangarL", kind: "sample", count: 5 },
  ],
};
interface InstancePart {
  mesh: THREE.InstancedMesh;
  items: { part: THREE.Mesh; index: number; leg: number; side: number }[];
}
/** Articulated instanced anatomy: unique silhouettes and leg rigs per species, shared geometry/materials. */
export class LabSpiders {
  private pools = new Map<
    SpiderKind,
    { root: THREE.Group; parts: InstancePart[] }
  >();
  private navs = new Map<string, CollisionNavigator>();
  private elapsed = 0;
  private poses = new Map<
    string,
    {
      x: number;
      z: number;
      clock: number;
      phase: number;
      speed: number;
      yaw: number;
      roll: number;
      hp: number;
      reaction: number;
    }
  >();
  private telegraphs: THREE.Mesh[] = [];
  constructor(
    readonly scene: THREE.Scene,
    readonly world: CollisionWorld,
    readonly m: LabModels,
    readonly s: LabSave,
    readonly damage: (n: number) => void,
    readonly slow: () => void,
    readonly sound: (type: string, x: number, z: number) => void,
  ) {
    for (const kind of ["sample", "jumper", "guardian"] as SpiderKind[]) {
      const root = createSpiderAnatomy(m, kind);
      root.updateMatrixWorld(true);
      const bins = new Map<
        string,
        { part: THREE.Mesh; index: number; leg: number; side: number }[]
      >();
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const leg = o.parent?.name.startsWith("leg")
          ? Number(o.parent.name.slice(3))
          : -1;
        const key = o.geometry.uuid + (o.material as THREE.Material).uuid;
        const items = bins.get(key) ?? [];
        items.push({
          part: o,
          index: items.length,
          leg,
          side: o.parent!.position.x < 0 ? -1 : 1,
        });
        bins.set(key, items);
      });
      const parts: InstancePart[] = [];
      for (const items of bins.values()) {
        const first = items[0].part,
          mesh = new THREE.InstancedMesh(
            first.geometry,
            first.material,
            items.length * 12,
          );
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.name = `${kind} anatomy pool`;
        scene.add(mesh);
        parts.push({ mesh, items });
      }
      this.pools.set(kind, { root, parts });
    }
    if (!s.enemies.length) {
      for (const [group, batches] of Object.entries(SPIDER_GROUPS))
        for (const batch of batches) {
          const [x, z] = VENTS[batch.vent];
          for (let i = 0; i < batch.count; i++)
            s.enemies.push({
              id: `${group}-${batch.kind}-${s.enemies.length}`,
              kind: batch.kind,
              hp: SPIDER_STATS[batch.kind].hp,
              x,
              y: 0,
              z: z - 0.2,
              mode: "dormant",
              time: 0,
              origin: [x, z],
              aim: [x, z],
              phase2: false,
              group,
            });
        }
      s.enemies.push({
        id: "guardian",
        kind: "guardian",
        hp: 400,
        x: 0,
        y: 0,
        z: -151,
        mode: "sleep",
        time: 0,
        origin: [0, -151],
        aim: [0, -151],
        phase2: false,
        group: "boss",
      });
    }
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1, 32),
        new THREE.MeshBasicMaterial({
          color: 0xe85a24,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      this.telegraphs.push(mesh);
    }
    this.render();
  }
  get active() {
    return this.s.enemies.filter(
      (e) =>
        e.hp > 0 &&
        !["dormant", "queued", "sleep", "hibernate"].includes(e.mode),
    );
  }
  groupAlive(group: string) {
    return this.s.enemies.some((e) => e.group === group && e.hp > 0);
  }
  activate(group: string) {
    if (!labFlag(this.s, "spawn-" + group)) return;
    for (const e of this.s.enemies.filter((e) => e.group === group && e.hp > 0))
      e.mode = "queued";
  }
  resetWave(group: string) {
    for (const e of this.s.enemies.filter((e) => e.group.startsWith("warm"))) {
      e.hp = SPIDER_STATS[e.kind].hp;
      e.x = e.origin[0];
      e.z = e.origin[1] - 0.2;
      e.y = 0;
      e.mode = e.group === group ? "queued" : "dormant";
      e.time = 0;
    }
    this.s.flags = this.s.flags.filter((f) => !f.startsWith("spawn-warm"));
    labFlag(this.s, "spawn-" + group);
  }
  hit(e: SpiderSave, damage: number, charged = false) {
    if (e.hp <= 0 || ["sleep", "dormant", "queued", "emerge"].includes(e.mode))
      return false;
    const full = e.kind !== "guardian" || e.mode === "exposed";
    e.hp = Math.max(0, e.hp - damage * (full ? 1 : charged ? 0.25 : 0.5));
    this.sound("hit", e.x, e.z);
    if (e.hp === 0) {
      e.mode = "dead";
      e.time = 0;
      if (e.kind === "guardian") labFlag(this.s, "guardian-dead");
    } else if (e.kind !== "guardian") {
      e.mode = "stagger";
      e.time = 0.23;
    }
    return true;
  }
  update(dt: number, player: THREE.Vector3, enabled: boolean) {
    if (!enabled) {
      this.render();
      return;
    }
    this.elapsed += dt;
    for (const e of this.s.enemies) {
      const far = Math.hypot(e.x - player.x, e.z - player.z) > 34;
      if (
        e.hp > 0 &&
        far &&
        !["dormant", "queued", "sleep", "hibernate", "emerge"].includes(e.mode)
      )
        e.mode = "hibernate";
    }
    let n = this.active.length;
    for (const e of this.s.enemies)
      if (
        e.mode === "hibernate" &&
        Math.hypot(e.x - player.x, e.z - player.z) < 30 &&
        n < 12
      ) {
        e.mode = "chase";
        e.time = 1;
        n++;
      }
    for (const e of this.s.enemies) {
      if (e.hp <= 0) {
        e.time += dt;
        continue;
      }
      if (e.mode === "queued" && n < 12) {
        e.mode = "emerge";
        e.time = 2 + (n % 3) * 0.18;
        this.sound("vent", e.x, e.z);
        n++;
      }
      if (
        e.mode === "sleep" ||
        e.mode === "dormant" ||
        e.mode === "queued" ||
        e.mode === "hibernate"
      )
        continue;
      // Older checkpoints could wake halfway out of a vent as "chase". Resume the
      // same physical emergence at its saved position instead of leaving it inside the duct.
      if (
        e.kind !== "guardian" &&
        e.mode === "chase" &&
        e.y > 0.01 &&
        Math.hypot(e.x - e.origin[0], e.z - e.origin[1]) < 0.8
      ) {
        e.mode = "emerge";
        e.time = THREE.MathUtils.clamp(
          (1 - (e.z - e.origin[1]) / 1.4) * 2,
          0.1,
          2,
        );
      }
      const stats = SPIDER_STATS[e.kind],
        dist = Math.hypot(e.x - player.x, e.z - player.z),
        los = this.world.hasLineOfSight(
          { x: e.x, y: 0.65, z: e.z },
          { x: player.x, y: 0.9, z: player.z },
        );
      e.time -= dt;
      if (e.mode === "emerge") {
        const progress = THREE.MathUtils.clamp(1 - e.time / 2, 0, 1);
        // Crawl out of the raised plenum, then drop onto the same clear landing
        // footprint used by existing saves/waves. Do not spawn at floor level.
        e.x = e.origin[0];
        e.y = 2.2 * (1 - progress * progress);
        e.z = e.origin[1] + progress * 1.4;
        if (e.time <= 0) {
          e.y = 0;
          e.mode = "chase";
          e.time = 1;
        }
        continue;
      }
      if (e.kind === "guardian" && e.hp <= 200 && !e.phase2) {
        e.phase2 = true;
        e.mode = e.y > 0 ? "land" : "roar";
        e.time = e.y > 0 ? 1 : 2;
        this.activate("guardian");
        this.sound("roar", e.x, e.z);
      }
      if (e.mode === "stagger" || e.mode === "rest" || e.mode === "roar") {
        if (e.time <= 0) {
          e.mode = "chase";
          e.time = 0.8;
        }
        continue;
      }
      if (e.mode === "jump-warn") {
        if (e.time <= 0) {
          e.mode = "jump";
          e.time = 0.7;
          e.aim = [player.x, player.z];
          this.sound("jump", e.x, e.z);
        }
        continue;
      }
      if (e.mode === "jump") {
        const dx = e.aim[0] - e.x,
          dz = e.aim[1] - e.z,
          delta = Math.hypot(dx, dz),
          p = {
            position: { x: e.x, y: 0, z: e.z },
            radius: stats.radius,
            height: 0.65,
            grounded: true,
          };
        this.world.move(
          p,
          (dx / (delta || 1)) * Math.min(delta, 8 * dt),
          0,
          (dz / (delta || 1)) * Math.min(delta, 8 * dt),
        );
        e.x = p.position.x;
        e.z = p.position.z;
        e.y = Math.sin(Math.max(0, 1 - e.time / 0.7) * Math.PI) * 1.2;
        if (e.time <= 0) {
          if (dist < 1.2 && los) this.damage(20);
          e.y = 0;
          e.mode = "rest";
          e.time = 1.4;
        }
        continue;
      }
      if (e.mode === "ceiling-warn") {
        if (e.time <= 0) {
          e.mode = "ceiling";
          e.time = 1.3;
          this.sound("jump", e.x, e.z);
        }
        continue;
      }
      if (e.mode === "ceiling") {
        e.y = 3.2 * Math.sin((Math.min(1, (1.3 - e.time) / 1.3) * Math.PI) / 2);
        if (e.time <= 0) {
          e.mode = "exposed";
          e.time = 3.5;
          e.y = 3.2;
        }
        continue;
      }
      if (e.mode === "exposed") {
        const x = e.x + Math.sin(this.elapsed * 0.8) * dt * 0.65;
        if (this.world.canStand({ x, y: 0, z: e.z }, 1.4, 2)) e.x = x;
        if (e.time <= 0) {
          e.mode = "land";
          e.time = 1;
        }
        continue;
      }
      if (e.mode === "land") {
        e.y = 3.2 * Math.max(0, e.time);
        if (e.time <= 0) {
          e.y = 0;
          e.mode = "rest";
          e.time = 1.2;
        }
        continue;
      }
      if (e.mode === "swipe-warn") {
        if (e.time <= 0) {
          if (dist < 3.4 && los) this.damage(25);
          e.mode = "rest";
          e.time = 1.5;
        }
        continue;
      }
      if (e.mode === "spit-warn") {
        if (e.time <= 0) {
          if (los && Math.hypot(e.aim[0] - player.x, e.aim[1] - player.z) < 1.6)
            this.slow();
          e.mode = "rest";
          e.time = 1.5;
          this.sound("spit", e.x, e.z);
        }
        continue;
      }
      if (e.kind === "guardian" && e.time <= 0) {
        e.mode =
          dist < 3.5
            ? "swipe-warn"
            : Math.floor(this.elapsed / 5) % 2
              ? "spit-warn"
              : "ceiling-warn";
        e.time = e.mode === "swipe-warn" ? 0.9 : 1.1;
        e.aim = [player.x, player.z];
        this.sound("warn", e.x, e.z);
        continue;
      }
      if (e.kind === "jumper" && dist < 7 && dist > 1.1 && los && e.time <= 0) {
        e.mode = "jump-warn";
        e.time = 0.6;
        this.sound("warn", e.x, e.z);
        continue;
      }
      if (e.kind === "sample" && dist < 1.15 && los) {
        if (e.time <= 0) {
          this.damage(8);
          e.time = 1;
          this.sound("bite", e.x, e.z);
        }
        continue;
      }
      if (dist > stats.radius + 0.65 && dist < 25) {
        let nav = this.navs.get(e.id);
        if (!nav) {
          nav = new CollisionNavigator(
            this.world,
            stats.radius,
            e.kind === "guardian" ? 2 : 0.6,
          );
          this.navs.set(e.id, nav);
        }
        const v = new THREE.Vector3(e.x, 0, e.z);
        nav.move(v, player, stats.speed, dt);
        e.x = v.x;
        e.z = v.z;
      }
    }
    this.render(player);
  }
  render(player?: THREE.Vector3) {
    this.telegraphs.forEach((t) => (t.visible = false));
    this.active
      .filter((e) => e.mode.includes("warn") || e.mode === "exposed")
      .slice(0, 12)
      .forEach((e, i) => {
        const mesh = this.telegraphs[i];
        mesh.visible = true;
        mesh.position.set(
          e.mode === "spit-warn" ? e.aim[0] : e.x,
          0.025,
          e.mode === "spit-warn" ? e.aim[1] : e.z,
        );
        mesh.scale.setScalar(
          e.kind === "guardian" ? (e.mode === "spit-warn" ? 1.6 : 3.4) : 1.1,
        );
        (mesh.material as THREE.MeshBasicMaterial).color.set(
          e.mode === "exposed" ? 0xc0ff47 : 0xe85a24,
        );
      });
    const visible = new Set(
      this.s.enemies
        .filter(
          (e) =>
            (e.hp > 0 &&
              !["dormant", "queued", "hibernate"].includes(e.mode)) ||
            (e.hp <= 0 && e.time < 2),
        )
        .sort(
          (a, b) =>
            Number(b.hp > 0) - Number(a.hp > 0) ||
            (player
              ? Math.hypot(a.x - player.x, a.z - player.z) -
                Math.hypot(b.x - player.x, b.z - player.z)
              : 0),
        )
        .slice(0, 12)
        .map((e) => e.id),
    );
    for (const [kind, pool] of this.pools) {
      const enemies = this.s.enemies
        .filter(
          (e) =>
            visible.has(e.id) &&
            e.kind === kind &&
            ((e.hp > 0 &&
              !["dormant", "queued", "hibernate"].includes(e.mode)) ||
              (e.hp <= 0 && e.time < 2)),
        )
        .slice(0, 12);
      for (const batch of pool.parts)
        batch.mesh.count = enemies.length * batch.items.length;
      enemies.forEach((e, i) => {
        let p = this.poses.get(e.id);
        if (!p) {
          p = {
            x: e.x,
            z: e.z,
            clock: this.elapsed,
            phase: 0,
            speed: 0,
            yaw: 0,
            roll: 0,
            hp: e.hp,
            reaction: 0,
          };
          this.poses.set(e.id, p);
        }
        const dt = Math.max(0, this.elapsed - p.clock),
          distance = Math.hypot(e.x - p.x, e.z - p.z);
        const moving = distance > 0.0001 && distance < 3;
        if (dt > 0) {
          p.speed = THREE.MathUtils.damp(
            p.speed,
            moving ? distance / dt : 0,
            12,
            dt,
          );
          p.phase +=
            (distance /
              (kind === "guardian" ? 1.45 : kind === "jumper" ? 0.65 : 0.38)) *
            Math.PI *
            2;
          const target = moving
            ? Math.atan2(e.x - p.x, e.z - p.z)
            : player
              ? Math.atan2(player.x - e.x, player.z - e.z)
              : p.yaw;
          p.yaw +=
            Math.atan2(Math.sin(target - p.yaw), Math.cos(target - p.yaw)) *
            (1 - Math.exp(-dt * 9));
          p.roll = THREE.MathUtils.damp(
            p.roll,
            e.kind === "guardian"
              ? Math.PI * THREE.MathUtils.clamp(e.y / 3.2, 0, 1)
              : 0,
            4,
            dt,
          );
          p.reaction = Math.max(0, p.reaction - dt * 3);
        }
        if (e.hp < p.hp) p.reaction = 1;
        p.hp = e.hp;
        p.x = e.x;
        p.z = e.z;
        p.clock = this.elapsed;
        poseSpider(pool.root, e, {
          phase: p.phase,
          speed: p.speed,
          time: this.elapsed,
          reaction: p.reaction,
        });
        const dying =
          e.hp <= 0 ? THREE.MathUtils.smoothstep(e.time, 0, 0.85) : 0;
        const root = new THREE.Matrix4().compose(
          new THREE.Vector3(e.x, spiderRootHeight(e) * (1 - dying), e.z),
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(dying * 0.35, p.yaw, p.roll + dying * 1.45),
          ),
          new THREE.Vector3(1, 1, 1).multiplyScalar(
            e.hp <= 0
              ? 1 - THREE.MathUtils.smoothstep(e.time, 1.3, 2) * 0.98
              : 1,
          ),
        );
        for (const batch of pool.parts)
          for (let j = 0; j < batch.items.length; j++)
            batch.mesh.setMatrixAt(
              i * batch.items.length + j,
              root.clone().multiply(batch.items[j].part.matrixWorld),
            );
      });
      for (const batch of pool.parts)
        batch.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
