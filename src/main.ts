import { CLASS_CONFIG, ENHANCE_RATES, POTION_COOLDOWN, POTION_HEAL, SLOT_LABELS, createMonsters, zoneNameAt } from './config/gameConfig';
import type { ClassType, GroundDrop, ItemSlot, JewelType, Monster, Player, PotionType, SkillKey, StatKey, UpgradeResult } from './types/game';
import { SoundEngine } from './audio/SoundEngine';
import { damp, distance, isoToScreen, screenToIso } from './engine/IsoMath';
import { WorldRenderer, type Camera } from './engine/WorldRenderer';
import { EntityVFXRenderer } from './engine/EntityVFXRenderer';
import { CombatSystem } from './systems/CombatSystem';
import { EnhancementSystem } from './systems/EnhancementSystem';
import { consumePotion, countPotions, createPlayer, potionHealAmount, recalculate, spendStatPoint } from './systems/StatSystem';
import { UIManager, type UIActions } from './ui/UIManager';

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const rawCtx = canvas.getContext('2d', { alpha: false });
if (!rawCtx) throw new Error('Canvas 2D is unavailable in this browser.');
const ctx: CanvasRenderingContext2D = rawCtx;
const sound = new SoundEngine();
const world = new WorldRenderer();
const vfx = new EntityVFXRenderer();
let ui!: UIManager;
let player: Player | null = null;
let combat: CombatSystem | null = null;
const camera: Camera = { x: 0, y: -20 };
const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
let mouseWorld = { x: 0, y: 0 };
let viewW = window.innerWidth, viewH = window.innerHeight, dpr = 1;
let pendingDropId: string | null = null;
let lastFrame = performance.now(), accumulator = 0;
const STEP = 1 / 60, TAU = Math.PI * 2;

function resize(): void {
  viewW = window.innerWidth; viewH = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(viewW * dpr)); canvas.height = Math.max(1, Math.floor(viewH * dpr));
  canvas.style.width = `${viewW}px`; canvas.style.height = `${viewH}px`;
}
function clientToWorld(mx: number, my: number) { return screenToIso(mx - viewW / 2 + camera.x, my - viewH / 2 + camera.y); }
function updateMouseWorld(): void { mouseWorld = clientToWorld(mouse.x, mouse.y); }

function equipFromInventory(idx: number, targetSlot?: ItemSlot): string | void {
  const p = player; if (!p) return;
  const it = p.inventory[idx]; if (!it || p.dead) return;
  if (it.kind === 'potion') return useInventoryItem(idx);
  if (it.kind === 'jewel') { if (targetSlot) { applyJewel(idx, targetSlot); return; } return 'Select an equipped item to apply this jewel, or drag it onto one.'; }
  if (!it.slot) return 'This item cannot be equipped.';
  if (it.className && it.className !== 'ALL' && it.className !== p.cls) { sound.play('error'); return `${it.name} can only be wielded by a ${CLASS_CONFIG[it.className].name}.`; }
  if (targetSlot && it.slot !== targetSlot) { sound.play('error'); return `${it.name} belongs in the ${SLOT_LABELS[it.slot]} slot.`; }
  const old = p.equipment[it.slot] ?? null;
  p.equipment[it.slot] = it; p.inventory[idx] = old; recalculate(p); sound.play('equip');
  return `Equipped ${it.name}${it.level > 0 ? ` +${it.level}` : ''}.`;
}

function useInventoryItem(idx: number): string | void {
  const p = player; if (!p) return;
  const it = p.inventory[idx]; if (!it) return;
  if (it.kind === 'potion' && it.potion) return usePotion(it.potion);
  if (it.kind === 'jewel') return 'Equip gear in the Inventory, then click a gear slot to apply this jewel.';
  return equipFromInventory(idx);
}

