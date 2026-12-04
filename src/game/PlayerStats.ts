export const PLAYER_STATS_CONFIG = {
  maxHealth: 100,
  maxStamina: 100,
  sprintDrainPerSecond: 18,
  staminaRegenPerSecond: 14,
  staminaRegenDelay: 1.25,
  sprintRecoveryThreshold: 25,
};
export type PlayerStatsConfig = typeof PLAYER_STATS_CONFIG;

/** Engine-independent stats. No damage sources, death logic, or persistence implied. */
export class PlayerStats {
  readonly config: Readonly<PlayerStatsConfig>;
  private hp: number;
  private energy: number;
  private regenDelay = 0;
  private exhausted = false;

  constructor(config: Partial<PlayerStatsConfig> = {}) {
    this.config = Object.freeze({ ...PLAYER_STATS_CONFIG, ...config });
    this.hp = this.config.maxHealth;
    this.energy = this.config.maxStamina;
  }

  get health() { return this.hp; }
  get stamina() { return this.energy; }
  get maxHealth() { return this.config.maxHealth; }
  get maxStamina() { return this.config.maxStamina; }
  get isExhausted() { return this.exhausted; }
  get canSprint() { return !this.exhausted && this.energy > 0; }

  damage(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.max(0, this.hp - amount);
    return before - this.hp;
  }

  heal(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHealth, this.hp + amount);
    return this.hp - before;
  }

  restoreStamina(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const before = this.energy;
    this.energy = Math.min(this.maxStamina, this.energy + amount);
    this.checkRecovery();
    return this.energy - before;
  }

  private checkRecovery() {
    if (this.energy >= this.config.sprintRecoveryThreshold) this.exhausted = false;
  }

  /** Advance only during active play. Returns whether this tick can actually sprint. */
  updateStamina(dt: number, wantsSprint: boolean): boolean {
    if (!Number.isFinite(dt) || dt <= 0) return false;
    if (wantsSprint && this.canSprint) {
      this.energy = Math.max(0, this.energy - this.config.sprintDrainPerSecond * dt);
      this.regenDelay = this.config.staminaRegenDelay;
      if (this.energy <= 0) this.exhausted = true;
      return !this.exhausted;
    }
    const regenTime = Math.max(0, dt - this.regenDelay);
    this.regenDelay = Math.max(0, this.regenDelay - dt);
    this.restoreStamina(this.config.staminaRegenPerSecond * regenTime);
    return false;
  }
}
