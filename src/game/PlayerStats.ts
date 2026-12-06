export const SECOND_CHANCE_CONFIG = {instantHealth:50,regenDuration:15,regenPerSecond:5,staminaDuration:30,staminaCostMultiplier:.5} as const;
export interface PlayerStatsSnapshot {health:number;stamina:number;exhausted:boolean;regenDelay:number;secondChance?:{regen:number;stamina:number}}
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
  recoveryMultiplier=1;
  actionCostsEnabled=false;
  readonly config: Readonly<PlayerStatsConfig>;
  onDamage: (amount:number)=>void=()=>{};
  private hp: number;
  private energy: number;
  private regenDelay = 0;
  private exhausted = false;
  private chanceRegen=0;private chanceStamina=0;
  get secondChance(){return {regen:this.chanceRegen,stamina:this.chanceStamina};}
  get staminaCostMultiplier(){return this.chanceStamina>0?SECOND_CHANCE_CONFIG.staminaCostMultiplier:1;}
  activateSecondChance(){this.heal(SECOND_CHANCE_CONFIG.instantHealth);this.chanceRegen=SECOND_CHANCE_CONFIG.regenDuration;this.chanceStamina=SECOND_CHANCE_CONFIG.staminaDuration;}
  private advanceSecondChance(dt:number){if(this.health>0)this.heal(Math.min(dt,this.chanceRegen)*SECOND_CHANCE_CONFIG.regenPerSecond);this.chanceRegen=Math.max(0,this.chanceRegen-dt);this.chanceStamina=Math.max(0,this.chanceStamina-dt);}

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

  snapshot() { return { secondChance:this.secondChance,health: this.hp, stamina: this.energy, exhausted: this.exhausted, regenDelay: this.regenDelay }; }
  restore(s: PlayerStatsSnapshot) {
    const timer=(n:unknown,max:number)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;
    this.chanceRegen=timer(s.secondChance?.regen,SECOND_CHANCE_CONFIG.regenDuration);this.chanceStamina=timer(s.secondChance?.stamina,SECOND_CHANCE_CONFIG.staminaDuration);
    this.hp = Math.max(0, Math.min(this.maxHealth, s.health)); this.energy = Math.max(0, Math.min(this.maxStamina, s.stamina));
    this.exhausted = !!s.exhausted && this.energy < this.config.sprintRecoveryThreshold; this.regenDelay = Math.max(0, Math.min(this.config.staminaRegenDelay, s.regenDelay));
  }

  damage(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.max(0, this.hp - amount);
    if(this.hp===0){this.chanceRegen=0;this.chanceStamina=0;}
    const dealt=before-this.hp;if(dealt>0)this.onDamage(dealt);return dealt;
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

  spendStamina(amount:number) {
    if(!Number.isFinite(amount)||amount<0)return false;
    const cost=amount*this.staminaCostMultiplier;if(this.energy<cost)return false;
    this.energy-=cost;this.regenDelay=this.config.staminaRegenDelay;if(this.energy<=0)this.exhausted=true;return true;
  }

  private checkRecovery() {
    if (this.energy >= this.config.sprintRecoveryThreshold) this.exhausted = false;
  }

  /** Advance only during active play. Returns whether this tick can actually sprint. */
  updateStamina(dt: number, wantsSprint: boolean): boolean {
    if (!Number.isFinite(dt) || dt <= 0) return false;
    const drainTime=dt-Math.min(dt,this.chanceStamina)*(1-SECOND_CHANCE_CONFIG.staminaCostMultiplier);
    this.advanceSecondChance(dt);
    if (wantsSprint && this.canSprint) {
      this.energy = Math.max(0, this.energy - this.config.sprintDrainPerSecond * drainTime);
      this.regenDelay = this.config.staminaRegenDelay;
      if (this.energy <= 0) this.exhausted = true;
      return !this.exhausted;
    }
    const regenTime = Math.max(0, dt - this.regenDelay);
    this.regenDelay = Math.max(0, this.regenDelay - dt);
    this.restoreStamina(this.config.staminaRegenPerSecond * this.recoveryMultiplier * regenTime);
    return false;
  }
}
