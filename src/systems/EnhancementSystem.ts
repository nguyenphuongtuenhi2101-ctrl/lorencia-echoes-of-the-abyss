import type { Item, JewelType, UpgradeResult } from '../types/game';
import { ENHANCE_RATES } from '../config/gameConfig';

/**
 * Authentic MU-style enhancement rules.
 * Invalid attempts return null and never consume materials or mutate the item.
 * A successful Chaos combine or a failed destroy is reported through `destroyed`.
 */
export class EnhancementSystem {
  static isEquipment(item: Item | null | undefined): item is Item {
    return Boolean(item && item.kind === 'equipment' && item.level >= 0);
  }

  static canApply(mode: JewelType, item: Item | null | undefined): boolean {
    if (!this.isEquipment(item)) return false;
    if (mode === 'bless') return item.level <= ENHANCE_RATES.blessMax - 1;
    if (mode === 'soul') return item.level >= ENHANCE_RATES.soulMin && item.level <= ENHANCE_RATES.soulMax;
    return item.level >= ENHANCE_RATES.chaosMin && item.level <= ENHANCE_RATES.chaosMax;
  }

  static soulChance(item: Item): number {
    return ENHANCE_RATES.soulBase + (item.hasLuck ? ENHANCE_RATES.soulLuckBonus : 0);
  }

  static chaosChance(item: Item): number {
    const index = item.level - ENHANCE_RATES.chaosMin;
    return ENHANCE_RATES.chaos[index] ?? 0;
  }

  static chanceFor(mode: JewelType, item: Item): number {
    if (mode === 'bless') return this.canApply(mode, item) ? 1 : 0;
    if (mode === 'soul') return this.canApply(mode, item) ? this.soulChance(item) : 0;
    return this.canApply(mode, item) ? this.chaosChance(item) : 0;
  }

  static apply(mode: JewelType, item: Item, rng: () => number = Math.random): UpgradeResult | null {
    if (!this.canApply(mode, item)) return null;
    const before = item.level;
    const chance = this.chanceFor(mode, item);
    if (mode === 'bless') {
      item.level = before + 1;
      return { mode, success: true, destroyed: false, before, after: item.level, chance, message: `Jewel of Bless — ${item.name} enhanced to +${item.level}.` };
    }
    const success = rng() < chance;
    if (mode === 'soul') {
      if (success) {
        item.level = before + 1;
        return { mode, success: true, destroyed: false, before, after: item.level, chance, message: `Jewel of Soul — ${item.name} surges to +${item.level}!` };
      }
      const after = before === ENHANCE_RATES.soulMax ? 0 : before - 1;
      item.level = after;
      return { mode, success: false, destroyed: false, before, after, chance, message: before === ENHANCE_RATES.soulMax ? `Soul failed! ${item.name} shattered back to +0.` : `Soul failed. ${item.name} slipped to +${after}.` };
    }
    if (success) {
      item.level = before + 1;
      return { mode, success: true, destroyed: false, before, after: item.level, chance, message: `The Chaos Machine roars — ${item.name} ascends to +${item.level}!` };
    }
    return { mode, success: false, destroyed: true, before, after: null, chance, message: `The Chaos Machine devours ${item.name}! The item is destroyed.` };
  }
}
