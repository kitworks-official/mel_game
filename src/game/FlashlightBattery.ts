export const BATTERY_CONFIG = { capacity: 100, drainPerSecond: 0.24, replacementCharge: 100 };
/** One installed cell and a small spare counter, not a crafting/charging inventory. */
export class FlashlightBattery {
  efficiency=1;
  owned = false;
  charge = BATTERY_CONFIG.capacity;
  spares = 0;
  enabled = false;
  constructor(readonly config = BATTERY_CONFIG) { this.charge = config.capacity; }
  acquireFlashlight() { if (this.owned) return false; this.owned = true; this.enabled = true; return true; }
  toggle() { if (!this.owned || this.charge <= 0) return false; this.enabled = !this.enabled; return true; }
  replace() {
    if (!this.owned || this.spares <= 0 || this.charge > 0) return false;
    this.spares--; this.charge = Math.min(this.config.capacity, this.config.replacementCharge); this.enabled = true; return true;
  }
  update(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0 || !this.owned || !this.enabled) return;
    this.charge = Math.max(0, this.charge - this.config.drainPerSecond * this.efficiency * dt);
    if (this.charge === 0) this.enabled = false;
  }
  snapshot() { return { owned: this.owned, charge: this.charge, spares: this.spares, enabled: this.enabled }; }
  restore(s: ReturnType<FlashlightBattery['snapshot']>) {
    this.owned = !!s.owned; this.charge = Math.max(0, Math.min(this.config.capacity, s.charge));
    this.spares = Math.max(0, Math.min(999, Math.floor(s.spares))); this.enabled = this.owned && s.enabled && this.charge > 0;
  }
}