function usePotion(kind: PotionType): string | void {
  const p = player; if (!p || !combat) return;
  if (p.dead) return 'You cannot drink while fallen.';
  if (p.potionCooldown > 0) return 'The potion is still settling.';
  if (countPotions(p, kind) <= 0) return `No ${kind === 'hp' ? 'Healing' : 'Mana'} Potions left.`;
  const max = kind === 'hp' ? p.derived.maxHp : p.derived.maxMp, current = kind === 'hp' ? p.hp : p.mp;
  if (current >= max - 0.5) return kind === 'hp' ? 'You are already at full health.' : 'Your mana is already full.';
  consumePotion(p, kind);
  const healed = Math.min(max - current, potionHealAmount(p, kind, POTION_HEAL[kind]));
  if (kind === 'hp') p.hp += healed; else p.mp += healed;
  p.potionCooldown = POTION_COOLDOWN;
  sound.play('potion');
  combat.floatText(p.x, p.y, `+${Math.round(healed)} ${kind === 'hp' ? 'HP' : 'MP'}`, kind === 'hp' ? '#7cffab' : '#8dccff', 15, 1.05);
}

function unequipSlot(slot: ItemSlot): void {
  const p = player; if (!p) return;
  const it = p.equipment[slot]; if (!it) return;
  const empty = p.inventory.findIndex((x) => x === null);
  if (empty < 0) { sound.play('error'); ui.notify('Inventory full — make room before unequipping.', 'warn'); return; }
  p.equipment[slot] = null; p.inventory[empty] = it; recalculate(p); sound.play('equip');
}

function applyJewel(invIdx: number, slot: ItemSlot): void {
  const p = player; if (!p || !combat) return;
  const jewel = p.inventory[invIdx], target = p.equipment[slot];
  const fail = (msg: string): void => { sound.play('error'); ui.notify(msg, 'warn'); };
  if (!jewel || jewel.kind !== 'jewel' || !jewel.jewel) return;
  if (!target) { fail(`Equip an item in the ${SLOT_LABELS[slot]} slot before applying ${jewel.name}.`); return; }
  if (jewel.jewel === 'chaos') { fail('Jewel of Chaos cannot be used directly. Load it into the Chaos Machine [M] with one Bless and one Soul.'); return; }
  if (!EnhancementSystem.canApply(jewel.jewel, target)) {
    fail(jewel.jewel === 'bless' ? `Jewel of Bless only works on gear below +${ENHANCE_RATES.blessMax}.` : `Jewel of Soul requires gear between +${ENHANCE_RATES.soulMin} and +${ENHANCE_RATES.soulMax}.`);
    return;
  }
  const mode = jewel.jewel, result = EnhancementSystem.apply(mode, target, Math.random);
  if (!result) { fail('The jewel cannot be applied to this item.'); return; }
  p.inventory[invIdx] = null;
  recalculate(p);
  sound.play(result.success ? 'enchant' : 'soulFail');
  combat.floatText(p.x, p.y, result.success ? (mode === 'bless' ? `BLESS · +${result.after}` : `SOUL · +${result.after}`) : 'SOUL FAILED', result.success ? '#ffe08a' : '#ff9e8f', 18, 1.45);
  combat.ring(p.x, p.y, result.success ? '#ffe08a' : '#b36bff', 18, result.success ? 2.5 : 1.4, 0.6);
  if (result.success) combat.sparks(p.x, p.y, result.after !== null && result.after >= 11 ? '#ffd66a' : '#a8ecff', 16, 2.4, 0.65);
  ui.notify(result.message, result.success ? 'loot' : 'warn');
}

