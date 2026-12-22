import type { ClassType, DerivedStats, Item, ItemSlot, Player, PotionType, StatKey, WingType } from '../types/game';
import { CLASS_CONFIG, SLOT_ORDER, createStartingGear, createStartingInventory, scaleGearStat, xpForLevel } from '../config/gameConfig';

const STAT_INFO: Record<StatKey, { label: string; hint: string }> = {
  str: { label: 'Strength', hint: 'Weapon attack power' },
  agi: { label: 'Agility', hint: 'Attack speed, defense, crit' },
  vit: { label: 'Vitality', hint: 'Maximum health and defense' },
  ene: { label: 'Energy', hint: 'Mana and wizardry damage' },
};
export { STAT_INFO };

export function emptyDerived(): DerivedStats {
  return { minAttack: 0, maxAttack: 0, wizardry: 0, defense: 0, attackSpeed: 1, maxHp: 1, maxMp: 1, critRate: 0, excellentRate: 0, moveSpeed: 4, damageMult: 1 };
}

export function wingOf(player: Player): WingType | null {
  return player.equipment.wings?.wingType ?? null;
}

export function hasWings(player: Player): boolean {
  return Boolean(player.equipment.wings);
}

export function auraLevelOf(player: Player): number {
  let level = 0;
  for (const slot of SLOT_ORDER) level = Math.max(level, player.equipment[slot]?.level ?? 0);
  return level;
}

export function excellentCountOf(player: Player): number {
  let count = 0;
  for (const slot of SLOT_ORDER) if (player.equipment[slot]?.rarity === 'excellent') count++;
  return count;
}

/** Effective attack of an item after enhancement and Excellent rarity scaling. */
export function itemAttack(item: Item): number {
  return item.attack ? scaleGearStat(item.attack, item.level, item.rarity) : 0;
}

/** Effective defense of an item after enhancement and Excellent rarity scaling. */
export function itemDefense(item: Item): number {
  return item.defense ? scaleGearStat(item.defense, item.level, item.rarity) : 0;
}

/** Recalculates every derived combat stat from attributes, level, gear, buffs and wings. */
export function recalculate(player: Player): DerivedStats {
  const cfg = CLASS_CONFIG[player.cls];
  const s = player.stats;
  let gearAttack = 0;
  let gearDefense = 0;
  let weaponWizardry = 0;
  let weaponLuck = false;
  let excellentCount = 0;
  for (const slot of SLOT_ORDER) {
    const item = player.equipment[slot];
    if (!item) continue;
    const attack = itemAttack(item), defense = itemDefense(item);
    gearAttack += attack;
    gearDefense += defense;
    if (slot === 'weapon') {
      weaponWizardry = attack * cfg.weaponWizardryFactor;
      weaponLuck = item.hasLuck;
    }
    if (item.rarity === 'excellent') excellentCount++;
  }
  const minAttack = cfg.atkStrMin * s.str + cfg.atkAgiMin * s.agi + cfg.atkEneMin * s.ene + gearAttack;
  const maxAttack = Math.max(minAttack + 1, cfg.atkStrMax * s.str + cfg.atkAgiMax * s.agi + cfg.atkEneMax * s.ene + gearAttack);
  const wizardry = cfg.baseWizardry + s.ene * cfg.wizardryPerEne + weaponWizardry;
  const baseDefense = cfg.baseDefense + s.agi * cfg.defensePerAgi + s.vit * cfg.defensePerVit + gearDefense;
  const defense = baseDefense * (player.elfBuffTime > 0 ? 1.25 : 1);
  const attackSpeed = Math.min(3.2, cfg.baseAttackSpeed + s.agi * cfg.attackSpeedPerAgi);
  const baseHp = cfg.baseHp + s.vit * cfg.hpPerVit + (player.level - 1) * cfg.hpPerLevel;
  const maxHp = Math.round(baseHp * (player.swellTime > 0 ? 1.3 : 1));
  const maxMp = Math.round(cfg.baseMp + s.ene * cfg.mpPerEne + (player.level - 1) * cfg.mpPerLevel);
  const critRate = Math.min(45, cfg.baseCrit + s.agi * 0.08 + excellentCount * 2);
  const excellentRate = Math.min(35, cfg.baseExcellent + (weaponLuck ? 2 : 0) + excellentCount * 2 + (hasWings(player) ? 1 : 0));
  const wingMult = hasWings(player) ? 1.35 : 1;
  const moveSpeed = (cfg.baseMoveSpeed + s.agi * 0.006) * wingMult;
  const damageMult = (hasWings(player) ? 1.25 : 1) * (player.elfBuffTime > 0 ? 1.25 : 1);
  player.derived = { minAttack, maxAttack, wizardry, defense, attackSpeed, maxHp, maxMp, critRate, excellentRate, moveSpeed, damageMult };
  player.hp = Math.min(player.hp, maxHp);
  player.mp = Math.min(player.mp, maxMp);
  return player.derived;
}

