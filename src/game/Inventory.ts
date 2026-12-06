import type { PlayerStats } from './PlayerStats';

export const ITEM_DEFINITIONS = {
  vkusnost: { name: 'Вкусность', stat: 'health', amount: 35, imageHeight: 0.44, key: '1' },
  meat: { name: 'Мясная консерва', stat: 'stamina', amount: 45, imageHeight: 0.44, key: '2' },
} as const;
export type ItemId = keyof typeof ITEM_DEFINITIONS;
export type ItemDefinition = { name: string; stat: 'health' | 'stamina'; amount: number; imageHeight: number; key: string };
export type ItemDefinitions = Record<ItemId, ItemDefinition>;
export type ItemCounts = Record<ItemId, number>;
export type ConsumeResult = { success: true; restored: number } | { success: false; reason: 'empty' | 'full' | 'busy' };
export const CONSUMPTION_COOLDOWN = 0.7;

/** Two stack counters, not a general inventory. Time is supplied in seconds by the caller. */
export class Inventory {
  supplyMultiplier=1;
  private quantities: ItemCounts = { vkusnost: 0, meat: 0 };
  private nextConsumptionAt = -Infinity;
  constructor(readonly definitions: ItemDefinitions = ITEM_DEFINITIONS) {}

  get counts(): ItemCounts { return { ...this.quantities }; }

  restore(counts: ItemCounts) {
    for (const id of ['meat', 'vkusnost'] as const) this.quantities[id] = Math.max(0, Math.min(999, Math.floor(counts[id])));
    this.nextConsumptionAt = -Infinity;
  }

  shareOne() {
    for (const id of ['vkusnost', 'meat'] as const) if (this.quantities[id] > 0) { this.quantities[id]--; return true; }
    return false;
  }

  collect(id: ItemId) { this.quantities[id]++; }

  consume(id: ItemId, stats: PlayerStats, now: number, voiceBusy = false): ConsumeResult {
    if (!Number.isFinite(now) || voiceBusy || now < this.nextConsumptionAt) return { success: false, reason: 'busy' };
    if (this.quantities[id] <= 0) return { success: false, reason: 'empty' };
    const definition = this.definitions[id];
    const restored = definition.stat === 'health' ? stats.heal(definition.amount*this.supplyMultiplier) : stats.restoreStamina(definition.amount*this.supplyMultiplier);
    if (restored <= 0) return { success: false, reason: 'full' };
    this.quantities[id]--;
    this.nextConsumptionAt = now + CONSUMPTION_COOLDOWN;
    return { success: true, restored };
  }
}