function chaosCombine(slot: ItemSlot, mats: number[]): UpgradeResult | string | void {
  const p = player; if (!p || !combat) return;
  const target = p.equipment[slot];
  if (!target) return 'Offer an equipped item to the machine.';
  if (!EnhancementSystem.canApply('chaos', target)) { sound.play('error'); return `The machine only accepts equipment from +${ENHANCE_RATES.chaosMin} to +${ENHANCE_RATES.chaosMax}.`; }
  if (new Set(mats).size !== 3) { sound.play('error'); return 'Load one distinct Jewel of Bless, Jewel of Soul and Jewel of Chaos.'; }
  const items = mats.map((i) => p.inventory[i]);
  for (const need of ['bless', 'soul', 'chaos'] as JewelType[]) if (!items.some((it) => it?.kind === 'jewel' && it.jewel === need)) { sound.play('error'); return `The machine still needs a Jewel of ${need[0].toUpperCase() + need.slice(1)}.`; }
  const result = EnhancementSystem.apply('chaos', target, Math.random);
  if (!result) { sound.play('error'); return 'The machine rejects this offering.'; }
  for (const idx of mats) p.inventory[idx] = null;
  if (result.destroyed) p.equipment[slot] = null;
  recalculate(p);
  sound.play('chaosTension');
  window.setTimeout(() => sound.play(result.success ? 'chaosSuccess' : 'chaosExplosion'), 650);
  combat.floatText(p.x, p.y, result.success ? `CHAOS FORGED · +${result.after}` : 'ITEM DESTROYED', result.success ? '#ffe08a' : '#ff7a6f', 20, 1.8);
  combat.sparks(p.x, p.y, result.success ? '#ffd66a' : '#ff5a4a', 24, 3.2, 0.85);
  if (result.success) combat.ring(p.x, p.y, '#ffd66a', 24, 3, 0.85);
  return result;
}

function startGame(cls: ClassType): void {
  sound.unlock();
  player = createPlayer(cls);
  combat = new CombatSystem(player, createMonsters(), sound, { onMessage: (text, kind) => ui.notify(text, kind ?? 'info') });
  const s = isoToScreen(player.x, player.y); camera.x = s.x; camera.y = s.y - 34;
  pendingDropId = null; accumulator = 0; lastFrame = performance.now();
  canvas.style.cursor = 'crosshair';
  ui.beginGame(player);
  updateMouseWorld();
  ui.notify(`Welcome to Lorencia, ${CLASS_CONFIG[cls].name}. The courtyard is sanctuary — step beyond it to hunt.`, 'buff');
}

function onCanvasClick(e: MouseEvent): void {
  if (!player || !combat || ui.blocksGameplay()) return;
  const mx = e.clientX, my = e.clientY; mouse.x = mx; mouse.y = my; updateMouseWorld();
  const monster = monsterAtScreen(mx, my);
  if (monster) { pendingDropId = null; combat.setTarget(monster.id); return; }
  const drop = dropAtScreen(mx, my);
  if (drop) {
    if (distance(player.x, player.y, drop.x, drop.y) <= 3.2) { combat.pickup(drop.id); pendingDropId = null; }
    else { pendingDropId = drop.id; combat.moveTo(drop.x, drop.y); }
    return;
  }
  pendingDropId = null; combat.moveTo(mouseWorld.x, mouseWorld.y);
}

function screenOf(x: number, y: number) { const s = isoToScreen(x, y); return { x: s.x - camera.x + viewW / 2, y: s.y - camera.y + viewH / 2 }; }
function monsterAtScreen(mx: number, my: number): Monster | null {
  if (!combat) return null;
  let best: Monster | null = null, bestScore = Infinity;
  for (const m of combat.monsters) {
    if (m.state === 'dead') continue;
    const s = screenOf(m.x, m.y), rx = m.isBoss ? 64 : 34 + m.radius * 7, ry = m.isBoss ? 92 : 52, cy = s.y - (m.isBoss ? 76 : m.kind === 'lich' ? 54 : 40);
    const q = ((mx - s.x) / rx) ** 2 + ((my - cy) / ry) ** 2;
    if (q <= 1 && q < bestScore) { best = m; bestScore = q; }
  }
  return best;
}
function dropAtScreen(mx: number, my: number): GroundDrop | null {
  if (!combat) return null;
  let best: GroundDrop | null = null, bestD = Infinity;
  for (const d of combat.drops) {
    const s = screenOf(d.x, d.y), dx = mx - s.x, dy = my - (s.y - 28), q = dx * dx + dy * dy;
    if (Math.abs(dx) <= 34 && dy >= -62 && dy <= 28 && q < bestD) { best = d; bestD = q; }
  }
  return best;
}

