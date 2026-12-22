import type { ClassType, Item, ItemSlot, JewelType, Monster, MonsterKind, PotionType, Skill, SkillKey, Stats, UpgradeMode, WingType } from '../types/game';

export const ALL_CLASSES: ClassType[] = ['DK', 'DW', 'FE'];
export const SLOT_ORDER: ItemSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'pants', 'gloves', 'boots', 'wings'];
export const SLOT_LABELS: Record<ItemSlot, string> = {
  weapon: 'Weapon', offhand: 'Off-hand', helmet: 'Helmet', armor: 'Armor', pants: 'Pants', gloves: 'Gloves', boots: 'Boots', wings: 'Wings',
};
export const INVENTORY_SIZE = 24;
export const POINTS_PER_LEVEL = 5;
export const MAX_ENHANCE = 15;
export const AURA_LEVEL = 7;

export const WORLD = {
  half: 36,
  safeRadius: 6.8,
  fountainRadius: 1.35,
  bridge: { x1: 23, x2: 27, halfWidth: 2.1 },
  respawnDelay: 4,
  respawnX: -3.8,
  respawnY: 3.6,
} as const;

export const POTION_HEAL: Record<PotionType, number> = { hp: 0.45, mp: 0.4 };
export const POTION_COOLDOWN = 0.8;

export const ENHANCE_RATES = {
  blessMax: 6,
  soulMin: 6,
  soulMax: 8,
  soulBase: 0.5,
  soulLuckBonus: 0.25,
  chaosMin: 9,
  chaosMax: 14,
  chaos: [0.6, 0.55, 0.5, 0.45, 0.4, 0.35] as readonly number[],
} as const;

export const UPGRADE_LABEL: Record<UpgradeMode, string> = { bless: 'Jewel of Bless', soul: 'Jewel of Soul', chaos: 'Chaos Machine' };

export interface ClassConfig {
  id: ClassType;
  name: string;
  role: string;
  title: string;
  description: string;
  crest: string;
  accent: string;
  baseStats: Stats;
  atkStrMin: number; atkStrMax: number; atkAgiMin: number; atkAgiMax: number; atkEneMin: number; atkEneMax: number;
  baseWizardry: number; wizardryPerEne: number; weaponWizardryFactor: number;
  baseHp: number; hpPerVit: number; hpPerLevel: number; baseMp: number; mpPerEne: number; mpPerLevel: number;
  baseDefense: number; defensePerAgi: number; defensePerVit: number;
  baseAttackSpeed: number; attackSpeedPerAgi: number;
  baseCrit: number; baseExcellent: number; baseMoveSpeed: number;
  attackRange: number; autoTargetRange: number; basicKind: 'slash' | 'energy' | 'arrow';
}

