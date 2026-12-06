import type { LabSave } from "./LabState";
export const PLASMA = {
  capacity: 40,
  autoDamage: 10,
  chargedDamage: 80,
  rate: 0.2,
  minCharge: 0.4,
  fullCharge: 1.2,
  cost: 10,
  radius: 2,
  overheat: 4,
  lock: 2,
} as const;
/** Input-independent weapon state; release, pause and empty cartridges cannot bank a shot. */
export class PlasmaWeapon {
  left = false;
  right = false;
  private cooldown = 0;
  private continuous = 0;
  constructor(
    readonly s: LabSave,
    readonly fire: (damage: number, charged: boolean) => void,
    readonly empty: () => void,
  ) {
    this.continuous = s.lock > 0 ? 0 : s.heat * 4;
  }
  reset() {
    this.left = this.right = false;
    this.s.charge = 0;
    this.continuous = 0;
  }
  selectNext() {
    for (let n = 1; n <= this.s.cartridges.length; n++) {
      const i = (this.s.current + n) % this.s.cartridges.length;
      if (i !== this.s.stationSlot && this.s.cartridges[i] > 0) {
        this.s.current = i;
        return true;
      }
    }
    return false;
  }
  private spend(cost: number) {
    const s = this.s;
    if (
      s.current === s.stationSlot ||
      s.cartridges[s.current] < cost ||
      s.cartridges[s.current] === undefined
    ) {
      this.empty();
      return false;
    }
    s.cartridges[s.current] -= cost;
    return true;
  }
  release() {
    const t = this.s.charge;
    this.right = false;
    this.s.charge = 0;
    if (t >= PLASMA.minCharge && this.s.lock <= 0 && this.spend(10))
      this.fire(80 * Math.min(1, t / 1.2), true);
  }
  update(dt: number, enabled: boolean) {
    if (!enabled) {
      this.reset();
      return;
    }
    const s = this.s;
    s.lock = Math.max(0, s.lock - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (s.lock > 0) {
      s.heat = Math.max(0, s.heat - dt / 2);
      s.charge = 0;
      return;
    }
    if (this.right) {
      s.charge = Math.min(1.2, s.charge + dt);
      this.continuous = 0;
      s.heat = Math.max(0, s.heat - dt / 3);
      return;
    }
    if (this.left) {
      this.continuous += dt;
      s.heat = Math.min(1, this.continuous / 4);
      if (this.cooldown <= 0) {
        this.cooldown = 0.2;
        if (this.spend(1)) this.fire(10, false);
      }
      if (this.continuous >= 4) {
        s.lock = 2;
        this.continuous = 0;
      }
    } else {
      this.continuous = 0;
      s.heat = Math.max(0, s.heat - dt / 1.5);
    }
  }
}