window.addEventListener('resize', resize);
window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; updateMouseWorld(); });
canvas.addEventListener('click', onCanvasClick);
window.addEventListener('keydown', (e) => {
  if (e.repeat) { if (e.code === 'Space' || ['q', 'w', 'e', '1', '2'].includes(e.key.toLowerCase())) e.preventDefault(); return; }
  const k = e.key.toLowerCase();
  if (!player || !combat) { if (e.key === 'Enter') { e.preventDefault(); ui.enterSelected(); } return; }
  if (e.key === 'Escape') { ui.closeModal(); return; }
  if (k === 'c') { e.preventDefault(); ui.toggleModal('char'); return; }
  if (k === 'i') { e.preventDefault(); ui.toggleModal('inv'); return; }
  if (k === 'm') { e.preventDefault(); ui.toggleModal('chaos'); return; }
  if (ui.blocksGameplay()) { if (e.code === 'Space') e.preventDefault(); return; }
  updateMouseWorld();
  if (k === 'q' || k === 'w' || k === 'e') { e.preventDefault(); combat.castSkill(k.toUpperCase() as SkillKey, mouseWorld); return; }
  if (k === '1' || k === '2') { e.preventDefault(); const msg = usePotion(k === '1' ? 'hp' : 'mp'); if (msg) ui.notify(msg, 'info'); return; }
  if (e.code === 'Space') { e.preventDefault(); combat.lootNearby(); }
});

const actions: UIActions = {
  onStart: (cls) => startGame(cls),
  onToggleMute: () => { sound.unlock(); return sound.toggleMute(); },
  onSpendStat: (stat: StatKey) => { if (player && spendStatPoint(player, stat)) sound.play('ui'); else sound.play('error'); },
  onEquipItem: (idx, slot) => equipFromInventory(idx, slot),
  onUnequip: (slot) => unequipSlot(slot),
  onUseItem: (idx) => useInventoryItem(idx),
  onUsePotion: (kind) => usePotion(kind),
  onApplyJewel: (idx, slot) => applyJewel(idx, slot),
  onChaosCombine: (slot, mats) => chaosCombine(slot, mats),
};
ui = new UIManager(actions);
resize();

function drawWorldAndProps(now: number): void {
  const cam: Camera = { x: Math.sin(now * 0.13) * 64, y: -20 + Math.sin(now * 0.21) * 10 };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#05080d'; ctx.fillRect(0, 0, viewW, viewH);
  world.render(ctx, cam, now, viewW, viewH);
  const ox = viewW / 2 - cam.x, oy = viewH / 2 - cam.y;
  for (const prop of world.getProps()) { const s = isoToScreen(prop.x, prop.y), sx = s.x + ox, sy = s.y + oy; if (sx > -240 && sx < viewW + 240 && sy > -300 && sy < viewH + 180) world.drawProp(ctx, prop, sx, sy, now); }
  world.renderAtmosphere(ctx, now, viewW, viewH);
}