export const CLASS_CONFIG: Record<ClassType, ClassConfig> = {
  DK: {
    id: 'DK', name: 'Dark Knight', role: 'Melee • Bruiser', title: 'Blade of the Vanguard', crest: '⚔', accent: '#ffb46b',
    description: 'A steel-clad reaver with a deep health pool. Holds the line, cleaves through packs, and sends foes flying.',
    baseStats: { str: 30, agi: 18, vit: 26, ene: 10 },
    atkStrMin: 0.95, atkStrMax: 1.25, atkAgiMin: 0.3, atkAgiMax: 0.45, atkEneMin: 0, atkEneMax: 0,
    baseWizardry: 8, wizardryPerEne: 0.6, weaponWizardryFactor: 0.2,
    baseHp: 110, hpPerVit: 6, hpPerLevel: 16, baseMp: 35, mpPerEne: 3, mpPerLevel: 4,
    baseDefense: 8, defensePerAgi: 0.45, defensePerVit: 0.35,
    baseAttackSpeed: 1.15, attackSpeedPerAgi: 0.012, baseCrit: 5, baseExcellent: 3, baseMoveSpeed: 4.9,
    attackRange: 2.15, autoTargetRange: 5.4, basicKind: 'slash',
  },
  DW: {
    id: 'DW', name: 'Dark Wizard', role: 'Ranged • AoE Mage', title: 'Master of the Arcane', crest: '✦', accent: '#85cfff',
    description: 'A fragile vessel of devastating magic. Burns packs from afar with homing arcane bolts and spiralling void wyrms.',
    baseStats: { str: 18, agi: 18, vit: 15, ene: 32 },
    atkStrMin: 0.35, atkStrMax: 0.45, atkAgiMin: 0.15, atkAgiMax: 0.25, atkEneMin: 0.7, atkEneMax: 0.95,
    baseWizardry: 14, wizardryPerEne: 2.1, weaponWizardryFactor: 1.25,
    baseHp: 70, hpPerVit: 3.5, hpPerLevel: 9, baseMp: 80, mpPerEne: 6, mpPerLevel: 10,
    baseDefense: 4, defensePerAgi: 0.45, defensePerVit: 0.3,
    baseAttackSpeed: 0.9, attackSpeedPerAgi: 0.01, baseCrit: 4, baseExcellent: 4, baseMoveSpeed: 4.7,
    attackRange: 7.4, autoTargetRange: 6, basicKind: 'energy',
  },
  FE: {
    id: 'FE', name: 'Fairy Elf', role: 'Ranged • Support', title: 'Sentinel of the Grove', crest: '➶', accent: '#9ce7a5',
    description: 'A swift huntress who never stops moving. Rains arrows, pierces entire ranks, and mends her wounds with forest light.',
    baseStats: { str: 18, agi: 30, vit: 20, ene: 18 },
    atkStrMin: 0.25, atkStrMax: 0.35, atkAgiMin: 0.9, atkAgiMax: 1.2, atkEneMin: 0.15, atkEneMax: 0.2,
    baseWizardry: 8, wizardryPerEne: 0.8, weaponWizardryFactor: 0.3,
    baseHp: 90, hpPerVit: 4.5, hpPerLevel: 12, baseMp: 45, mpPerEne: 4, mpPerLevel: 6,
    baseDefense: 6, defensePerAgi: 0.45, defensePerVit: 0.3,
    baseAttackSpeed: 1.35, attackSpeedPerAgi: 0.012, baseCrit: 7, baseExcellent: 4, baseMoveSpeed: 5.2,
    attackRange: 8.2, autoTargetRange: 6.1, basicKind: 'arrow',
  },
};

export const SKILLS: Record<ClassType, Record<SkillKey, Skill>> = {
  DK: {
    Q: { key: 'Q', name: 'Cyclone', glyph: '⚔', description: 'A crushing blow (240% ATK) that hurls your target backward.', manaCost: 14, cooldown: 4.5, damageMult: 2.4, damageType: 'physical', color: '#ffc06b' },
    W: { key: 'W', name: 'Twisting Slash', glyph: '✹', description: 'Spin with both blades, striking every enemy around you for 175% ATK.', manaCost: 24, cooldown: 8, damageMult: 1.75, damageType: 'physical', color: '#ff8d57' },
    E: { key: 'E', name: 'Swell Life', glyph: '❤', description: 'Swells maximum HP by 30% for 30 seconds.', manaCost: 20, cooldown: 28, damageMult: 0, damageType: 'support', color: '#ffd67d' },
  },
  DW: {
    Q: { key: 'Q', name: 'Energy Ball', glyph: '◉', description: 'Launch a fast homing orb of arcane energy (190% Wizardry).', manaCost: 12, cooldown: 2.4, damageMult: 1.9, damageType: 'magic', color: '#72d0ff' },
    W: { key: 'W', name: 'Evil Spirit', glyph: '☄', description: 'Four void dragons spiral outward, tearing at nearby foes for 95% Wizardry each.', manaCost: 30, cooldown: 9, damageMult: 0.95, damageType: 'magic', color: '#c38dff' },
    E: { key: 'E', name: 'Teleport', glyph: '✦', description: 'Blink instantly through the shadows toward the cursor.', manaCost: 18, cooldown: 6.5, damageMult: 0, damageType: 'support', color: '#aab5ff' },
  },
  FE: {
    Q: { key: 'Q', name: 'Triple Shot', glyph: '➶', description: 'Loose three arrows in a tight cone, each dealing 85% ATK.', manaCost: 12, cooldown: 3.2, damageMult: 0.85, damageType: 'physical', color: '#a9ec91' },
    W: { key: 'W', name: 'Penetration', glyph: '➤', description: 'Fire a piercing energy arrow through every enemy in a line for 280% ATK.', manaCost: 22, cooldown: 6, damageMult: 2.8, damageType: 'physical', color: '#e3ff9a' },
    E: { key: 'E', name: 'Greater Healing', glyph: '✚', description: 'Restore 45% HP and gain +25% ATK and DEF for 30 seconds.', manaCost: 28, cooldown: 15, damageMult: 0, damageType: 'support', color: '#9ff4c4' },
  },
};

