import type { ClassType, FloatingText, GroundDrop, Item, Monster, Particle, ParticleKind, Player, Projectile, ProjectileKind, SkillKey, Vec2 } from '../types/game';
import { CLASS_CONFIG, POINTS_PER_LEVEL, SKILLS, TIER_DROPS, WORLD, inSafeZone, isWalkable, makeId, rollDropItem, xpForLevel } from '../config/gameConfig';
import { clamp, distance, isoVelocityAngle, normalize } from '../engine/IsoMath';
import type { SoundEngine } from '../audio/SoundEngine';
import { addItem, recalculate } from './StatSystem';
export type MessageKind = 'info' | 'loot' | 'warn' | 'buff' | 'level';
export interface CombatEvents { onMessage(text: string, kind?: MessageKind): void; }
type HitKind = 'normal' | 'crit' | 'excellent';
const KEYS: SkillKey[] = ['Q', 'W', 'E'], TAU = Math.PI * 2, LOOT = 2.9, EVIL_R = 10.8;
export class CombatSystem {
  readonly projectiles: Projectile[] = [];
  readonly drops: GroundDrop[] = [];
  readonly particles: Particle[] = [];
  readonly texts: FloatingText[] = [];
  time = 0;
  private regenFx = 0;
  constructor(private player: Player, readonly monsters: Monster[], private sound: SoundEngine, private events: CombatEvents) {}
  getBoss(): Monster | null { const b = this.monsters.find((m) => m.isBoss); return b && b.state !== 'dead' ? b : null; }
  getTarget(): Monster | undefined { return this.monsters.find((m) => m.id === this.player.targetId && m.state !== 'dead'); }
  setTarget(id: string): void { if (this.player.dead || !this.monsters.some((m) => m.id === id && m.state !== 'dead')) return;
    this.player.targetId = id; this.player.destination = null; }
  moveTo(x: number, y: number): void { if (this.player.dead) return;
    const dest = this.nearestWalkable(x, y);
    if (dest) { this.player.destination = dest; this.player.targetId = null; } }
  private nearestWalkable(x: number, y: number): Vec2 | null { const lim = WORLD.half - 0.8, sx = clamp(x, -lim, lim), sy = clamp(y, -lim, lim);
    if (isWalkable(sx, sy, false)) return { x: sx, y: sy };
    for (let r = 0.4; r <= 3.2; r += 0.4) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, nx = sx + Math.cos(a) * r, ny = sy + Math.sin(a) * r;
      if (isWalkable(nx, ny, false)) return { x: nx, y: ny }; }
    return null; }
  private nearestEnemy(x: number, y: number, maxRange: number): Monster | null { let best: Monster | null = null, bestD = maxRange;
    for (const m of this.monsters) { if (m.state === 'dead') continue; const d = distance(x, y, m.x, m.y); if (d <= bestD) { bestD = d; best = m; } }
    return best; }
  castSkill(key: SkillKey, cursor: Vec2): boolean { const p = this.player;
    if (p.dead) return false;
    const skill = SKILLS[p.cls][key];
    if (p.cooldown[key] > 0) return this.deny(`${skill.name} • ${p.cooldown[key].toFixed(1)}s`);
    if (p.mp < skill.manaCost) return this.deny('Not enough mana');
    if (inSafeZone(p.x, p.y) && skill.damageType !== 'support') return this.deny('The sanctuary wards your weapons');
    if (!this.executeSkill(p.cls, key, cursor)) return false;
    p.mp -= skill.manaCost; p.cooldown[key] = skill.cooldown; p.castAnim = 1;
    return true; }
  private pickTarget(maxRange: number): Monster | null { const p = this.player, cur = this.getTarget();
    if (cur && distance(p.x, p.y, cur.x, cur.y) <= maxRange) return cur;
    const near = this.nearestEnemy(p.x, p.y, maxRange);
    if (near) { p.targetId = near.id; p.destination = null; return near; }
    return null; }
  private deny(msg: string): false { this.floatText(this.player.x, this.player.y, msg, '#ffd0a0', 13, 1.05); this.sound.play('error'); return false; }
  private executeSkill(cls: ClassType, key: SkillKey, cursor: Vec2): boolean { const p = this.player, skill = SKILLS[cls][key], id = `${cls}:${key}`;
    if (id === 'DK:Q') { const m = this.pickTarget(4.2); if (!m) return this.deny('No enemy in reach');
      const dx = m.x - p.x, dy = m.y - p.y; this.facePlayer(dx, dy);
      this.ring(m.x, m.y, '#ffd28a', 20, 2.3, 0.4); this.slash(m.x, m.y, '#ff9c5e', 34, isoVelocityAngle(dx, dy) - 1.1, 2.3, 0.32, 0.35);
      this.slash(p.x, p.y, '#ffd28a', 38, 0, TAU, 0.28, 0.3); this.sparks(m.x, m.y, '#ffd38a', 12, 2.8, 0.42);
      this.damageMonster(m, skill.damageMult, 'physical'); if (m.state !== 'dead') this.knockback(m, dx, dy, 2.8);
      this.sound.play('whoosh'); this.sound.play('heavyHit'); return true; }
    if (id === 'DK:W') { const victims = this.monsters.filter((m) => m.state !== 'dead' && distance(p.x, p.y, m.x, m.y) <= 3.25);
      if (!victims.length) return this.deny('No enemies in reach');
      this.facePlayer(victims[0].x - p.x, victims[0].y - p.y);
      this.ring(p.x, p.y, '#ffb15c', 26, 3.6, 0.46, 'slash'); this.ring(p.x, p.y, '#ff7a47', 42, 2.1, 0.4, 'slash');
      this.ring(p.x, p.y, '#ffe2a0', 20, 2.8, 0.35); this.sparks(p.x, p.y, '#ffc16b', 16, 3, 0.46);
      for (const m of victims) this.damageMonster(m, skill.damageMult, 'physical');
      this.sound.play('whirl'); this.sound.play('heavyHit'); return true; }
    if (id === 'DK:E') { const oldMax = p.derived.maxHp; p.swellTime = 30; recalculate(p);
      p.hp = Math.min(p.derived.maxHp, p.hp + Math.max(0, p.derived.maxHp - oldMax));
      this.floatText(p.x, p.y, '+30% Max HP', '#ffd67d', 17, 1.25); this.ring(p.x, p.y, '#ffd67d', 22, 2.6, 0.6); this.motes(p.x, p.y, '#ffd67d', 14);
      this.sound.play('buff'); return true; }
    if (id === 'DW:Q') { const m = this.pickTarget(13); if (!m) return this.deny('No target in range');
      this.facePlayer(m.x - p.x, m.y - p.y); this.launch('energy', p.x, p.y, m.x - p.x, m.y - p.y, 12.5, skill.damageMult, m.id, 1.8, '#6fd2ff');
      this.ring(p.x, p.y, '#6fd2ff', 13, 1.6, 0.3); this.sparks(p.x, p.y, '#8ee2ff', 7, 1.5, 0.3); this.sound.play('magic'); return true; }
    if (id === 'DW:W') { if (!this.nearestEnemy(p.x, p.y, 10.6)) return this.deny('No enemies nearby');
      for (let i = 0; i < 4; i++) this.pushProjectile({ id: makeId('spirit'), owner: 'player', kind: 'evilSpirit', x: p.x, y: p.y, vx: 0, vy: 0, speed: 6.3,
        mult: skill.damageMult, flatDamage: 0, targetId: null, life: 1.72, maxLife: 1.72, hitIds: [], angle: (i / 4) * TAU + this.time, originX: p.x, originY: p.y, orbit: 0.7, color: i % 2 ? '#b47aff' : '#662d91' });
      this.ring(p.x, p.y, '#9b5de5', 20, 4.2, 0.7); this.sparks(p.x, p.y, '#a46cff', 14, 2.4, 0.55); this.sound.play('evilSpirit'); return true; }
    if (id === 'DW:E') { let dx = cursor.x - p.x, dy = cursor.y - p.y; const want = Math.hypot(dx, dy);
      if (want < 0.2) { dx = p.facingX; dy = p.facingY; }
      const dir = normalize(dx, dy), power = Math.min(want < 0.2 ? 3 : want, 11.5); let dest: Vec2 | null = null;
      for (let f = power; f >= 0.4; f -= 0.3) { const c = { x: p.x + dir.x * f, y: p.y + dir.y * f }; if (isWalkable(c.x, c.y, false)) { dest = c; break; } }
      if (!dest) return this.deny('The shadows are blocked here');
      const ox = p.x, oy = p.y; p.x = dest.x; p.y = dest.y; p.facingX = dir.x; p.facingY = dir.y; p.destination = null; p.targetId = null; p.autoTargetDelay = 1.6;
      this.ring(ox, oy, '#9e8cff', 20, 1.8, 0.35); this.ring(p.x, p.y, '#7ccfff', 16, 2, 0.4);
      this.sparks(ox, oy, '#9e8cff', 10, 1.8, 0.36); this.sparks(p.x, p.y, '#c7e9ff', 9, 1.5, 0.36); this.sound.play('teleport'); return true; }
    if (id === 'FE:Q') { const m = this.pickTarget(13); if (!m) return this.deny('No target in range');
      const dx = m.x - p.x, dy = m.y - p.y, base = Math.atan2(dy, dx); this.facePlayer(dx, dy);
      for (const off of [-0.085, 0, 0.085]) { const a = base + off, sp = 16; this.launch('arrow', p.x + Math.cos(base) * 0.35, p.y + Math.sin(base) * 0.35, Math.cos(a) * sp, Math.sin(a) * sp, sp, skill.damageMult, null, 1.05, '#b9ef95'); }
      this.sparks(p.x, p.y, '#b9ef95', 6, 1.5, 0.26); this.sound.play('bow'); return true; }
    if (id === 'FE:W') { const t = this.getTarget(); let dx = t ? t.x - p.x : cursor.x - p.x, dy = t ? t.y - p.y : cursor.y - p.y;
      if (Math.hypot(dx, dy) < 0.08) { dx = p.facingX; dy = p.facingY; }
      const n = normalize(dx, dy), sp = 23; this.facePlayer(n.x, n.y);
      this.launch('pierce', p.x + n.x * 0.4, p.y + n.y * 0.4, n.x * sp, n.y * sp, sp, skill.damageMult, null, 0.69, '#e2ff9a');
      this.slash(p.x, p.y, '#e2ff9a', 40, isoVelocityAngle(n.x, n.y), 0.7, 0.24, 0.25); this.sparks(p.x, p.y, '#e2ff9a', 8, 2.1, 0.3);
      this.sound.play('pierce'); return true; }
    if (id === 'FE:E') { const before = p.hp; p.elfBuffTime = 30; recalculate(p); p.hp = Math.min(p.derived.maxHp, p.hp + Math.round(p.derived.maxHp * 0.45));
      this.floatText(p.x, p.y, `+${p.hp - before} HP`, '#9ff4c4', 18, 1.3); this.ring(p.x, p.y, '#9ff4c4', 20, 2.8, 0.65); this.motes(p.x, p.y, '#b8ffd0', 16);
      this.sound.play('buff'); return true; }
    return false; }
  update(dt: number): void { if (dt <= 0) return;
    this.time += dt; const p = this.player;
    for (const k of KEYS) p.cooldown[k] = Math.max(0, p.cooldown[k] - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt); p.potionCooldown = Math.max(0, p.potionCooldown - dt);
    p.autoTargetDelay = Math.max(0, p.autoTargetDelay - dt); p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt * 4.6); p.castAnim = Math.max(0, p.castAnim - dt * 4);
    if (p.swellTime > 0) { p.swellTime = Math.max(0, p.swellTime - dt); if (p.swellTime === 0) { recalculate(p); this.floatText(p.x, p.y, 'Swell Life fades', '#ffd67d', 13, 1.0); } }
    if (p.elfBuffTime > 0) { p.elfBuffTime = Math.max(0, p.elfBuffTime - dt); if (p.elfBuffTime === 0) { recalculate(p); this.floatText(p.x, p.y, 'Forest blessing fades', '#9ff4c4', 13, 1.0); } }
    if (p.dead) { p.respawnTimer = Math.max(0, p.respawnTimer - dt); if (p.respawnTimer === 0) this.respawnPlayer(); }
    else { if (inSafeZone(p.x, p.y)) { const wasLow = p.hp < p.derived.maxHp || p.mp < p.derived.maxMp;
        p.hp = Math.min(p.derived.maxHp, p.hp + p.derived.maxHp * 0.12 * dt); p.mp = Math.min(p.derived.maxMp, p.mp + p.derived.maxMp * 0.18 * dt);
        if (wasLow && (this.regenFx -= dt) <= 0) { this.regenFx = 0.28; this.motes(p.x, p.y, p.hp < p.derived.maxHp ? '#8ff3c0' : '#8ccfff', 2); } }
      this.updatePlayer(dt); }
    this.updateMonsters(dt); this.updateProjectiles(dt); this.updateFx(dt); }
  private updatePlayer(dt: number): void { const p = this.player, cfg = CLASS_CONFIG[p.cls];
    if (p.targetId && !this.getTarget()) p.targetId = null;
    if (!p.targetId && !p.destination && !p.moving && p.autoTargetDelay <= 0 && !inSafeZone(p.x, p.y)) { const a = this.nearestEnemy(p.x, p.y, cfg.autoTargetRange); if (a) p.targetId = a.id; }
    const target = this.getTarget();
    if (target) { const dx = target.x - p.x, dy = target.y - p.y, dist = Math.hypot(dx, dy); this.facePlayer(dx, dy);
      const inRange = cfg.attackRange + (cfg.basicKind === 'slash' ? target.radius * 0.45 : 0), stopAt = inSafeZone(p.x, p.y) ? 0.01 : inRange;
      if (dist > stopAt + 0.02) p.moving = this.steerPlayer(target.x, target.y, dt, stopAt);
      else { p.moving = false; if (!inSafeZone(p.x, p.y) && dist <= inRange + 0.25 && p.attackCooldown <= 0) this.basicAttack(target); } } else if (p.destination) { const arrived = !this.steerPlayer(p.destination.x, p.destination.y, dt, 0.14); p.moving = !arrived; if (arrived) p.destination = null; }
    else p.moving = false;
    if (p.moving) p.walkPhase += dt * (p.derived.moveSpeed + p.stats.agi * 0.002) * 1.9; }
  private basicAttack(target: Monster): void { const p = this.player, cfg = CLASS_CONFIG[p.cls], dx = target.x - p.x, dy = target.y - p.y;
    p.attackCooldown = 1 / p.derived.attackSpeed; p.attackAnim = 1; this.facePlayer(dx, dy);
    if (cfg.basicKind === 'slash') { this.sound.play('whoosh'); this.slash(p.x, p.y, '#ffe0ad', 30, isoVelocityAngle(dx, dy), 1.2, 0.25, 0.24);
      this.slash(target.x, target.y, '#ffae6d', 23, isoVelocityAngle(dx, dy) - 0.6, 1.7, 0.24, 0.3); this.sparks(target.x, target.y, '#ffe1b0', 5, 1.8, 0.28);
      this.damageMonster(target, 1, 'physical');
      for (const m of this.monsters) if (m !== target && m.state !== 'dead' && distance(p.x, p.y, m.x, m.y) <= 2.5 && distance(target.x, target.y, m.x, m.y) <= 2.4) this.damageMonster(m, 0.45, 'physical'); } else if (cfg.basicKind === 'energy') { this.launch('energy', p.x, p.y, dx, dy, 11.5, 1, target.id, 1.8, '#8fdcff'); this.sparks(p.x, p.y, '#8fdcff', 3, 1.1, 0.22); this.sound.play('magic'); }
    else { const a = Math.atan2(dy, dx); this.launch('arrow', p.x + Math.cos(a) * 0.3, p.y + Math.sin(a) * 0.3, dx, dy, 16, 1, target.id, 1.05, '#b8e994'); this.sound.play('bow'); } }
  private steerPlayer(gx: number, gy: number, dt: number, stopDist: number): boolean { const p = this.player, b = WORLD.bridge; let tx = gx, ty = gy, routed = false;
    const onLeft = p.x <= b.x1 + 0.05, onRight = p.x >= b.x2 - 0.05;
    if (!onLeft && !onRight) { if (gx < b.x1) { tx = b.x1 - 0.65; ty = 0; routed = true; } else if (gx > b.x2) { tx = b.x2 + 0.65; ty = 0; routed = true; } }
    else if ((onLeft && gx > b.x2) || (onRight && gx < b.x1)) { routed = true; const lane = Math.abs(p.y) <= b.halfWidth - 0.72, atMouth = onLeft ? p.x >= b.x1 - 0.45 : p.x <= b.x2 + 0.45;
      if (!lane || !atMouth) { tx = onLeft ? b.x1 - 0.35 : b.x2 + 0.35; ty = 0; } else { tx = onLeft ? b.x2 + 0.7 : b.x1 - 0.7; ty = 0; } }
    const dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy), stop = routed ? 0.02 : stopDist;
    if (dist <= stop + 1e-4) return false;
    this.facePlayer(dx, dy); const step = Math.min(dist - stop, p.derived.moveSpeed * dt);
    return step > 0 && this.moveEntity(p, (dx / dist) * step, (dy / dist) * step, false); }
  private moveEntity(ent: { x: number; y: number }, dx: number, dy: number, forMonster: boolean): boolean { if (isWalkable(ent.x + dx, ent.y + dy, forMonster)) { ent.x += dx; ent.y += dy; return true; }
    if (isWalkable(ent.x + dx, ent.y, forMonster)) { ent.x += dx; return true; }
    if (isWalkable(ent.x, ent.y + dy, forMonster)) { ent.y += dy; return true; }
    return false; }
  private facePlayer(dx: number, dy: number): void { const l = Math.hypot(dx, dy); if (l > 1e-4) { this.player.facingX = dx / l; this.player.facingY = dy / l; } }
  private faceMonster(m: Monster, dx: number, dy: number): void { const l = Math.hypot(dx, dy); if (l > 1e-4) { m.facingX = dx / l; m.facingY = dy / l; } }
  private updateMonsters(dt: number): void { const p = this.player;
    for (const m of this.monsters) { m.hitFlash = Math.max(0, m.hitFlash - dt); m.attackAnim = Math.max(0, m.attackAnim - dt * 4.2); m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.state === 'dead') { m.respawnTimer -= dt; if (m.respawnTimer <= 0) { m.state = 'idle'; m.hp = m.maxHp; m.x = m.homeX; m.y = m.homeY; m.attackCooldown = 0; m.facingX = 0; m.facingY = 1; } continue; }
      const pDist = distance(m.x, m.y, p.x, p.y), hDist = distance(m.x, m.y, m.homeX, m.homeY);
      if (m.state === 'return') { if (!p.dead && !inSafeZone(p.x, p.y) && pDist <= m.aggroRange * 0.85 && hDist < 12) m.state = 'chase';
        else { if (this.steerMonster(m, m.homeX, m.homeY, dt, 0.2)) m.walkPhase += dt * m.speed * 1.9; m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.2 * dt); if (hDist < 0.45) m.state = 'idle'; continue; } }
      if (m.state === 'idle') { if (!p.dead && !inSafeZone(p.x, p.y) && pDist <= m.aggroRange) { m.state = 'chase'; if (m.isBoss) { this.sound.play('roar'); this.events.onMessage('The Gorgon awakens — her gaze turns toward you.', 'warn'); } } else continue; }
      if (p.dead || inSafeZone(p.x, p.y) || hDist > 22) { m.state = 'return'; continue; }
      const dx = p.x - m.x, dy = p.y - m.y; this.faceMonster(m, dx, dy);
      if (pDist <= m.attackRange + (m.attackKind === 'melee' ? 0.45 : 0)) { if (m.attackCooldown <= 0) { m.attackCooldown = m.attackInterval; m.attackAnim = 1;
          if (m.attackKind === 'ranged') this.fireEnemyBolt(m);
          else { this.slash(p.x, p.y, m.isBoss ? '#b5f06b' : '#ff806b', m.isBoss ? 36 : 24, 0, Math.PI * 1.55, 0.26, 0.3); if (m.isBoss) this.sound.play('heavyHit'); this.damagePlayer(m.attack, m.name); } } } else { const stop = m.attackKind === 'ranged' ? Math.max(1.8, m.attackRange * 0.72) : m.attackRange - 0.2;
        if (this.steerMonster(m, p.x, p.y, dt, stop)) m.walkPhase += dt * m.speed * 1.9; }
      const sx = m.x - p.x, sy = m.y - p.y, sd = Math.hypot(sx, sy), min = 1.2 + m.radius * 0.65;
      if (sd > 1e-4 && sd < min) { const push = min - sd; for (let k = 0; k < push; k += 0.12) { const st = Math.min(0.12, push - k); if (!this.moveEntity(m, (sx / sd) * st, (sy / sd) * st, true)) break; } } } }
  private steerMonster(m: Monster, gx: number, gy: number, dt: number, stopDist: number): boolean { const b = WORLD.bridge, east = m.homeX > b.x2, tx = east ? Math.max(gx, b.x2 + 0.22) : Math.min(gx, b.x1 - 0.22);
    let dx = tx - m.x, dy = gy - m.y; const dist = Math.hypot(dx, dy);
    if (dist <= stopDist + 1e-4) return false;
    dx /= dist; dy /= dist; const step = Math.min(dist - stopDist, m.speed * dt); if (step <= 0) return false;
    this.faceMonster(m, dx, dy); const ox = m.x, moved = this.moveEntity(m, dx * step, dy * step, true);
    if (east && m.x < b.x2 + 0.18) m.x = Math.max(ox, b.x2 + 0.2); if (!east && m.x > b.x1 - 0.18) m.x = Math.min(ox, b.x1 - 0.2);
    return moved; }
  private knockback(m: Monster, dx: number, dy: number, force: number): void { const n = normalize(dx, dy), b = WORLD.bridge, east = m.homeX > b.x2;
    for (let moved = 0; moved < force; moved += 0.18) { const nx = m.x + n.x * 0.18, ny = m.y + n.y * 0.18;
      if (!isWalkable(nx, ny, true) || (east ? nx < b.x2 + 0.25 : nx > b.x1 - 0.25)) break; m.x = nx; m.y = ny; } }
  private fireEnemyBolt(m: Monster): void { const p = this.player, n = normalize(p.x - m.x, p.y - m.y), sp = 8.2;
    this.pushProjectile({ id: makeId('bolt'), owner: 'monster', kind: 'enemy', x: m.x, y: m.y, vx: n.x * sp, vy: n.y * sp, speed: sp, mult: 0, flatDamage: Math.round(m.attack * 0.92), targetId: null, life: 2.4, maxLife: 2.4, hitIds: [], angle: Math.atan2(n.y, n.x), originX: m.x, originY: m.y, orbit: 0, color: '#d28cff' });
    this.ring(m.x, m.y, '#c07bff', 12, 1.6, 0.3); this.sound.play('magic'); }
  private pushProjectile(pr: Projectile): Projectile { this.projectiles.push(pr); return pr; }
  private launch(kind: ProjectileKind, x: number, y: number, dx: number, dy: number, speed: number, mult: number, targetId: string | null, life: number, color: string): Projectile { const n = normalize(dx, dy);
    return this.pushProjectile({ id: makeId('proj'), owner: 'player', kind, x, y, vx: n.x * speed, vy: n.y * speed, speed, mult, flatDamage: 0, targetId, life, maxLife: life, hitIds: [], angle: Math.atan2(n.y, n.x), originX: x, originY: y, orbit: 0, color }); }
  private updateProjectiles(dt: number): void { const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) { const pr = this.projectiles[i]; let dead = (pr.life -= dt) <= 0;
      if (!dead && pr.owner === 'monster') { pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        if (inSafeZone(pr.x, pr.y) || Math.abs(pr.x) > WORLD.half + 2 || Math.abs(pr.y) > WORLD.half + 2) dead = true;
        else if (!p.dead && distance(pr.x, pr.y, p.x, p.y) <= 0.64) { this.ring(pr.x, pr.y, pr.color ?? '#d28cff', 11, 1.8, 0.3); this.damagePlayer(pr.flatDamage, 'a dark bolt'); dead = true; } } else if (!dead && pr.kind === 'evilSpirit') { pr.orbit += pr.speed * dt; pr.angle += 3.25 * dt; pr.x = pr.originX + Math.cos(pr.angle) * pr.orbit; pr.y = pr.originY + Math.sin(pr.angle) * pr.orbit;
        dead = pr.orbit > EVIL_R || this.hitMonsters(pr, 0.48, false); } else if (!dead) { if (pr.kind === 'energy' && pr.targetId) { const t = this.monsters.find((m) => m.id === pr.targetId && m.state !== 'dead');
          if (t) { const dx = t.x - pr.x, dy = t.y - pr.y, d = Math.hypot(dx, dy) || 1; pr.vx = (dx / d) * pr.speed; pr.vy = (dy / d) * pr.speed; pr.angle = Math.atan2(pr.vy, pr.vx); } }
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        dead = Math.abs(pr.x) > WORLD.half + 2 || Math.abs(pr.y) > WORLD.half + 2 || this.hitMonsters(pr, pr.kind === 'pierce' ? 0.46 : pr.kind === 'energy' ? 0.5 : 0.3, pr.kind !== 'pierce'); }
      if (dead) this.projectiles.splice(i, 1); } }
  private hitMonsters(pr: Projectile, pad: number, stopAfterHit: boolean): boolean { for (const m of this.monsters) { if (m.state === 'dead' || pr.hitIds.includes(m.id) || distance(pr.x, pr.y, m.x, m.y) > m.radius + pad) continue;
      pr.hitIds.push(m.id);
      if (pr.color) this.sparks(pr.x, pr.y, pr.color, 6, 2.2, 0.34); this.ring(pr.x, pr.y, pr.color ?? '#ffe0a3', 10, 1.9, 0.28);
      this.damageMonster(m, pr.mult, pr.kind === 'energy' || pr.kind === 'evilSpirit' ? 'magic' : 'physical');
      if (stopAfterHit) return true; }
    return false; }
  private rollPlayerDamage(mult: number, type: 'physical' | 'magic', defense: number): { amount: number; kind: HitKind } { const d = this.player.derived, roll = Math.random() * 100, excellent = roll < d.excellentRate, crit = !excellent && roll < d.excellentRate + d.critRate;
    let base = (type === 'magic' ? d.wizardry : d.minAttack + Math.random() * (d.maxAttack - d.minAttack)) * mult * d.damageMult;
    base = excellent ? base * 1.2 : (crit ? base * 1.65 : base) * (100 / (100 + Math.max(0, defense) * 1.6));
    return { amount: Math.max(1, Math.round(base)), kind: excellent ? 'excellent' : crit ? 'crit' : 'normal' }; }
  private damageMonster(m: Monster, mult: number, type: 'physical' | 'magic'): number { if (m.state === 'dead' || this.player.dead) return 0;
    const hit = this.rollPlayerDamage(mult, type, m.defense), color = hit.kind === 'excellent' ? '#6dff8f' : hit.kind === 'crit' ? '#5cc6ff' : '#fff3dd';
    m.hp -= hit.amount; m.hitFlash = 0.16; if (m.state === 'idle' || m.state === 'return') m.state = 'chase';
    this.floatText(m.x + (Math.random() - 0.5) * 0.5, m.y + (Math.random() - 0.5) * 0.3, `${hit.amount}`, color, hit.kind === 'excellent' ? 23 : hit.kind === 'crit' ? 21 : 17);
    if (hit.kind !== 'normal') { this.sparks(m.x, m.y, color, hit.kind === 'excellent' ? 10 : 6, 2.4, 0.4); this.ring(m.x, m.y, color, 14, 1.8, 0.34); }
    this.sound.play('hit'); if (m.hp <= 0) this.killMonster(m);
    return hit.amount; }
  private damagePlayer(raw: number, source: string): void { const p = this.player; if (p.dead || inSafeZone(p.x, p.y)) return;
    const dmg = Math.max(1, Math.round(raw * (0.9 + Math.random() * 0.2) * (100 / (100 + p.derived.defense * 1.6))));
    p.hp = Math.max(0, p.hp - dmg); p.hitFlash = 0.22; this.floatText(p.x + (Math.random() - 0.5) * 0.35, p.y, `-${dmg}`, '#ff7269', 16);
    this.sparks(p.x, p.y, '#ff5c52', 5, 1.3, 0.3); this.sound.play('hurt'); if (p.hp <= 0) this.killPlayer(source); }
  private killPlayer(source: string): void { const p = this.player; p.dead = true; p.hp = 0; p.mp = 0; p.respawnTimer = WORLD.respawnDelay; p.destination = null; p.targetId = null; p.moving = false; p.swellTime = 0; p.elfBuffTime = 0;
    recalculate(p); p.hp = 0; for (const m of this.monsters) if (m.state === 'chase') m.state = 'return';
    this.ring(p.x, p.y, '#ff5a4d', 22, 2.8, 0.7); this.floatText(p.x, p.y, 'YOU HAVE FALLEN', '#ff8d83', 20, 1.5);
    this.events.onMessage(`Slain by ${source}. The fountain calls you back...`, 'warn'); }
  private respawnPlayer(): void { const p = this.player; recalculate(p); p.dead = false; p.x = WORLD.respawnX; p.y = WORLD.respawnY; p.hp = p.derived.maxHp; p.mp = p.derived.maxMp;
    p.hitFlash = 0; p.moving = false; p.destination = null; p.targetId = null; p.attackCooldown = 0; p.autoTargetDelay = 1; for (const k of KEYS) p.cooldown[k] = 0;
    this.ring(p.x, p.y, '#7ee8ff', 24, 2.8, 0.8); this.motes(p.x, p.y, '#a9edff', 14); this.sound.play('heal');
    this.events.onMessage('The healing fountain restores you. Return to the hunt.', 'buff'); }
  private killMonster(m: Monster): void { const p = this.player; m.hp = 0; m.state = 'dead'; m.respawnTimer = m.isBoss ? 32 : 10 + Math.random() * 5 + (m.tier - 1) * 2; if (p.targetId === m.id) p.targetId = null; p.kills++;
    this.ring(m.x, m.y, '#d8c6a6', 14, 2.2, 0.45); this.sparks(m.x, m.y, '#caa56a', 10, 2.4, 0.52); this.floatText(m.x, m.y, `+${m.xp} XP`, '#f0cf83', 14, 1.1); this.sound.play('monsterDeath');
    if (m.isBoss) { this.sparks(m.x, m.y, '#b5ff6e', 28, 4, 0.9); this.ring(m.x, m.y, '#b4ff6e', 30, 3.2, 0.85); this.events.onMessage('The Gorgon falls! Treasures spill across Shadow Reach.', 'level'); }
    this.gainXp(m.xp); this.spawnDrops(m); }
  private gainXp(amount: number): void { const p = this.player; p.xp += amount; let leveled = false;
    while (p.xp >= p.xpNext) { p.xp -= p.xpNext; p.level++; p.points += POINTS_PER_LEVEL; p.xpNext = xpForLevel(p.level); leveled = true; }
    if (!leveled) return;
    const d = recalculate(p); p.hp = d.maxHp; p.mp = d.maxMp; this.ring(p.x, p.y, '#ffe08a', 24, 2.8, 0.8); this.sparks(p.x, p.y, '#ffe08a', 20, 2.7, 0.78);
    this.floatText(p.x, p.y, 'LEVEL UP!', '#ffe08a', 23, 1.6); this.sound.play('levelup');
    this.events.onMessage(`LEVEL UP — you are now Level ${p.level}! +${POINTS_PER_LEVEL} attribute points. Press [C] to allocate.`, 'level'); }
  private itemLabel(item: Item): string { return item.kind === 'equipment' ? `${item.name} +${item.level}` : item.kind === 'potion' ? `${item.name} ×${item.count ?? 1}` : item.name; }
  private spawnDrops(m: Monster): void { const t = TIER_DROPS[m.tier], rolls = m.isBoss ? 2 : Math.random() < t.dropChance ? 1 : 0;
    for (let i = 0; i < rolls; i++) { const item = rollDropItem(m.tier, this.player.cls, m.isBoss && i === 0), a = Math.random() * TAU, r = 0.45 + Math.random() * 0.7;
      let x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r; if (!isWalkable(x, y, false)) { x = m.x; y = m.y; }
      this.drops.push({ id: makeId('drop'), x, y, item, ttl: 75, maxTtl: 75, phase: Math.random() * TAU, tier: m.tier });
      if (item.kind === 'jewel') { this.sound.play('ting'); this.events.onMessage(`TING! A ${item.name} hits the ground.`, 'loot'); }
      else if (item.slot === 'wings') { this.sound.play('ting'); this.events.onMessage(`${item.name} flutter down from ${m.name}!`, 'loot'); }
      else if (item.rarity === 'excellent') this.events.onMessage(`${item.name} +${item.level} drops from ${m.name}!`, 'loot'); } }
  pickup(id: string): boolean { const p = this.player; if (p.dead) return false;
    const index = this.drops.findIndex((d) => d.id === id), drop = this.drops[index];
    if (!drop || distance(p.x, p.y, drop.x, drop.y) > LOOT + 0.3) return false;
    if (!addItem(p, drop.item)) { this.events.onMessage('Inventory full — make room before looting.', 'warn'); this.floatText(p.x, p.y, 'Inventory full', '#ffc29c', 14); return false; }
    this.drops.splice(index, 1); this.floatText(p.x, p.y, `+ ${drop.item.name}`, drop.item.kind === 'jewel' ? '#9ce8ff' : drop.item.rarity === 'excellent' || drop.item.slot === 'wings' ? '#ffd67a' : '#fff0cc', 14, 1.2);
    this.sound.play(drop.item.kind === 'potion' ? 'loot' : 'equip'); this.events.onMessage(`${this.itemLabel(drop.item)} added to your inventory.`, 'loot');
    return true; }
  lootNearby(): number { const p = this.player; if (p.dead) return 0;
    const near = this.drops.filter((d) => distance(p.x, p.y, d.x, d.y) <= LOOT).sort((a, b) => distance(p.x, p.y, a.x, a.y) - distance(p.x, p.y, b.x, b.y));
    if (!near.length) { this.floatText(p.x, p.y, 'Nothing within reach to loot', '#d7cfbf', 13, 1.0); return 0; }
    const names: string[] = []; let full = false;
    for (const drop of near) { if (!addItem(p, drop.item)) { full = true; continue; }
      this.drops.splice(this.drops.indexOf(drop), 1); names.push(this.itemLabel(drop.item));
      if (drop.item.kind === 'jewel' || drop.item.slot === 'wings' || drop.item.rarity === 'excellent') this.floatText(p.x, p.y, `+ ${drop.item.name}`, '#ffe08a', 15, 1.25);
      this.sound.play(drop.item.kind === 'potion' ? 'loot' : 'equip'); }
    if (names.length) { this.events.onMessage(`Looted: ${names.join(', ')}.`, 'loot'); this.floatText(p.x, p.y, names.length > 1 ? `Looted ${names.length} items` : 'Looted item', '#fff0cc', 14, 1.0); }
    if (full) this.events.onMessage('Inventory full — some loot remains on the ground.', 'warn');
    return names.length; }
  floatText(x: number, y: number, text: string, color: string, size = 16, life = 1.1): void { if (this.texts.length > 110) this.texts.splice(0, 25);
    this.texts.push({ id: makeId('txt'), x, y, text, color, life, maxLife: life, size, drift: (Math.random() - 0.5) * 0.45 }); }
  private fx(kind: ParticleKind, x: number, y: number, color: string, size: number, life: number, opt: { vx?: number; vy?: number; gravity?: number; drag?: number; angle?: number; rot?: number; grow?: number; vr?: number } = {}): void { if (this.particles.length > 520) this.particles.splice(0, 70);
    this.particles.push({ id: makeId('fx'), x, y, vx: opt.vx ?? 0, vy: opt.vy ?? 0, life, maxLife: life, size, color, kind, gravity: opt.gravity ?? 0, drag: opt.drag ?? 0, angle: opt.angle ?? 0, rot: opt.rot ?? 0, grow: opt.grow ?? 0, vr: opt.vr ?? 0 }); }
  ring(x: number, y: number, color: string, size: number, grow: number, life: number, kind: ParticleKind = 'ring', sweep = TAU): void { this.fx(kind, x, y, color, size, life, { grow, rot: sweep, angle: kind === 'slash' ? Math.random() * TAU : 0 }); }
  private slash(x: number, y: number, color: string, size: number, angle: number, sweep: number, life: number, grow = 0.18): void { this.fx('slash', x, y, color, size, life, { angle, rot: sweep, grow }); }
  sparks(x: number, y: number, color: string, count: number, speed = 2.4, life = 0.42): void { for (let i = 0; i < count; i++) { const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.85);
      this.fx('spark', x + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.25, color, 2 + Math.random() * 2.2, life * (0.65 + Math.random() * 0.55), { vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 2.8, drag: 0.9, vr: (Math.random() - 0.5) * 9 }); } }
  private motes(x: number, y: number, color: string, count: number): void { for (let i = 0; i < count; i++) { const rise = 0.5 + Math.random() * 0.55, tilt = (Math.random() - 0.5) * 0.35;
      this.fx('mote', x + (Math.random() - 0.5) * 1.1, y + (Math.random() - 0.5) * 0.8, color, 2 + Math.random() * 2.6, 0.85 + Math.random() * 0.6, { vx: -rise + tilt, vy: -rise - tilt, drag: 0.35 }); } }
  private updateFx(dt: number): void { for (let i = this.particles.length - 1; i >= 0; i--) { const p = this.particles[i]; if ((p.life -= dt) <= 0) { this.particles.splice(i, 1); continue; }
      p.vx += p.gravity * dt; p.vy += p.gravity * dt; const drag = Math.max(0, 1 - p.drag * dt); p.vx *= drag; p.vy *= drag; p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.vr * dt; }
    for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.life -= dt; t.x += t.drift * dt; if (t.life <= 0) this.texts.splice(i, 1); }
    for (let i = this.drops.length - 1; i >= 0; i--) if ((this.drops[i].ttl -= dt) <= 0) this.drops.splice(i, 1); } }