export function createPlayer(cls: ClassType): Player {
  const cfg = CLASS_CONFIG[cls];
  const player: Player = {
    cls, level: 1, xp: 0, xpNext: xpForLevel(1), points: 0, gold: 250,
    stats: { ...cfg.baseStats }, derived: emptyDerived(), hp: 1, mp: 1,
    x: -4.6, y: 4.2, destination: null, targetId: null, facingX: 0.7, facingY: 0.7,
    equipment: createStartingGear(cls), inventory: createStartingInventory(),
    cooldown: { Q: 0, W: 0, E: 0 }, attackCooldown: 0, potionCooldown: 0, autoTargetDelay: 0,
    hitFlash: 0, attackAnim: 0, castAnim: 0, walkPhase: 0, moving: false,
    dead: false, respawnTimer: 0, swellTime: 0, elfBuffTime: 0, kills: 0,
  };
  recalculate(player);
  player.hp = player.derived.maxHp;
  player.mp = player.derived.maxMp;
  return player;
}

/** Spends one of the five attribute points gained per level. */
export function spendStatPoint(player: Player, stat: StatKey): boolean {
  if (player.points <= 0 || player.dead) return false;
  player.stats[stat] += 1;
  player.points -= 1;
  recalculate(player);
  return true;
}

export function firstEmptyInventorySlot(inventory: (Item | null)[]): number {
  return inventory.findIndex((item) => item === null);
}

/** Adds an item, stacking potions up to 99. Returns false if the bag is full. */
export function addItem(player: Player, item: Item): boolean {
  if (item.kind === 'potion') {
    let remaining = item.count ?? 1;
    for (const existing of player.inventory) {
      if (existing && existing.kind === 'potion' && existing.potion === item.potion && (existing.count ?? 0) < 99) {
        const room = 99 - (existing.count ?? 0);
        const added = Math.min(room, remaining);
        existing.count = (existing.count ?? 0) + added;
        remaining -= added;
        if (remaining <= 0) return true;
      }
    }
    while (remaining > 0) {
      const slot = firstEmptyInventorySlot(player.inventory);
      if (slot < 0) return false;
      const take = Math.min(99, remaining);
      player.inventory[slot] = { ...item, count: take };
      remaining -= take;
    }
    return true;
  }
  const slot = firstEmptyInventorySlot(player.inventory);
  if (slot < 0) return false;
  player.inventory[slot] = item;
  return true;
}

export function countPotions(player: Player, kind: PotionType): number {
  let total = 0;
  for (const item of player.inventory) if (item && item.kind === 'potion' && item.potion === kind) total += item.count ?? 1;
  return total;
}

/** Consumes one potion of the requested kind and returns its inventory index, or -1. */
export function consumePotion(player: Player, kind: PotionType): number {
  const index = player.inventory.findIndex((item) => item !== null && item.kind === 'potion' && item.potion === kind && (item.count ?? 0) > 0);
  if (index < 0) return -1;
  const item = player.inventory[index]!;
  const count = (item.count ?? 1) - 1;
  if (count <= 0) player.inventory[index] = null;
  else item.count = count;
  return index;
}

export function potionHealAmount(player: Player, kind: PotionType, pct: number): number {
  const max = kind === 'hp' ? player.derived.maxHp : player.derived.maxMp;
  return Math.round(max * pct);
}

/** Shared helper for UI: returns an item's inventory index if it exists. */
export function itemAt(player: Player, index: number): Item | null {
  return index >= 0 && index < player.inventory.length ? player.inventory[index] ?? null : null;
}

export function statLabel(slot: ItemSlot): string {
  return slot.charAt(0).toUpperCase() + slot.slice(1);
}
