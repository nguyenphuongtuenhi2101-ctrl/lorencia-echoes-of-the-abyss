export type ClassType = 'DK' | 'DW' | 'FE';
export type StatKey = 'str' | 'agi' | 'vit' | 'ene';
export type SkillKey = 'Q' | 'W' | 'E';
export type ItemSlot = 'weapon' | 'offhand' | 'helmet' | 'armor' | 'pants' | 'gloves' | 'boots' | 'wings';
export type JewelType = 'bless' | 'soul' | 'chaos';
export type WingType = 'satan' | 'angel' | 'elf';
export type PotionType = 'hp' | 'mp';
export type Rarity = 'normal' | 'excellent';
export type ItemKind = 'equipment' | 'jewel' | 'potion';
export type DamageType = 'physical' | 'magic' | 'support';
export type UpgradeMode = 'bless' | 'soul' | 'chaos';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Stats {
  str: number;
  agi: number;
  vit: number;
  ene: number;
}

export interface DerivedStats {
  minAttack: number;
  maxAttack: number;
  wizardry: number;
  defense: number;
  attackSpeed: number;
  maxHp: number;
  maxMp: number;
  critRate: number;
  excellentRate: number;
  moveSpeed: number;
  damageMult: number;
}

export interface Item {
  id: string;
  name: string;
  kind: ItemKind;
  rarity: Rarity;
  level: number;
  slot?: ItemSlot;
  className?: ClassType | 'ALL';
  attack?: number;
  defense?: number;
  hasLuck: boolean;
  wingType?: WingType;
  jewel?: JewelType;
  potion?: PotionType;
  count?: number;
  description: string;
}

export interface Skill {
  key: SkillKey;
  name: string;
  glyph: string;
  description: string;
  manaCost: number;
  cooldown: number;
  damageMult: number;
  damageType: DamageType;
  color: string;
}

export interface Player {
  cls: ClassType;
  level: number;
  xp: number;
  xpNext: number;
  points: number;
  gold: number;
  stats: Stats;
  derived: DerivedStats;
  hp: number;
  mp: number;
  x: number;
  y: number;
  destination: Vec2 | null;
  targetId: string | null;
  facingX: number;
  facingY: number;
  equipment: Record<ItemSlot, Item | null>;
  inventory: (Item | null)[];
  cooldown: Record<SkillKey, number>;
  attackCooldown: number;
  potionCooldown: number;
  autoTargetDelay: number;
  hitFlash: number;
  attackAnim: number;
  castAnim: number;
  walkPhase: number;
  moving: boolean;
  dead: boolean;
  respawnTimer: number;
  swellTime: number;
  elfBuffTime: number;
  kills: number;
}

export type MonsterKind = 'budge' | 'bull' | 'skeleton' | 'lich' | 'poisonBull' | 'gorgon';
export type MonsterState = 'idle' | 'chase' | 'return' | 'dead';

export interface Monster {
  id: string;
  kind: MonsterKind;
  name: string;
  tier: 1 | 2 | 3;
  level: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  aggroRange: number;
  attackRange: number;
  attackInterval: number;
  xp: number;
  radius: number;
  state: MonsterState;
  attackCooldown: number;
  hitFlash: number;
  attackAnim: number;
  walkPhase: number;
  facingX: number;
  facingY: number;
  isBoss: boolean;
  attackKind: 'melee' | 'ranged';
  respawnTimer: number;
}

export type ProjectileKind = 'energy' | 'arrow' | 'pierce' | 'evilSpirit' | 'enemy';

export interface Projectile {
  id: string;
  owner: 'player' | 'monster';
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  mult: number;
  flatDamage: number;
  targetId: string | null;
  life: number;
  maxLife: number;
  hitIds: string[];
  angle: number;
  originX: number;
  originY: number;
  orbit: number;
  color?: string;
}

export interface GroundDrop {
  id: string;
  x: number;
  y: number;
  item: Item;
  ttl: number;
  maxTtl: number;
  phase: number;
  tier: 1 | 2 | 3;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
  drift: number;
}

export type ParticleKind = 'spark' | 'mote' | 'ring' | 'slash' | 'dust' | 'magic' | 'explosion' | 'heal' | 'teleport';

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: ParticleKind;
  gravity: number;
  drag: number;
  angle: number;
  rot: number;
  vr: number;
  grow: number;
}

export interface UpgradeResult {
  mode: UpgradeMode;
  success: boolean;
  destroyed: boolean;
  before: number;
  after: number | null;
  chance: number;
  message: string;
}