export interface MonsterConfig {
  name: string; tier: 1 | 2 | 3; level: number; hp: number; attack: number; defense: number; speed: number;
  aggroRange: number; attackRange: number; attackInterval: number; xp: number; radius: number; isBoss: boolean; attackKind: 'melee' | 'ranged';
}

export const MONSTER_CONFIG: Record<MonsterKind, MonsterConfig> = {
  budge: { name: 'Budge Dragon', tier: 1, level: 2, hp: 75, attack: 12, defense: 3, speed: 2.7, aggroRange: 5.2, attackRange: 1.55, attackInterval: 1.3, xp: 42, radius: 0.65, isBoss: false, attackKind: 'melee' },
  bull: { name: 'Bull Fighter', tier: 1, level: 4, hp: 110, attack: 16, defense: 5, speed: 2.5, aggroRange: 5.4, attackRange: 1.65, attackInterval: 1.4, xp: 58, radius: 0.7, isBoss: false, attackKind: 'melee' },
  skeleton: { name: 'Skeleton Warrior', tier: 2, level: 11, hp: 270, attack: 28, defense: 14, speed: 2.8, aggroRange: 6.2, attackRange: 1.7, attackInterval: 1.25, xp: 155, radius: 0.7, isBoss: false, attackKind: 'melee' },
  lich: { name: 'Lich', tier: 2, level: 16, hp: 230, attack: 34, defense: 12, speed: 2.2, aggroRange: 7.8, attackRange: 6.2, attackInterval: 2.1, xp: 185, radius: 0.7, isBoss: false, attackKind: 'ranged' },
  poisonBull: { name: 'Poison Bull', tier: 3, level: 26, hp: 950, attack: 62, defense: 38, speed: 3.1, aggroRange: 6.6, attackRange: 1.85, attackInterval: 1.3, xp: 540, radius: 0.8, isBoss: false, attackKind: 'melee' },
  gorgon: { name: 'Gorgon', tier: 3, level: 32, hp: 3000, attack: 98, defense: 52, speed: 2.9, aggroRange: 8.5, attackRange: 2.05, attackInterval: 1.35, xp: 1400, radius: 1.15, isBoss: true, attackKind: 'melee' },
};

export const MONSTER_SPAWNS: { kind: MonsterKind; x: number; y: number }[] = [
  { kind: 'budge', x: 9, y: -3 }, { kind: 'budge', x: 10, y: 4 }, { kind: 'budge', x: 5, y: 9 }, { kind: 'budge', x: -10, y: 5 }, { kind: 'budge', x: 2, y: -11 },
  { kind: 'bull', x: -3, y: 10 }, { kind: 'bull', x: -11, y: -3 }, { kind: 'bull', x: -7, y: -10 }, { kind: 'bull', x: 12, y: -8 },
  { kind: 'skeleton', x: -15, y: -6 }, { kind: 'skeleton', x: -19, y: 5 }, { kind: 'skeleton', x: -14, y: 13 },
  { kind: 'lich', x: -23, y: -11 }, { kind: 'lich', x: -24, y: 8 }, { kind: 'lich', x: 14, y: -15 }, { kind: 'lich', x: 16, y: 13 }, { kind: 'lich', x: 5, y: 20 }, { kind: 'lich', x: -10, y: -21 },
  { kind: 'poisonBull', x: 29.4, y: -5.8 }, { kind: 'poisonBull', x: 29.8, y: 5.6 }, { kind: 'poisonBull', x: 33.8, y: -4.6 }, { kind: 'poisonBull', x: 34, y: 4.4 },
  { kind: 'gorgon', x: 32.6, y: 0 },
];

