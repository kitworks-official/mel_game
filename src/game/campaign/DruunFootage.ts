import * as THREE from "three";
import type { VideoCharacter } from "./VideoCharacter";
import type { AudioManager } from "../AudioManager";
import type { CollisionWorld, Vec3 } from "../collision";
import {
  DruunBehaviour,
  DRUUN_CLIPS,
  type DruunContext,
  type DruunExpression,
} from "./DruunBehaviour";
/** One media owner for companion-only expressions. Silent source tracks never reach the mixer. */
export class DruunFootage {
  readonly behaviour = new DruunBehaviour();
  private context: DruunContext = {
    active: false,
    free: false,
    boarding: false,
    voiceBusy: false,
    danger: false,
    imminent: false,
    nearby: false,
    activity: false,
  };
  private dt = 0;
  private world?: CollisionWorld;
  private camera?: THREE.Camera;
  private previous = new THREE.Vector3();
  private positioned = false;
  private selected = "";
  private disconnects: (() => void)[] = [];
  private connected = false;
  private wrongValves: number[] = [];
  constructor(
    readonly actor: VideoCharacter,
    private audio: AudioManager,
  ) {}
  get subtitle() {
    if (!this.context.active) return null;
    const kind = this.behaviour.moment?.kind;
    const text =
      kind === "afk"
        ? "Алё, блять, сука, ты пёс ебанный!"
        : kind === "cheer"
          ? "Поехали!"
          : kind === "hum"
            ? "Бэм-бэм-бэм…"
            : null;
    return text ? { speaker: "Друн", text, compact: true } : null;
  }
  connect() {
    if (this.connected) return;
    this.connected = true;
    for (const kind of ["hum", "afk", "cheer"] as const)
      this.disconnects.push(
        this.audio.connectMedia(this.actor.videos[DRUUN_CLIPS[kind]], 0.45),
      );
  }
  prepare(
    dt: number,
    context: DruunContext,
    world: CollisionWorld,
    camera: THREE.Camera,
  ) {
    this.dt = dt;
    this.context = context;
    this.world = world;
    this.camera = camera;
  }
  prepareBoarding(
    dt: number,
    active: boolean,
    world: CollisionWorld,
    camera: THREE.Camera,
  ) {
    this.prepare(
      dt,
      {
        active,
        free: false,
        boarding: true,
        voiceBusy: this.audio.otherVoiceBusy,
        danger: false,
        imminent: false,
        nearby: true,
        activity: false,
      },
      world,
      camera,
    );
  }
  wrongValve(ok: boolean) {
    const now = this.behaviour.clock;
    this.wrongValves = ok ? [] : this.wrongValves.filter((t) => now - t < 30);
    if (!ok) {
      this.wrongValves.push(now);
      if (this.wrongValves.length >= 2) {
        this.request("confused", "valves:" + now);
        this.wrongValves = [];
      }
    }
  }
  request(
    kind: "cheer" | "confused" | "look" | "fear",
    id: string,
    point?: Vec3,
  ) {
    if (kind !== "cheer") {
      if (!this.camera || !this.world) return;
      const from = this.actor.root
        .getWorldPosition(new THREE.Vector3())
        .add(new THREE.Vector3(0, 1.3, 0));
      if (
        from.distanceTo(this.camera.getWorldPosition(new THREE.Vector3())) > 14
      )
        return;
      if (point) {
        const to = new THREE.Vector3(point.x, point.y ?? 1.3, point.z);
        if (from.distanceTo(to) > 18 || !this.world.hasLineOfSight(from, to))
          return;
        if (kind === "look") {
          const a = from.clone().project(this.camera),
            b = to.clone().project(this.camera);
          if (a.z >= 1 || b.z >= 1 || b.x - a.x < 0.025) return; // Recorded look is screen-right; never point into empty space.
        }
      }
    }
    this.behaviour.request(kind, id);
  }
  hasCompleted(id: string) {
    return this.behaviour.completed.has(id);
  }
  resolve(base: number, active: boolean) {
    const pos = this.actor.root.getWorldPosition(new THREE.Vector3());
    const moving = this.positioned && pos.distanceTo(this.previous) > 0.008;
    this.previous.copy(pos);
    this.positioned = true;
    const prior = this.behaviour.moment,
      video = prior ? this.actor.videos[DRUUN_CLIPS[prior.kind]] : undefined;
    const ended = !!(
      video &&
      (video.ended || video.currentTime >= prior!.out - 0.025)
    );
    const m = this.behaviour.tick(
      this.dt,
      {
        ...this.context,
        voiceBusy: this.audio.otherVoiceBusy,
        active: active && this.context.active,
      },
      base,
      moving,
      (k) => {
        const v = this.actor.videos[DRUUN_CLIPS[k]];
        return (
          v.readyState >= 2 && Number.isFinite(v.duration) && v.duration > 0
        );
      },
      ended,
    );
    const id = m?.id ?? "";
    if (id !== this.selected) {
      if (m) {
        const v = this.actor.videos[DRUUN_CLIPS[m.kind]];
        v.currentTime = 0;
      }
      this.selected = id;
    }
    for (const kind of ["confused", "look", "fear", "smirk"] as const)
      this.actor.videos[DRUUN_CLIPS[kind]].muted = true;
    const audible = !!m && ["hum", "afk", "cheer"].includes(m.kind);
    for (const kind of ["hum", "afk", "cheer"] as const) {
      const v = this.actor.videos[DRUUN_CLIPS[kind]],
        speaking = audible && m?.kind === kind;
      v.muted = !speaking;
      if (speaking) {
        const out = Math.min(
          m!.out,
          Number.isFinite(v.duration) ? v.duration : m!.out,
        );
        this.audio.setMediaGain(
          v,
          0.45 *
            Math.min(
              1,
              v.currentTime / 0.12,
              Math.max(0, out - v.currentTime) / 0.18,
            ),
        );
      }
    }
    this.audio.setCompanionSpeaking(audible && active && this.context.active);
    return m ? DRUUN_CLIPS[m.kind] : base;
  }
  resetScene() {
    this.behaviour.resetScene();
    this.positioned = false;
    this.wrongValves = [];
    this.selected = "";
    this.actor.videos.forEach((v) => v.pause());
    this.audio.setCompanionSpeaking(false);
  }
  pause() {
    this.audio.setCompanionSpeaking(false);
  }
  dispose() {
    this.resetScene();
    this.disconnects.forEach((d) => d());
    this.disconnects = [];
  }
}