function render(now: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!player || !combat) { drawWorldAndProps(now); return; }
  const t = combat.time, p = player, c = combat;
  ctx.fillStyle = '#05080d'; ctx.fillRect(0, 0, viewW, viewH);
  world.render(ctx, camera, t, viewW, viewH);
  const ox = viewW / 2 - camera.x, oy = viewH / 2 - camera.y;
  const inView = (sx: number, sy: number, mx = 190, mt = 280, mb = 200) => sx > -mx && sx < viewW + mx && sy > -mt && sy < viewH + mb;
  const draws: { d: number; fn: () => void }[] = [];
  for (const prop of world.getProps()) { const s = isoToScreen(prop.x, prop.y), sx = s.x + ox, sy = s.y + oy; if (!inView(sx, sy, 240, 320, 190)) continue; draws.push({ d: prop.x + prop.y, fn: () => world.drawProp(ctx, prop, sx, sy, t) }); }
  for (const m of c.monsters) {
    if (m.state === 'dead') continue;
    const s = isoToScreen(m.x, m.y), sx = s.x + ox, sy = s.y + oy; if (!inView(sx, sy)) continue;
    draws.push({ d: m.x + m.y, fn: () => vfx.drawMonster(ctx, m, sx, sy, t) });
  }
  for (const drop of c.drops) { const s = isoToScreen(drop.x, drop.y), sx = s.x + ox, sy = s.y + oy; if (!inView(sx, sy, 120, 220, 100)) continue; draws.push({ d: drop.x + drop.y, fn: () => vfx.drawDrop(ctx, drop, sx, sy, t) }); }
  if (!p.dead) { const s = isoToScreen(p.x, p.y), sx = s.x + ox, sy = s.y + oy; draws.push({ d: p.x + p.y + 0.01, fn: () => vfx.drawHero(ctx, p, sx, sy, t) }); }
  const target = c.getTarget();
  if (target) {
    const s = isoToScreen(target.x, target.y), sx = s.x + ox, sy = s.y + oy, r = 30 + target.radius * 9 + Math.sin(t * 5) * 2;
    draws.push({ d: target.x + target.y - 0.02, fn: () => { ctx.save(); ctx.strokeStyle = target.isBoss ? 'rgba(170,255,100,.75)' : 'rgba(255,122,86,.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, sy + 1, r, r * 0.46, 0, 0, TAU); ctx.stroke(); ctx.restore(); } });
  }
  draws.sort((a, b) => a.d - b.d); for (const item of draws) item.fn();
  for (const pr of c.projectiles) { const s = isoToScreen(pr.x, pr.y); if (inView(s.x + ox, s.y + oy, 120, 140, 120)) vfx.drawProjectile(ctx, pr, s.x + ox, s.y + oy, t); }
  for (const pa of c.particles) { const s = isoToScreen(pa.x, pa.y); if (inView(s.x + ox, s.y + oy, 120, 140, 120)) vfx.drawParticle(ctx, pa, s.x + ox, s.y + oy); }
  for (const ft of c.texts) { const s = isoToScreen(ft.x, ft.y); if (inView(s.x + ox, s.y + oy, 160, 160, 100)) vfx.drawFloatingText(ctx, ft, s.x + ox, s.y + oy); }
  world.renderAtmosphere(ctx, t, viewW, viewH);
  if (p.hitFlash > 0) { ctx.fillStyle = `rgba(170,18,18,${Math.min(0.12, p.hitFlash * 0.5)})`; ctx.fillRect(0, 0, viewW, viewH); }
  if (!p.dead && p.hp / p.derived.maxHp < 0.3) {
    const g = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.3, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.72);
    g.addColorStop(0, 'rgba(110,0,0,0)'); g.addColorStop(1, `rgba(150,8,8,${0.2 + 0.08 * Math.sin(now * 5)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, viewW, viewH);
  }
  if (p.dead) { ctx.fillStyle = 'rgba(18,3,5,.34)'; ctx.fillRect(0, 0, viewW, viewH); }
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
  if (player && combat) {
    if (!ui.blocksGameplay()) {
      accumulator += rawDt; let steps = 0;
      while (accumulator >= STEP && steps < 4) { combat.update(STEP); accumulator -= STEP; steps++; }
      if (steps === 4) accumulator = 0;
      if (pendingDropId) {
        const drop = combat.drops.find((d) => d.id === pendingDropId);
        if (!drop) pendingDropId = null;
        else if (distance(player.x, player.y, drop.x, drop.y) <= 3.15) { combat.pickup(drop.id); pendingDropId = null; }
      }
      updateMouseWorld();
    } else accumulator = 0;
    const s = isoToScreen(player.x, player.y);
    camera.x = damp(camera.x, s.x, 7, rawDt); camera.y = damp(camera.y, s.y - 34, 7, rawDt);
    const boss = combat.getBoss();
    ui.update(player, boss && boss.state !== 'idle' ? boss : null, zoneNameAt(player.x, player.y));
  }
  render(now / 1000);
}

lastFrame = performance.now();
requestAnimationFrame(frame);