export interface DropTable { dropChance: number; potion: number; jewel: number; equipment: number; wing: number; excellentChance: number; maxEnhance: number; }
export const TIER_DROPS: Record<1 | 2 | 3, DropTable> = {
  1: { dropChance: 0.62, potion: 40, jewel: 4, equipment: 56, wing: 0, excellentChance: 0.06, maxEnhance: 3 },
  2: { dropChance: 0.8, potion: 26, jewel: 11, equipment: 63, wing: 0, excellentChance: 0.12, maxEnhance: 6 },
  3: { dropChance: 0.96, potion: 8, jewel: 34, equipment: 33, wing: 25, excellentChance: 0.22, maxEnhance: 9 },
};

let serial = 0;
export function makeId(prefix = 'id'): string {
  serial += 1;
  return `${prefix}-${serial.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function xpForLevel(level: number): number {
  return Math.floor(120 * Math.pow(level, 1.55));
}

export function scaleGearStat(base: number, level: number, rarity: 'normal' | 'excellent'): number {
  return Math.round(base * (1 + level * 0.07) * (rarity === 'excellent' ? 1.15 : 1));
}

export function inSafeZone(x: number, y: number): boolean {
  return x * x + y * y <= WORLD.safeRadius * WORLD.safeRadius;
}

export function isWalkable(x: number, y: number, forMonster = false): boolean {
  const limit = WORLD.half - 0.5;
  if (Math.abs(x) > limit || Math.abs(y) > limit) return false;
  const distSq = x * x + y * y;
  if (distSq < (WORLD.fountainRadius + 0.25) ** 2) return false;
  if (forMonster && distSq < (WORLD.safeRadius + 0.3) ** 2) return false;
  const { x1, x2, halfWidth } = WORLD.bridge;
  if (x > x1 && x < x2 && Math.abs(y) > halfWidth - 0.12) return false;
  return true;
}

export function zoneNameAt(x: number, y: number): string {
  const b = WORLD.bridge;
  if (inSafeZone(x, y)) return 'Lorencia Courtyard — Safe Zone';
  if (x > b.x1 - 0.4 && x < b.x2 + 0.4 && Math.abs(y) <= b.halfWidth + 0.4) return 'The Dark Bridge';
  if (x > b.x2) return 'Shadow Reach — Tier III';
  if (Math.hypot(x, y) > 15.4) return 'Ruined Quarter — Tier II';
  return 'Lorencia Outskirts — Tier I';
}

export function createMonster(kind: MonsterKind, x: number, y: number, index = 0): Monster {
  const c = MONSTER_CONFIG[kind];
  return {
    id: makeId(kind), kind, name: c.name, tier: c.tier, level: c.level, x, y, homeX: x, homeY: y,
    hp: c.hp, maxHp: c.hp, attack: c.attack, defense: c.defense, speed: c.speed, aggroRange: c.aggroRange,
    attackRange: c.attackRange, attackInterval: c.attackInterval, xp: c.xp, radius: c.radius, state: 'idle',
    attackCooldown: 0, hitFlash: 0, attackAnim: 0, walkPhase: index * 1.7, facingX: 0, facingY: 1,
    isBoss: c.isBoss, attackKind: c.attackKind, respawnTimer: 0,
  };
}

export function createMonsters(): Monster[] {
  return MONSTER_SPAWNS.map((s, i) => createMonster(s.kind, s.x, s.y, i));
}

function emptyEquipment(): Record<ItemSlot, Item | null> {
  return { weapon: null, offhand: null, helmet: null, armor: null, pants: null, gloves: null, boots: null, wings: null };
}

const START_WEAPON: Record<ClassType, { name: string; attack: number }> = {
  DK: { name: 'Kris', attack: 28 }, DW: { name: 'Skull Staff', attack: 18 }, FE: { name: 'Elven Bow', attack: 24 },
};

export function makePotion(potion: PotionType, count = 1): Item {
  const hp = potion === 'hp';
  return {
    id: makeId('potion'), name: hp ? 'Healing Potion' : 'Mana Potion', kind: 'potion', rarity: 'normal', level: 0,
    hasLuck: false, potion, count,
    description: hp ? 'Restores 45% of maximum HP. Quick-use with [1] or click.' : 'Restores 40% of maximum MP. Quick-use with [2] or click.',
  };
}

export function makeJewel(jewel: JewelType): Item {
  const names: Record<JewelType, string> = { bless: 'Jewel of Bless', soul: 'Jewel of Soul', chaos: 'Jewel of Chaos' };
  const desc: Record<JewelType, string> = {
    bless: 'Imbues equipped gear from +0 to +6 with a 100% successful enhancement. Drag it onto equipment, or select it and click a gear slot.',
    soul: 'Enhances equipped gear from +6 to +9. Base success is 50%, +25% with Luck. Failure removes 1 level; failing +8 → +9 resets the item to +0.',
    chaos: 'A volatile catalyst. Load it with one Bless and one Soul into the Chaos Machine [M] to push +9 equipment toward +15.',
  };
  return { id: makeId('jewel'), name: names[jewel], kind: 'jewel', rarity: 'normal', level: 0, hasLuck: false, jewel, description: desc[jewel] };
}

export function createStartingGear(cls: ClassType): Record<ItemSlot, Item | null> {
  const gear = emptyEquipment();
  const w = START_WEAPON[cls];
  gear.weapon = { id: makeId('gear'), name: w.name, kind: 'equipment', rarity: 'normal', level: 0, slot: 'weapon', className: cls, attack: w.attack, hasLuck: false, description: `Starting ${CLASS_CONFIG[cls].name} weapon. Upgrade it with jewels to sharpen its edge.` };
  gear.armor = { id: makeId('gear'), name: cls === 'DW' ? 'Silk Robe' : cls === 'FE' ? 'Leather Armor' : 'Bronze Plate', kind: 'equipment', rarity: 'normal', level: 0, slot: 'armor', className: 'ALL', defense: 16, hasLuck: false, description: 'Sturdy starting armor. Upgrade it with jewels to reinforce its wards.' };
  gear.boots = { id: makeId('gear'), name: 'Traveler Boots', kind: 'equipment', rarity: 'normal', level: 0, slot: 'boots', className: 'ALL', defense: 6, hasLuck: false, description: 'Worn but reliable boots. Upgrade them with jewels.' };
  return gear;
}

export function createStartingInventory(): (Item | null)[] {
  const inv: (Item | null)[] = Array.from({ length: INVENTORY_SIZE }, () => null);
  inv[0] = makePotion('hp', 8); inv[1] = makePotion('mp', 6);
  inv[2] = makeJewel('bless'); inv[3] = makeJewel('bless');
  inv[4] = makeJewel('soul'); inv[5] = makeJewel('soul');
  inv[6] = makeJewel('chaos');
  return inv;
}

const WEAPON_NAMES: Record<ClassType, string[]> = {
  DK: ['Kris', 'Dragon Blade', 'Sword of Destruction'], DW: ['Skull Staff', 'Kundun Staff', 'Staff of Kundun'], FE: ['Elven Bow', 'Runic Bow', 'Divine Bow of Archangel'],
};
const GEAR_NAMES: Record<Exclude<ItemSlot, 'weapon' | 'wings'>, string[]> = {
  offhand: ['Wooden Buckler', 'Bronze Shield', 'Dragon Shield'], helmet: ['Leather Cap', 'Bronze Helm', 'Dragon Helm'],
  armor: ['Leather Armor', 'Scale Armor', 'Dark Soul Armor'], pants: ['Leather Pants', 'Bronze Greaves', 'Dragon Leggings'],
  gloves: ['Leather Gloves', 'Bronze Gauntlets', 'Dragon Gloves'], boots: ['Leather Boots', 'Bronze Boots', 'Dragon Boots'],
};
const WING_NAMES: Record<WingType, string> = { satan: 'Satan Wings', angel: 'Angel Wings', elf: 'Elf Wings' };
const BASE_STATS: Record<ItemSlot, { attack: number; defense: number }> = {
  weapon: { attack: 24, defense: 0 }, offhand: { attack: 0, defense: 9 }, helmet: { attack: 0, defense: 8 }, armor: { attack: 0, defense: 18 },
  pants: { attack: 0, defense: 10 }, gloves: { attack: 0, defense: 5 }, boots: { attack: 0, defense: 6 }, wings: { attack: 0, defense: 6 },
};
const TIER_MULT: Record<1 | 2 | 3, number> = { 1: 1, 2: 1.7, 3: 2.75 };
const WEAPON_FACTOR: Record<ClassType, number> = { DK: 1.18, DW: 0.8, FE: 0.98 };
const SLOT_WEIGHTS: [ItemSlot, number][] = [['weapon', 24], ['offhand', 11], ['helmet', 12], ['armor', 15], ['pants', 11], ['gloves', 12], ['boots', 15]];

function weighted<T>(pairs: [T, number][], rng: () => number): T {
  const total = pairs.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [value, weight] of pairs) { roll -= weight; if (roll <= 0) return value; }
  return pairs[pairs.length - 1][0];
}

export function makeEquipment(slot: ItemSlot, cls: ClassType, tier: 1 | 2 | 3, level: number, rarity: 'normal' | 'excellent', hasLuck: boolean, wingType?: WingType): Item {
  const base = BASE_STATS[slot];
  const factor = slot === 'weapon' ? WEAPON_FACTOR[cls] * TIER_MULT[tier] : slot === 'wings' ? 1 + tier * 0.55 : TIER_MULT[tier];
  const attack = base.attack ? base.attack * factor : 0;
  const defense = base.defense ? base.defense * factor : 0;
  let name: string;
  if (slot === 'wings') { name = WING_NAMES[wingType ?? 'angel']; }
  else if (slot === 'weapon') { name = WEAPON_NAMES[cls][tier - 1]; }
  else { name = GEAR_NAMES[slot][tier - 1]; }
  if (rarity === 'excellent') name = `Excellent ${name}`;
  const description = slot === 'wings'
    ? `${WING_NAMES[wingType ?? 'angel']} — animated wings granting +35% movement speed and +25% damage. Upgrade with jewels to intensify the aura.`
    : `${SLOT_LABELS[slot]}${rarity === 'excellent' ? ' of excellent craftsmanship (+15% base power and +2% crit/excellent rate)' : ''}${hasLuck ? '. Luck: +25% Soul success and +2% Excellent rate' : ''}. Enhance with Bless, Soul and Chaos to raise its power.`;
  return { id: makeId('gear'), name, kind: 'equipment', rarity, level, slot, className: slot === 'weapon' ? cls : 'ALL', attack, defense, hasLuck, wingType: slot === 'wings' ? (wingType ?? 'angel') : undefined, description };
}

export function rollDropItem(tier: 1 | 2 | 3, cls: ClassType, isBoss = false, rng: () => number = Math.random): Item {
  const t = TIER_DROPS[tier];
  const weights: [ItemKindLocal, number][] = isBoss
    ? [['potion', 5], ['jewel', 38], ['equipment', 22], ['wing', 35]]
    : [['potion', t.potion], ['jewel', t.jewel], ['equipment', t.equipment], ['wing', t.wing]];
  const kind = weighted(weights, rng);
  if (kind === 'potion') return makePotion(rng() < 0.64 ? 'hp' : 'mp', 1);
  if (kind === 'jewel') return makeJewel(weighted<JewelType>([['bless', 45], ['soul', 35], ['chaos', 20]], rng));
  const rarity: 'normal' | 'excellent' = rng() < (isBoss ? 0.4 : t.excellentChance) ? 'excellent' : 'normal';
  const maxEnhance = isBoss ? Math.min(10, t.maxEnhance + 1) : t.maxEnhance;
  const level = Math.min(maxEnhance, Math.floor(Math.pow(rng(), 1.35) * (maxEnhance + 1)));
  const hasLuck = rng() < (rarity === 'excellent' ? 0.45 : 0.25);
  if (kind === 'wing') {
    const wingType = weighted<WingType>([['satan', 34], ['angel', 33], ['elf', 33]], rng);
    return makeEquipment('wings', cls, tier, level, rarity, hasLuck, wingType);
  }
  return makeEquipment(weighted(SLOT_WEIGHTS, rng), cls, tier, level, rarity, hasLuck);
}
type ItemKindLocal = 'equipment' | 'jewel' | 'potion' | 'wing';
