/** Footage policy only. No player animation, navigation, damage or cinematic locks. */
export type DruunExpression =
  "hum" | "afk" | "cheer" | "confused" | "look" | "fear" | "smirk";
export const DRUUN_CLIPS = {
  idle: 0,
  walk: 1,
  hum: 2,
  attack: 3,
  afk: 4,
  cheer: 5,
  confused: 6,
  look: 7,
  fear: 8,
  smirk: 9,
} as const;
export interface DruunRide {
  id: string;
  elapsed: number;
  remaining: number;
  bothInside: boolean;
}
export interface DruunContext {
  active: boolean;
  free: boolean;
  boarding: boolean;
  voiceBusy: boolean;
  danger: boolean;
  imminent: boolean;
  nearby: boolean;
  activity: boolean;
  ride?: DruunRide;
}
export interface DruunMoment {
  kind: DruunExpression;
  id: string;
  age: number;
  out: number;
}
export class DruunBehaviour {
  clock = 0;
  idle = 0;
  afkCount = 0;
  afkLatched = false;
  private rearm = 0;
  private afkCooldown = 0;
  private nextSmirk = 40;
  private lastReaction = -180;
  private lastHum = -180;
  private rides = new Set<string>();
  private seen = new Set<string>();
  readonly completed = new Set<string>();
  private pending?: {
    kind: "cheer" | "confused" | "look" | "fear";
    id: string;
    expires: number;
  };
  moment?: DruunMoment;
  constructor(private random = Math.random) {}
  request(kind: "cheer" | "confused" | "look" | "fear", id: string) {
    if (this.seen.has(id)) return;
    this.seen.add(id);
    if (
      kind !== "cheer" &&
      this.clock - this.lastReaction < (kind === "fear" ? 180 : 90)
    )
      return;
    if (
      this.pending?.kind === "cheer" ||
      (this.pending?.kind === "fear" && kind !== "cheer")
    )
      return;
    this.pending = {
      kind,
      id,
      expires: this.clock + (kind === "cheer" ? 8 : 3),
    };
  }
  private start(kind: DruunExpression, id: string, out: number) {
    this.moment = { kind, id, age: 0, out };
    if (kind === "afk") {
      this.afkCount++;
      this.afkLatched = true;
      this.afkCooldown = this.clock + 600;
      this.rearm = 0;
    }
    if (kind === "hum") this.lastHum = this.clock;
    if (["fear", "look", "confused"].includes(kind))
      this.lastReaction = this.clock;
    if (kind === "smirk") this.nextSmirk = this.clock + 45 + this.random() * 30;
  }
  finish() {
    if (this.moment) this.completed.add(this.moment.id);
    this.moment = undefined;
  }
  resetScene() {
    this.finish();
    this.pending = undefined;
    this.idle = 0;
    this.nextSmirk = this.clock + 35 + this.random() * 35;
  }
  tick(
    dt: number,
    c: DruunContext,
    base: number,
    moving: boolean,
    ready: (kind: DruunExpression) => boolean,
    ended = false,
  ) {
    if (!c.active) {
      this.idle = 0;
      if (this.moment?.kind === "afk") this.finish();
      return this.moment;
    }
    dt = Math.max(0, Math.min(dt, 0.1));
    this.clock += dt;
    const free = c.free && !c.voiceBusy && !c.danger;
    if (!free || c.activity) {
      this.idle = 0;
    } else this.idle += dt;
    if (c.activity && free && this.afkLatched) {
      this.rearm += dt;
      if (this.rearm >= 30) this.afkLatched = false;
    }
    if (this.pending && this.pending.expires < this.clock) {
      if (this.pending.kind === "cheer") this.completed.add(this.pending.id); // unavailable media must not trap the ship forever
      this.pending = undefined;
    }
    const m = this.moment;
    if (m) {
      m.age += dt;
      const interrupted =
        c.voiceBusy ||
        base !== 0 ||
        moving ||
        c.imminent ||
        (m.kind === "hum"
          ? !c.ride?.bothInside || c.ride.remaining <= 0.15
          : m.kind === "cheer"
            ? !c.boarding
            : !c.free || (c.danger && m.kind !== "fear")) ||
        (m.kind === "afk" && c.activity);
      if (interrupted || ended || m.age > Math.max(8, m.out + 5)) this.finish();
      else return m;
    }
    if (base !== 0 || moving || c.voiceBusy || c.imminent) return;
    const ride = c.ride;
    if (
      ride &&
      ride.bothInside &&
      ride.elapsed >= 1.3 &&
      ride.remaining >= 1 &&
      !this.rides.has(ride.id) &&
      ready("hum")
    ) {
      this.rides.add(ride.id);
      if (
        this.clock - this.lastHum >= 180 &&
        (this.lastHum < 0 || this.random() < 0.35)
      ) {
        this.start(
          "hum",
          "ride:" + ride.id,
          Math.min(2.8, ride.remaining - 0.15),
        );
        return this.moment;
      }
    }
    const p = this.pending;
    if (
      p &&
      (p.kind === "cheer"
        ? c.boarding
        : c.free && (!c.danger || p.kind === "fear")) &&
      ready(p.kind)
    ) {
      this.pending = undefined;
      this.start(
        p.kind,
        p.id,
        p.kind === "cheer"
          ? 3.07
          : p.kind === "fear"
            ? 4.7
            : p.kind === "look"
              ? 3.5
              : 5.06,
      );
      return this.moment;
    }
    if (!free || !c.nearby || ride) return;
    if (
      this.idle >= 120 &&
      !this.afkLatched &&
      this.afkCount < 2 &&
      this.clock >= this.afkCooldown &&
      ready("afk")
    ) {
      this.start("afk", "afk:" + this.afkCount, 2.18);
      return this.moment;
    }
    if (this.clock >= this.nextSmirk) {
      this.nextSmirk = this.clock + 35 + this.random() * 35;
      if (this.random() < 0.55 && ready("smirk")) {
        this.start("smirk", "smirk:" + this.clock, 6.59);
        return this.moment;
      }
    }
  }
}
