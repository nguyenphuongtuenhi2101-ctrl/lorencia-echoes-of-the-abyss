import type { ClassType, FloatingText, GroundDrop, Monster, MonsterKind, Particle, Player, Projectile, WingType } from '../types/game';
import { isoVelocityAngle } from './IsoMath';
import { auraLevelOf, excellentCountOf, wingOf } from '../systems/StatSystem';

const TAU = Math.PI * 2;
const HERO: Record<ClassType, { main: string; dark: string; hi: string; trim: string; skin: string; glow: string }> = {
  DK: { main: '#46566b', dark: '#1e2837', hi: '#aab9cc', trim: '#c9a35c', skin: '#d2a078', glow: '#ffb15c' },
  DW: { main: '#403676', dark: '#1a1738', hi: '#9582dc', trim: '#c8a55d', skin: '#d9b59b', glow: '#79d2ff' },
  FE: { main: '#3c6b49', dark: '#1c3628', hi: '#a3c886', trim: '#d4b061', skin: '#e7bf9b', glow: '#a5e89c' },
};
const AURA: Record<number, [string, string]> = { 1: ['#a8ecff', '#3b9bc9'], 2: ['#7bd4ff', '#2b65ff'], 3: ['#ffd66a', '#d6862d'], 4: ['#ffb347', '#ff3d2e'] };
const MON_TOP: Record<MonsterKind, number> = { budge: 68, bull: 112, skeleton: 88, lich: 122, poisonBull: 120, gorgon: 164 };

function rgba(hex: string, a: number): string { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function lg(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a: string, b: string): CanvasGradient { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function el(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, stroke?: string, lw = 1): void {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function glowColor(level: number): string { return level >= 13 ? '#ff7a45' : level >= 11 ? '#ffd66a' : level >= 9 ? '#66c5ff' : level >= 7 ? '#a8ecff' : '#cbbfa5'; }

export class EntityVFXRenderer {
  drawHero(c: CanvasRenderingContext2D, p: Player, sx: number, sy: number, time: number): void {
    const pal = HERO[p.cls], aura = auraLevelOf(p), wing = wingOf(p), ex = excellentCountOf(p) > 0;
    const flip = p.facingX - p.facingY < -0.12 ? -1 : 1, moving = p.moving && !p.dead;
    const bob = moving ? Math.abs(Math.sin(p.walkPhase)) * 2.4 : Math.sin(time * 2.2) * 1.3, stride = moving ? Math.sin(p.walkPhase) * 5 : 0;
    const atk = p.attackAnim, cast = p.castAnim, wl = p.equipment.weapon?.level ?? 0, wc = glowColor(wl);
    c.save(); c.translate(sx, sy); el(c, 0, 3, 28, 11, 'rgba(0,0,0,.42)');
    if (moving) { el(c, -10 - stride * 1.6, 6, 12, 4, 'rgba(154,140,116,.14)'); el(c, 10 + stride * 1.6, 4, 9, 3, 'rgba(154,140,116,.1)'); }
    if (aura >= 7) this.aura(c, aura, time);
    c.save(); c.scale(flip, 1); c.translate(0, -bob); if (wing) this.wings(c, wing, time);
    if (p.cls !== 'DK') { c.fillStyle = lg(c, -18, -60, 12, -8, p.cls === 'DW' ? '#332a66' : '#2b4c33', '#10141c'); c.beginPath(); c.moveTo(-13, -60); c.quadraticCurveTo(-27, -34, -20 + Math.sin(time * 3) * 2, -8); c.lineTo(-4, -24); c.lineTo(6, -56); c.closePath(); c.fill(); }
    if (p.cls === 'DW') {
      c.fillStyle = lg(c, -18, -42, 18, -4, pal.main, pal.dark); c.beginPath(); c.moveTo(-15, -42); c.lineTo(15, -42); c.quadraticCurveTo(21, -23, 18, -6); c.lineTo(8, -11); c.lineTo(2, -4); c.lineTo(-6, -11); c.lineTo(-18, -5); c.quadraticCurveTo(-21, -24, -15, -42); c.closePath(); c.fill();
      c.strokeStyle = pal.trim; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-8, -40); c.lineTo(-9, -8); c.moveTo(8, -39); c.lineTo(9, -10); c.stroke(); el(c, -8, -4, 6, 3.5, '#17151f'); el(c, 9, -3, 6, 3.5, '#17151f');
    } else {
      c.lineCap = 'round'; c.strokeStyle = pal.dark; c.lineWidth = 8.5; c.beginPath(); c.moveTo(-7, -32); c.lineTo(-7 + stride, -6); c.moveTo(7, -32); c.lineTo(7 - stride, -6); c.stroke();
      c.strokeStyle = pal.main; c.lineWidth = 5.4; c.beginPath(); c.moveTo(-7, -31); c.lineTo(-7 + stride * .9, -10); c.moveTo(7, -31); c.lineTo(7 - stride * .9, -10); c.stroke();
      el(c, -7 + stride, -5, 6.5, 4, '#211b17', pal.trim, .8); el(c, 7 - stride, -5, 6.5, 4, '#211b17', pal.trim, .8);
    }
    c.fillStyle = lg(c, -16, -66, 16, -34, pal.hi, pal.dark); c.beginPath(); c.moveTo(-16, -61); c.quadraticCurveTo(0, -68, 16, -61); c.lineTo(12, -38); c.lineTo(-12, -38); c.closePath(); c.fill();
    c.strokeStyle = pal.trim; c.lineWidth = ex ? 2.2 : 1.5; c.beginPath(); c.moveTo(-14, -58); c.lineTo(0, -63); c.lineTo(14, -58); c.stroke(); c.fillStyle = pal.trim; c.fillRect(-13, -41, 26, 4); el(c, 0, -49, 3.4, 3.4, ex ? '#fff0b0' : pal.trim);
    if (p.cls === 'DK') { c.strokeStyle = 'rgba(10,14,20,.42)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, -60); c.lineTo(0, -42); c.moveTo(-11, -53); c.quadraticCurveTo(0, -49, 11, -53); c.stroke(); c.fillStyle = '#7d2430'; c.fillRect(-13, -37, 26, 3.5); }
    else if (p.cls === 'DW') { c.strokeStyle = pal.glow; c.globalAlpha = .85; c.lineWidth = 1.3; c.beginPath(); c.arc(0, -50, 5, 0, TAU); c.moveTo(0, -56); c.lineTo(0, -44); c.moveTo(-4, -52); c.lineTo(4, -52); c.stroke(); c.globalAlpha = 1; }
    else { c.fillStyle = '#d4b061'; c.beginPath(); c.moveTo(-4, -49); c.lineTo(0, -56); c.lineTo(4, -49); c.lineTo(0, -45); c.closePath(); c.fill(); c.strokeStyle = '#6a4b2c'; c.lineWidth = 4; c.beginPath(); c.moveTo(-10, -58); c.lineTo(-18, -42); c.stroke(); c.strokeStyle = '#d8c59a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-13, -64); c.lineTo(-19, -47); c.stroke(); }
    if (p.equipment.offhand) { c.save(); c.translate(-19, -43); el(c, 0, 0, 12, 16, lg(c, -12, -16, 12, 16, '#5a687c', '#1d2533'), pal.trim, 2); el(c, 0, 0, 7, 10, '', pal.trim, 1); c.fillStyle = pal.trim; c.fillRect(-1.5, -3, 3, 10); c.restore(); }
    c.strokeStyle = pal.main; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-13, -56); c.lineTo(-21, -42); c.stroke(); el(c, -22, -40, 4, 4.5, pal.dark, pal.trim, .7);
    this.heroHead(c, p.cls, pal);
    if (p.cls === 'DK') {
      c.save(); c.translate(16, -45); c.rotate(.42 + (atk > 0 ? -atk * 2.1 : Math.sin(time * 1.7) * .04));
      if (wl >= 7) { const g = c.createRadialGradient(0, -34, 2, 0, -34, 34); g.addColorStop(0, rgba(wc, .55)); g.addColorStop(1, rgba(wc, 0)); c.fillStyle = g; c.beginPath(); c.ellipse(0, -34, 34, 44, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#4a3322'; c.fillRect(-3, -4, 6, 19); c.fillStyle = pal.trim; c.beginPath(); c.moveTo(-13, 2); c.lineTo(13, 2); c.lineTo(10, -4); c.lineTo(-10, -4); c.closePath(); c.fill(); el(c, 0, -4, 3.5, 3.5, ex ? '#ffd66a' : pal.glow);
      c.fillStyle = lg(c, -6, 0, 6, 0, '#e4edf7', '#5e6b7f'); c.beginPath(); c.moveTo(-5, -4); c.lineTo(-4, -54); c.lineTo(0, -65); c.lineTo(4, -54); c.lineTo(5, -4); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -8); c.lineTo(0, -59); c.stroke(); c.strokeStyle = wc; c.globalAlpha = wl >= 7 ? .9 : .25; c.lineWidth = wl >= 7 ? 1.6 : .8; c.beginPath(); c.moveTo(-4, -5); c.lineTo(-3, -54); c.lineTo(0, -63); c.stroke(); c.globalAlpha = 1; c.restore();
      c.strokeStyle = pal.hi; c.lineWidth = 7.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(12, -56); c.lineTo(16, -46); c.stroke(); el(c, 16, -45, 4.5, 4.5, pal.dark, pal.trim, .7);
    } else if (p.cls === 'DW') {
      c.strokeStyle = pal.main; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(12, -56); c.lineTo(19, -49); c.stroke(); el(c, 20, -48, 4.5, 4.5, pal.skin);
      c.save(); c.translate(21, -50); c.rotate(-.12 - cast * .16); c.strokeStyle = lg(c, 0, 20, 0, -70, '#5c3d28', '#2c1c12'); c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 20); c.lineTo(0, -58); c.stroke();
      c.strokeStyle = pal.trim; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, -54); c.quadraticCurveTo(-14, -62, -10, -76); c.moveTo(0, -54); c.quadraticCurveTo(14, -62, 10, -76); c.stroke(); c.beginPath(); c.arc(0, -72, 9, 0, TAU); c.stroke();
      const rad = 10 + cast * 4, g = c.createRadialGradient(0, -72, 1, 0, -72, rad * 2.5); g.addColorStop(0, '#f1fdff'); g.addColorStop(.24, wc); g.addColorStop(.58, rgba(wc, .34)); g.addColorStop(1, rgba(wc, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, -72, rad * 2.5, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, -72, rad * .4, 0, TAU); c.fill(); c.restore();
    } else {
      c.strokeStyle = pal.main; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(11, -56); c.lineTo(20, -48); c.stroke(); el(c, 21, -47, 4.2, 4.2, pal.skin);
      c.save(); c.translate(22, -47); c.rotate(-atk * .24);
      c.strokeStyle = lg(c, 8, -30, 14, 30, '#dcb16a', '#6d4a28'); c.lineWidth = 4.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-2, -27); c.quadraticCurveTo(22, -10, 12, 0); c.quadraticCurveTo(22, 10, -2, 27); c.stroke();
      const pull = atk * 10; c.strokeStyle = 'rgba(245,235,210,.85)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-2, -27); c.lineTo(-2 - pull, 0); c.lineTo(-2, 27); c.stroke();
      if (atk > 0) { c.strokeStyle = wc; c.lineWidth = 2; c.beginPath(); c.moveTo(-2 - pull, 0); c.lineTo(26, 0); c.stroke(); c.fillStyle = '#f5f7e8'; c.beginPath(); c.moveTo(30, 0); c.lineTo(23, -4); c.lineTo(25, 0); c.lineTo(23, 4); c.closePath(); c.fill(); }
      if (wl >= 7) { c.strokeStyle = wc; c.globalAlpha = .8; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-2, -27); c.quadraticCurveTo(22, -10, 12, 0); c.stroke(); c.globalAlpha = 1; }
      c.restore();
    }
    if (p.hitFlash > 0) { c.save(); c.globalCompositeOperation = 'lighter'; el(c, 0, -42, 29, 43, 'rgba(255,74,62,.26)'); c.restore(); }
    c.restore(); c.restore();
  }

  private aura(c: CanvasRenderingContext2D, level: number, time: number): void {
    const tier = level >= 13 ? 4 : level >= 11 ? 3 : level >= 9 ? 2 : 1, [a, b] = AURA[tier], pulse = 1 + Math.sin(time * 4) * .1;
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, -42, 5, 0, -42, (tier >= 3 ? 82 : 66) * pulse); g.addColorStop(0, rgba(a, tier === 4 ? .34 : .24)); g.addColorStop(.5, rgba(b, .14)); g.addColorStop(1, rgba(b, 0));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, -42, 66 * pulse, 84 * pulse, 0, 0, TAU); c.fill();
    c.strokeStyle = rgba(a, .5 + .2 * Math.sin(time * 4)); c.lineWidth = tier >= 2 ? 2.4 : 1.5; c.beginPath(); c.ellipse(0, 1, (36 + tier * 3) * pulse, (15 + tier) * pulse, 0, 0, TAU); c.stroke();
    if (tier >= 2) { c.strokeStyle = rgba(b, .35); c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 1, 47 * pulse, 20 * pulse, 0, 0, TAU); c.stroke(); }
    if (tier >= 3) for (let i = 0; i < 9; i++) { const ph = (time * .55 + i * .317) % 1, xx = Math.sin(i * 4.1 + time * 1.4) * (18 + (i % 3) * 6); c.fillStyle = rgba(a, Math.sin(ph * Math.PI) * .9); c.beginPath(); c.arc(xx, -16 - ph * 82, 1.6 + (i % 2) * .9, 0, TAU); c.fill(); }
    if (tier === 4) for (let i = 0; i < 5; i++) { const an = time * 2.6 + (i / 5) * TAU, xx = Math.cos(an) * 45, yy = -44 + Math.sin(an) * 21; c.fillStyle = rgba(i % 2 ? '#ffd06a' : '#ff6b3d', .95); c.beginPath(); c.arc(xx, yy, 2.2, 0, TAU); c.fill(); c.strokeStyle = rgba('#ffb347', .45); c.lineWidth = 1.2; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx - Math.cos(an) * 9, yy - Math.sin(an) * 4); c.stroke(); }
    c.restore();
  }

  private wings(c: CanvasRenderingContext2D, wing: WingType, time: number): void {
    const flap = Math.sin(time * 5.4) * .45 + .12, lift = flap * 16;
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 5, -57); c.scale(s, 1);
      if (wing === 'angel') {
        c.fillStyle = lg(c, 0, 0, 58, -22 - lift, '#bcc4d7', '#fff6d8'); c.strokeStyle = '#e4d6b2'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(14, -18 - lift, 36, -36 - lift, 62, -26 - lift); c.bezierCurveTo(54, -14 - lift, 48, -6, 40, -2); c.bezierCurveTo(42, 4, 33, 8, 24, 8); c.bezierCurveTo(22, 14, 12, 14, 4, 12); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(142,150,170,.6)'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(4 + i * 4, 4 + i * 1.5); c.quadraticCurveTo(28 + i * 6, -12 - lift - i * 2, 54 - i * 4, -25 - lift + i * 4); c.stroke(); }
      } else if (wing === 'satan') {
        c.fillStyle = lg(c, 0, 0, 56, -24 - lift, '#782b3d', '#190c16'); c.strokeStyle = '#bd5a63'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(0, 6); c.quadraticCurveTo(12, -28 - lift, 36, -40 - lift); c.lineTo(24, -24 - lift); c.lineTo(60, -30 - lift); c.lineTo(40, -11 - lift); c.lineTo(50, -2); c.lineTo(28, 1); c.lineTo(22, 13); c.lineTo(9, 8); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = '#d08378'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(2, 4); c.lineTo(34, -38 - lift); c.moveTo(11, 5); c.lineTo(58, -29 - lift); c.moveTo(14, 6); c.lineTo(48, -2); c.stroke();
      } else {
        c.fillStyle = lg(c, 0, 0, 48, -28 - lift, rgba('#c1ffb8', .86), rgba('#36a266', .68)); c.strokeStyle = rgba('#e3ffc4', .8); c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(0, 3); c.bezierCurveTo(10, -32 - lift, 38, -42 - lift, 52, -24 - lift); c.bezierCurveTo(43, -8 - lift, 22, 1, 0, 3); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(0, 5); c.bezierCurveTo(16, 10, 36, 2, 44, 14); c.bezierCurveTo(26, 24, 8, 18, 0, 5); c.fill(); c.stroke();
        c.strokeStyle = rgba('#efffd8', .5); c.lineWidth = 1; c.beginPath(); c.moveTo(2, 2); c.lineTo(46, -24 - lift); c.moveTo(4, 8); c.lineTo(36, 14); c.stroke();
      }
      c.restore();
    }
  }

  private heroHead(c: CanvasRenderingContext2D, cls: ClassType, pal: { hi: string; dark: string; trim: string; skin: string; glow: string }): void {
    el(c, 0, -64, 5.5, 6, pal.skin);
    if (cls === 'DK') {
      c.fillStyle = lg(c, -13, -86, 13, -64, pal.hi, pal.dark); c.beginPath(); c.moveTo(-12, -71); c.quadraticCurveTo(-12, -88, 0, -90); c.quadraticCurveTo(12, -88, 12, -71); c.lineTo(9, -64); c.lineTo(-9, -64); c.closePath(); c.fill();
      c.fillStyle = '#0a1017'; c.fillRect(-9, -74, 18, 4.5); c.fillStyle = pal.glow; c.fillRect(-6, -73, 4, 2); c.fillRect(2, -73, 4, 2);
      c.strokeStyle = pal.trim; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -89); c.quadraticCurveTo(4, -100, 12, -100); c.moveTo(-11, -82); c.quadraticCurveTo(-21, -88, -22, -97); c.moveTo(11, -82); c.quadraticCurveTo(21, -88, 22, -97); c.stroke(); c.fillStyle = pal.trim; c.fillRect(-2, -89, 4, 15);
    } else if (cls === 'DW') {
      c.fillStyle = lg(c, -20, -92, 18, -56, pal.hi, pal.dark); c.beginPath(); c.moveTo(-18, -58); c.quadraticCurveTo(-24, -83, -2, -97); c.quadraticCurveTo(20, -94, 18, -68); c.lineTo(12, -56); c.lineTo(-12, -56); c.closePath(); c.fill();
      el(c, 0, -72, 8.5, 10.5, pal.skin); c.fillStyle = 'rgba(15,16,40,.55)'; c.beginPath(); c.ellipse(0, -77, 9, 6, 0, Math.PI, TAU); c.fill();
      c.fillStyle = pal.glow; el(c, -4, -72, 1.7, 1.2, pal.glow); el(c, 4, -72, 1.7, 1.2, pal.glow); c.strokeStyle = pal.trim; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-9, -81); c.quadraticCurveTo(0, -85, 9, -81); c.stroke(); el(c, 0, -82, 1.8, 1.8, pal.glow);
    } else {
      c.fillStyle = '#c9a55c'; c.beginPath(); c.moveTo(-10, -72); c.quadraticCurveTo(-24, -52, -16, -36); c.quadraticCurveTo(-8, -47, -8, -58); c.closePath(); c.fill();
      el(c, 0, -72, 8.5, 10.5, pal.skin); c.fillStyle = lg(c, -12, -84, 12, -62, pal.hi, pal.dark); c.beginPath(); c.moveTo(-11, -70); c.quadraticCurveTo(-12, -86, 0, -88); c.quadraticCurveTo(12, -86, 11, -70); c.lineTo(7, -78); c.lineTo(0, -75); c.lineTo(-7, -78); c.closePath(); c.fill();
      c.fillStyle = '#1b2a20'; el(c, -3.2, -72, 1.4, 1.5, '#1b2a20'); el(c, 3.2, -72, 1.4, 1.5, '#1b2a20'); c.strokeStyle = pal.trim; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-9, -80); c.quadraticCurveTo(0, -84, 9, -80); c.stroke(); el(c, 0, -81, 1.7, 1.7, pal.glow);
    }
  }

  drawMonster(c: CanvasRenderingContext2D, m: Monster, sx: number, sy: number, time: number): void {
    const top = MON_TOP[m.kind], moving = m.state === 'chase' || m.state === 'return';
    const bob = m.kind === 'lich' ? -10 - Math.sin(time * 2.1 + m.walkPhase) * 4 : moving ? Math.abs(Math.sin(m.walkPhase)) * 2 : Math.sin(time * 1.8 + m.walkPhase) * 1.1;
    const flip = m.facingX - m.facingY < -0.1 ? -1 : 1, atk = m.attackAnim, lunge = Math.sin(Math.min(1, atk) * Math.PI) * 5;
    c.save(); c.translate(sx, sy); el(c, 0, 2, m.radius * 27, m.radius * 10, 'rgba(0,0,0,.42)');
    if (m.isBoss) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, -56, 4, 0, -56, 96); g.addColorStop(0, 'rgba(150,240,94,.22)'); g.addColorStop(1, 'rgba(70,180,80,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, -56, 80, 98, 0, 0, TAU); c.fill(); c.restore(); }
    c.save(); c.scale(flip, 1); c.translate(0, -bob);
    if (m.kind === 'budge') {
      c.strokeStyle = '#2f5a3c'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, -14); c.quadraticCurveTo(-31, -7, -26, -25); c.stroke();
      c.strokeStyle = '#3a6b46'; c.lineWidth = 6; c.beginPath(); c.moveTo(-8, -12); c.lineTo(-9 + Math.sin(time * 6 + m.walkPhase) * 2, -2); c.moveTo(7, -12); c.lineTo(8 - Math.sin(time * 6 + m.walkPhase) * 2, -2); c.stroke();
      const flap = Math.sin(time * 7 + m.walkPhase) * 6; c.fillStyle = 'rgba(86,130,82,.78)'; c.beginPath(); c.moveTo(-5, -36); c.quadraticCurveTo(-26, -52 - flap, -30, -32 - flap); c.quadraticCurveTo(-15, -28, -5, -24); c.closePath(); c.fill(); c.beginPath(); c.moveTo(3, -36); c.quadraticCurveTo(22, -50 - flap, 27, -31 - flap); c.quadraticCurveTo(15, -25, 4, -24); c.closePath(); c.fill();
      el(c, 0, -24, 16, 13, lg(c, -14, -36, 14, -12, '#528557', '#24472f')); el(c, 4, -19, 10, 8, '#b29d58');
      c.strokeStyle = '#d7c594'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(9, -47); c.lineTo(14, -55); c.moveTo(17, -46); c.lineTo(24, -52); c.stroke();
      el(c, 11, -42, 12, 9, '#4f8252'); el(c, 21, -39, 7, 5, '#628f5c'); el(c, 23, -42, 1.8, 1.5, '#ffd66a'); c.fillStyle = '#f2dfc0'; c.beginPath(); c.moveTo(22, -35); c.lineTo(24, -31); c.lineTo(26, -35); c.closePath(); c.fill();
    } else if (m.kind === 'bull') this.bull(c, false, atk);
    else if (m.kind === 'poisonBull') { c.scale(1.08, 1.08); this.bull(c, true, atk); }
    else if (m.kind === 'skeleton') {
      c.translate(lunge, 0); const stride = Math.sin(time * 6 + m.walkPhase) * 3; c.strokeStyle = '#b8b39b'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, -29); c.lineTo(-6 + stride, -3); c.moveTo(5, -29); c.lineTo(6 - stride, -3); c.moveTo(-10, -3); c.lineTo(-2, -3); c.moveTo(3, -3); c.lineTo(11, -3); c.stroke();
      el(c, 0, -31, 10, 5, '#8d8975'); c.strokeStyle = '#d7d2ba'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, -31); c.lineTo(0, -57); c.stroke();
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, -54 + i * 5); c.quadraticCurveTo(-13, -51 + i * 5, -7, -46 + i * 5); c.moveTo(0, -54 + i * 5); c.quadraticCurveTo(13, -51 + i * 5, 7, -46 + i * 5); c.stroke(); }
      el(c, 0, -66, 10, 9, '#e3dec8'); el(c, -4, -66, 2.6, 2.8, '#141615'); el(c, 4, -66, 2.6, 2.8, '#141615'); el(c, -4, -66, 1.1, 1.1, '#e56a5c'); el(c, 4, -66, 1.1, 1.1, '#e56a5c'); c.fillStyle = '#1a1b1a'; c.fillRect(-4, -59, 8, 2);
      el(c, -17, -43, 11, 15, lg(c, -28, -58, -8, -28, '#4e4a40', '#25231f')); el(c, -17, -43, 7, 10, '', '#9b8a63', 1.2);
      c.save(); c.translate(17, -45); c.rotate(.35 - Math.sin(Math.min(1, atk) * Math.PI) * 1.6); c.strokeStyle = '#8d7a5f'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 14); c.lineTo(0, 6); c.stroke(); c.strokeStyle = '#d4cfb9'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -33); c.stroke(); c.fillStyle = '#8b6b42'; c.fillRect(-6, 5, 12, 2.5); c.restore();
      c.fillStyle = '#6f2c2c'; c.beginPath(); c.moveTo(-8, -32); c.lineTo(9, -32); c.lineTo(5, -17); c.lineTo(1, -22); c.lineTo(-3, -15); c.closePath(); c.fill();
    } else if (m.kind === 'lich') {
      const g = c.createRadialGradient(0, -54, 4, 0, -54, 54); g.addColorStop(0, 'rgba(100,255,150,.2)'); g.addColorStop(1, 'rgba(90,50,180,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, -48, 46, 58, 0, 0, TAU); c.fill();
      c.fillStyle = lg(c, -22, -82, 22, -8, '#4a3470', '#171024'); c.beginPath(); c.moveTo(-17, -66); c.quadraticCurveTo(0, -76, 17, -66); c.lineTo(23, -15); c.lineTo(16, -9); c.lineTo(11, -19); c.lineTo(5, -5); c.lineTo(-2, -15); c.lineTo(-10, -4); c.lineTo(-14, -16); c.lineTo(-23, -8); c.closePath(); c.fill();
      c.strokeStyle = '#b9904e'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-15, -63); c.lineTo(0, -70); c.lineTo(15, -63); c.stroke(); c.fillStyle = '#b9904e'; c.fillRect(-15, -44, 30, 4);
      c.strokeStyle = 'rgba(167,235,140,.68)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-8, -57); c.lineTo(0, -49); c.lineTo(8, -57); c.lineTo(0, -65); c.closePath(); c.stroke();
      c.strokeStyle = '#3c2b20'; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(24, -12); c.lineTo(28, -86); c.stroke(); const og = c.createRadialGradient(28, -94, 1, 28, -94, 24); og.addColorStop(0, '#c8ffb1'); og.addColorStop(.35, 'rgba(103,240,130,.7)'); og.addColorStop(1, 'rgba(80,220,120,0)'); c.fillStyle = og; c.beginPath(); c.arc(28, -94, 24, 0, TAU); c.fill(); el(c, 28, -94, 6, 6, '#c5ffb4'); el(c, 23, -45, 4.5, 5, '#c6c5a3');
      c.fillStyle = lg(c, -20, -102, 18, -72, '#5e428d', '#251839'); c.beginPath(); c.moveTo(-16, -68); c.quadraticCurveTo(-22, -94, 0, -104); c.quadraticCurveTo(22, -94, 16, -68); c.quadraticCurveTo(0, -76, -16, -68); c.closePath(); c.fill();
      el(c, 0, -82, 10, 11, '#0a0813'); el(c, -4, -83, 2.3, 1.8, '#83ff9c'); el(c, 4, -83, 2.3, 1.8, '#83ff9c'); c.save(); c.globalAlpha = .32; el(c, -4, -83, 5, 4, '#6cff9a'); el(c, 4, -83, 5, 4, '#6cff9a'); c.restore();
      c.strokeStyle = '#cdaa60'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-11, -94); c.lineTo(-13, -105); c.lineTo(-5, -98); c.lineTo(0, -108); c.lineTo(5, -98); c.lineTo(13, -105); c.lineTo(11, -94); c.stroke();
    } else if (m.kind === 'gorgon') {
      c.translate(lunge, 0); c.scale(1.1, 1.1);
      c.fillStyle = lg(c, -34, -64, 34, -6, '#4a6e42', '#142318'); c.beginPath(); c.moveTo(-23, -52); c.quadraticCurveTo(-42, -32, -30, -16); c.quadraticCurveTo(-6, -2, 22, -10); c.quadraticCurveTo(42, -18, 26, -30); c.quadraticCurveTo(16, -38, 17, -50); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(172,213,124,.5)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-24, -40); c.quadraticCurveTo(0, -24, 24, -36); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(-20, -28); c.quadraticCurveTo(2, -14, 30, -24); c.stroke();
      c.fillStyle = lg(c, -22, -90, 22, -47, '#7b9255', '#273d2d'); c.beginPath(); c.moveTo(-22, -82); c.quadraticCurveTo(0, -94, 22, -82); c.lineTo(15, -48); c.lineTo(-15, -48); c.closePath(); c.fill(); c.strokeStyle = '#d5b46c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-18, -78); c.quadraticCurveTo(0, -86, 18, -78); c.moveTo(0, -86); c.lineTo(0, -52); c.stroke();
      el(c, -23, -82, 13, 9, lg(c, -36, -92, -12, -74, '#637b4d', '#1f3427'), '#d5b46c', 1.5); el(c, 23, -82, 13, 9, lg(c, 12, -92, 36, -74, '#637b4d', '#1f3427'), '#d5b46c', 1.5);
      c.strokeStyle = '#557246'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-25, -78); c.lineTo(-36, -58); c.moveTo(25, -78); c.lineTo(36, -58); c.stroke();
      for (const s of [-1, 1]) { c.save(); c.translate(s * 37, -58); c.rotate(s * (-.15 - (atk > 0 ? Math.sin(atk * Math.PI) * .2 : 0))); c.fillStyle = lg(c, 0, 16, 0, -64, '#e6e0ba', '#7f9c58'); c.beginPath(); c.moveTo(-3, 16); c.quadraticCurveTo(-13, -22, -3, -64); c.quadraticCurveTo(10, -28, 5, 16); c.closePath(); c.fill(); c.strokeStyle = 'rgba(180,255,120,.7)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(-6, -22, 0, -58); c.stroke(); c.restore(); }
      el(c, 0, -104, 12, 14, lg(c, -12, -118, 12, -92, '#b7d49a', '#557455'));
      for (let i = 0; i < 9; i++) { const a = -Math.PI * .9 + i * (Math.PI * .8 / 8) + Math.sin(time * 2.2 + i) * .06, rad = 15 + (i % 2) * 4, x1 = Math.cos(a) * 10, y1 = -112 + Math.sin(a) * 8, x2 = Math.cos(a) * rad * 2.05, y2 = -112 + Math.sin(a) * rad * 1.65; c.strokeStyle = i % 2 ? '#507943' : '#345c38'; c.lineWidth = 4.4; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x2 * .5 - 8, y2 - 8, x2, y2); c.stroke(); el(c, x2, y2, 3.6, 3.6, i % 2 ? '#7fa85d' : '#5f8f4d'); el(c, x2 + Math.cos(a) * 1.2, y2 + Math.sin(a) * 1.2, 1.1, 1.1, '#ff6a4d'); }
      el(c, -5, -105, 3.2, 2.1, '#dbff8e'); el(c, 5, -105, 3.2, 2.1, '#dbff8e'); el(c, -5, -105, 1, 1.7, '#17301b'); el(c, 5, -105, 1, 1.7, '#17301b'); c.strokeStyle = '#5f2c32'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-3, -98); c.quadraticCurveTo(0, -96, 3, -98); c.stroke();
      c.strokeStyle = '#e1c06e'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-12, -114); c.lineTo(-9, -124); c.lineTo(-3, -118); c.lineTo(0, -128); c.lineTo(3, -118); c.lineTo(9, -124); c.lineTo(12, -114); c.stroke(); el(c, 0, -114, 2.2, 2.2, '#7bff9a');
    }
    if (m.hitFlash > 0) { c.save(); c.globalCompositeOperation = 'lighter'; el(c, 0, -top * .5, 29, top * .55, 'rgba(255,255,255,.25)'); c.restore(); }
    c.restore(); c.restore();
    c.save(); c.translate(sx, sy - top); c.textAlign = 'center'; const bw = m.isBoss ? 104 : 58, hp = Math.max(0, m.hp / m.maxHp);
    c.font = `700 ${m.isBoss ? 12 : 11}px "Palatino Linotype", Georgia, serif`; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.9)'; c.lineWidth = 3.2; const label = `Lv.${m.level} ${m.name}`; c.strokeText(label, 0, 0); c.fillStyle = m.isBoss ? '#bdff8f' : '#f0e1c0'; c.fillText(label, 0, 0);
    c.fillStyle = 'rgba(6,8,10,.88)'; c.fillRect(-bw / 2, 6, bw, 5); c.fillStyle = m.isBoss ? '#99e95b' : '#c34042'; c.fillRect(-bw / 2 + 1, 7, (bw - 2) * hp, 3); c.strokeStyle = 'rgba(202,169,99,.55)'; c.lineWidth = 1; c.strokeRect(-bw / 2 + .5, 6.5, bw - 1, 4); c.restore();
  }

  private bull(c: CanvasRenderingContext2D, acid: boolean, atk: number): void {
    const fur = acid ? '#332b46' : '#5f3c2e', furHi = acid ? '#5a4a7d' : '#986043', trim = acid ? '#9df05f' : '#c79b5d', lunge = Math.sin(Math.min(1, atk) * Math.PI) * 5;
    c.translate(lunge, 0); c.lineCap = 'round'; c.strokeStyle = fur; c.lineWidth = 11; c.beginPath(); c.moveTo(-10, -28); c.lineTo(-12, -7); c.moveTo(8, -28); c.lineTo(10, -7); c.stroke();
    c.strokeStyle = '#171412'; c.lineWidth = 6; c.beginPath(); c.moveTo(-12, -5); c.lineTo(-12, 0); c.moveTo(10, -5); c.lineTo(10, 0); c.stroke();
    c.fillStyle = lg(c, -24, -68, 22, -28, furHi, fur); c.beginPath(); c.moveTo(-22, -64); c.quadraticCurveTo(0, -74, 22, -62); c.lineTo(17, -32); c.lineTo(-16, -32); c.closePath(); c.fill();
    c.strokeStyle = acid ? '#49405e' : '#4b3124'; c.lineWidth = 5; c.beginPath(); c.moveTo(-18, -59); c.lineTo(17, -35); c.moveTo(17, -59); c.lineTo(-15, -36); c.stroke(); el(c, 0, -47, 5, 5, trim);
    if (acid) { for (const s of [-1, 1]) { c.fillStyle = '#393649'; c.beginPath(); c.moveTo(s * 21, -62); c.lineTo(s * 33, -77); c.lineTo(s * 15, -69); c.lineTo(s * 9, -56); c.closePath(); c.fill(); c.fillStyle = '#9df05f'; c.beginPath(); c.moveTo(s * 33, -77); c.lineTo(s * 26, -65); c.lineTo(s * 18, -67); c.closePath(); c.fill(); } }
    el(c, 2, -72, 14, 12, lg(c, -12, -84, 16, -60, furHi, fur)); el(c, 10, -67, 8, 6, fur); el(c, 13, -67, 3, 2, '#c7b7a5');
    c.strokeStyle = acid ? '#a9f26b' : '#dfcaa4'; c.lineWidth = 4; c.beginPath(); c.moveTo(-8, -78); c.quadraticCurveTo(-22, -86, -16, -102); c.moveTo(11, -80); c.quadraticCurveTo(26, -88, 22, -102); c.stroke();
    el(c, 5, -75, 2.3, 1.8, acid ? '#c4ff6c' : '#ffd76a'); el(c, -5, -76, 2.3, 1.8, acid ? '#c4ff6c' : '#ffd76a');
    if (acid) { c.strokeStyle = 'rgba(155,255,90,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(10, -65); c.quadraticCurveTo(16, -60, 13, -51); c.stroke(); }
    c.strokeStyle = furHi; c.lineWidth = 9; c.beginPath(); c.moveTo(17, -58); c.lineTo(25, -47); c.stroke(); el(c, 26, -46, 5, 5, fur);
    c.save(); c.translate(27, -46); c.rotate(.1 - Math.sin(Math.min(1, atk) * Math.PI) * 1.1); c.strokeStyle = '#4d3625'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(0, 18); c.lineTo(0, -62); c.stroke();
    c.fillStyle = lg(c, -2, -64, 26, -38, '#c8d2dd', '#596273'); c.beginPath(); c.moveTo(0, -62); c.quadraticCurveTo(26, -64, 26, -42); c.quadraticCurveTo(10, -44, 0, -36); c.closePath(); c.fill();
    if (acid) { c.strokeStyle = rgba('#a5ff61', .85); c.lineWidth = 2; c.beginPath(); c.moveTo(1, -61); c.quadraticCurveTo(24, -63, 24, -42); c.stroke(); const g = c.createRadialGradient(13, -50, 2, 13, -50, 24); g.addColorStop(0, 'rgba(156,255,92,.3)'); g.addColorStop(1, 'rgba(156,255,92,0)'); c.fillStyle = g; c.beginPath(); c.arc(13, -50, 24, 0, TAU); c.fill(); }
    c.restore();
  }

  drawDrop(c: CanvasRenderingContext2D, drop: GroundDrop, sx: number, sy: number, time: number): void {
    const it = drop.item, bob = Math.sin(time * 2.4 + drop.phase) * 3;
    const col = it.kind === 'jewel' ? (it.jewel === 'bless' ? '#7fe8ff' : it.jewel === 'soul' ? '#d89bff' : '#ffb35c') : it.slot === 'wings' ? (it.wingType === 'satan' ? '#ff6b75' : it.wingType === 'elf' ? '#8cf2a3' : '#ffe39a') : it.rarity === 'excellent' ? '#ffd36a' : it.kind === 'potion' ? (it.potion === 'hp' ? '#ff6c7b' : '#6ebcff') : '#bfe5ff';
    const beamH = it.kind === 'jewel' ? 112 : it.slot === 'wings' ? 136 : it.rarity === 'excellent' ? 110 : 64;
    c.save(); c.translate(sx, sy); if (drop.ttl < 12) c.globalAlpha = .4 + .6 * Math.abs(Math.sin(time * 7 + drop.phase)); c.globalCompositeOperation = 'lighter';
    el(c, 0, 0, 26, 10, rgba(col, .14)); let g = c.createLinearGradient(0, -beamH, 0, 0); g.addColorStop(0, rgba(col, 0)); g.addColorStop(.55, rgba(col, .2)); g.addColorStop(1, rgba(col, .6)); c.fillStyle = g;
    c.beginPath(); c.moveTo(-3.5, -beamH); c.lineTo(3.5, -beamH); c.lineTo(13, 0); c.lineTo(-13, 0); c.closePath(); c.fill();
    g = c.createLinearGradient(0, -beamH * .7, 0, 0); g.addColorStop(0, rgba('#ffffff', 0)); g.addColorStop(1, rgba('#ffffff', .5)); c.fillStyle = g; c.beginPath(); c.moveTo(-1.2, -beamH * .82); c.lineTo(1.2, -beamH * .82); c.lineTo(4, 0); c.lineTo(-4, 0); c.closePath(); c.fill();
    c.strokeStyle = rgba(col, .7); c.lineWidth = 1.5 + Math.sin(time * 4 + drop.phase) * .5; c.beginPath(); c.ellipse(0, 1, 18 + Math.sin(time * 3 + drop.phase) * 2, 7, 0, 0, TAU); c.stroke();
    c.restore(); c.save(); c.translate(sx, sy - 18 - bob); c.globalCompositeOperation = 'source-over'; this.dropIcon(c, it, col, time); c.restore();
  }

  private dropIcon(c: CanvasRenderingContext2D, it: GroundDrop['item'], col: string, time: number): void {
    if (it.kind === 'jewel') {
      c.fillStyle = lg(c, -10, -12, 10, 12, 'rgba(255,255,255,.92)', col); c.beginPath(); c.moveTo(0, -14); c.lineTo(11, -2); c.lineTo(0, 14); c.lineTo(-11, -2); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.moveTo(-11, -2); c.lineTo(0, 2); c.lineTo(11, -2); c.moveTo(0, 2); c.lineTo(0, 14); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.3; const s = 4 + Math.sin(time * 5 + it.level) * 1.5; c.beginPath(); c.moveTo(14, -14 - s); c.lineTo(14, -14 + s); c.moveTo(14 - s, -14); c.lineTo(14 + s, -14); c.stroke();
    } else if (it.kind === 'potion') {
      c.fillStyle = '#c9b58d'; c.fillRect(-3, -14, 6, 5); c.fillStyle = 'rgba(230,240,255,.3)'; c.beginPath(); c.moveTo(-4, -9); c.lineTo(4, -9); c.lineTo(8, 0); c.lineTo(8, 11); c.quadraticCurveTo(0, 16, -8, 11); c.lineTo(-8, 0); c.closePath(); c.fill(); c.strokeStyle = 'rgba(235,245,255,.5)'; c.lineWidth = 1; c.stroke(); el(c, 0, 5, 7, 7, col); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-5, -5, 2, 8);
    } else if (it.slot === 'wings') {
      c.strokeStyle = '#e4d4ac'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -6); c.stroke();
      for (const s of [-1, 1]) { c.fillStyle = rgba(col, .9); c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(s * 20, -22, s * 30, -8); c.quadraticCurveTo(s * 18, -8, s * 12, 2); c.quadraticCurveTo(s * 6, 0, 0, 8); c.closePath(); c.fill(); }
      el(c, 0, -8, 3.5, 3.5, col);
    } else {
      c.fillStyle = lg(c, -16, -18, 16, 16, '#e5edf6', '#5f6b7d'); c.strokeStyle = it.rarity === 'excellent' ? '#ffe08a' : 'rgba(240,242,250,.6)'; c.lineWidth = 1.4;
      if (it.slot === 'weapon') { c.save(); c.rotate(-.65); c.beginPath(); c.moveTo(-3, -20); c.lineTo(3, -20); c.lineTo(4, 8); c.lineTo(-4, 8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#c9a35c'; c.fillRect(-10, 8, 20, 4); c.fillStyle = '#4c3524'; c.fillRect(-2.5, 12, 5, 10); c.restore(); }
      else if (it.slot === 'offhand') { c.beginPath(); c.moveTo(0, -18); c.lineTo(15, -11); c.lineTo(13, 5); c.quadraticCurveTo(8, 15, 0, 19); c.quadraticCurveTo(-8, 15, -13, 5); c.lineTo(-15, -11); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, -11); c.lineTo(0, 12); c.moveTo(-8, -3); c.lineTo(8, -3); c.stroke(); }
      else if (it.slot === 'helmet') { c.beginPath(); c.moveTo(-14, 7); c.quadraticCurveTo(-14, -16, 0, -19); c.quadraticCurveTo(14, -16, 14, 7); c.lineTo(14, 15); c.lineTo(8, 15); c.lineTo(8, 5); c.lineTo(-8, 5); c.lineTo(-8, 15); c.lineTo(-14, 15); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#1a2028'; c.fillRect(-8, -3, 16, 5); }
      else if (it.slot === 'boots') { c.beginPath(); c.moveTo(-9, -12); c.lineTo(3, -12); c.lineTo(5, 4); c.lineTo(15, 8); c.lineTo(15, 14); c.lineTo(-10, 14); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#c9a35c'; c.fillRect(-10, -12, 14, 3); }
      else { c.beginPath(); c.moveTo(-14, -12); c.quadraticCurveTo(0, -20, 14, -12); c.lineTo(11, 5); c.lineTo(4, 2); c.lineTo(0, 13); c.lineTo(-4, 2); c.lineTo(-11, 5); c.closePath(); c.fill(); c.stroke(); el(c, 0, -5, 4, 4, '#c9a35c'); }
      el(c, 0, 0, 21, 21, '', rgba(col, .2), 1.2);
    }
  }

  drawProjectile(c: CanvasRenderingContext2D, p: Projectile, sx: number, sy: number, time: number): void {
    const ang = isoVelocityAngle(p.vx, p.vy), col = p.color ?? (p.owner === 'monster' ? '#d28cff' : '#8fd8ff');
    c.save(); c.translate(sx, sy);
    if (p.kind === 'arrow') {
      c.rotate(ang); c.strokeStyle = col; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-17, 0); c.lineTo(10, 0); c.stroke(); c.fillStyle = '#fff5d6'; c.beginPath(); c.moveTo(15, 0); c.lineTo(7, -4); c.lineTo(9, 0); c.lineTo(7, 4); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-17, 0); c.lineTo(-12, -4); c.moveTo(-17, 0); c.lineTo(-12, 4); c.moveTo(-14, 0); c.lineTo(-9, -3); c.stroke();
    } else if (p.kind === 'pierce') {
      c.rotate(ang); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(-84, 0, 22, 0); g.addColorStop(0, rgba(col, 0)); g.addColorStop(.6, rgba(col, .45)); g.addColorStop(1, '#f8ffe0'); c.fillStyle = g; c.beginPath(); c.moveTo(-84, 0); c.lineTo(-8, -4); c.lineTo(24, 0); c.lineTo(-8, 4); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-36, 0); c.lineTo(20, 0); c.stroke(); c.strokeStyle = rgba(col, .4); c.lineWidth = 1.2; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 10 + i * 9 + (time * 30) % 9, -.7, .7); c.stroke(); }
    } else if (p.kind === 'evilSpirit') {
      c.rotate(ang); c.globalCompositeOperation = 'lighter'; const k = 1 - Math.max(0, p.life / p.maxLife), sz = (.55 + k * .55) * 1.05; c.scale(sz, sz); let g = c.createRadialGradient(0, 0, 2, 0, 0, 34); g.addColorStop(0, 'rgba(140,70,215,.42)'); g.addColorStop(1, 'rgba(60,15,100,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 34, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#1a0b2b'; c.strokeStyle = '#8b42c8'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(17, 0); c.quadraticCurveTo(8, -10, -8, -7); c.quadraticCurveTo(-24, -6, -30, -15); c.quadraticCurveTo(-18, 0, -30, 15); c.quadraticCurveTo(-20, 7, -6, 8); c.quadraticCurveTo(7, 9, 17, 0); c.closePath(); c.fill(); c.stroke();
      c.globalCompositeOperation = 'lighter'; c.fillStyle = col; c.beginPath(); c.moveTo(18, 0); c.lineTo(7, -5); c.lineTo(11, 0); c.lineTo(7, 5); c.closePath(); c.fill(); el(c, 6, -3, 1.8, 1.1, '#ffd6ff'); el(c, 6, 3, 1.8, 1.1, '#ffd6ff'); c.strokeStyle = rgba('#d18cff', .5); c.lineWidth = 2; c.beginPath(); c.moveTo(-24, 0); c.quadraticCurveTo(-40, -8, -48, -4); c.stroke();
    } else {
      const enemy = p.owner === 'monster'; c.rotate(ang); c.globalCompositeOperation = 'lighter'; let g = c.createLinearGradient(-52, 0, 8, 0); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, .55)); c.fillStyle = g; c.beginPath(); c.moveTo(-52, 0); c.quadraticCurveTo(-24, -8, 0, -9); c.lineTo(0, 9); c.quadraticCurveTo(-24, 8, -52, 0); c.fill();
      const rr = enemy ? 15 : 18; g = c.createRadialGradient(2, -2, 1, 0, 0, rr); g.addColorStop(0, '#ffffff'); g.addColorStop(.23, col); g.addColorStop(.62, rgba(col, .45)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, enemy ? 7 : 8, time * 4, time * 4 + 2.1); c.stroke();
      if (enemy) { c.strokeStyle = rgba(col, .7); c.lineWidth = 1.4; for (const y of [-6, 6]) { c.beginPath(); c.moveTo(-18, y * 1.3); c.lineTo(-9, y); c.stroke(); } }
    }
    c.restore();
  }

  drawParticle(c: CanvasRenderingContext2D, p: Particle, sx: number, sy: number): void {
    const k = Math.max(0, p.life / p.maxLife), a = Math.min(1, k * 1.6), R = p.size * (1 + (1 - k) * p.grow);
    c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.color; c.fillStyle = p.color; c.lineCap = 'round';
    if (p.kind === 'spark') {
      const ang = isoVelocityAngle(p.vx, p.vy), len = p.size * 2.8 * (.45 + k); c.lineWidth = Math.max(.8, p.size * .8); c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - Math.cos(ang) * len, sy - Math.sin(ang) * len); c.stroke();
    } else if (p.kind === 'mote') {
      const r = p.size * 2.3, g = c.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.32, p.color); g.addColorStop(1, rgba(p.color, 0)); c.fillStyle = g; c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.fill();
    } else if (p.kind === 'slash') {
      const cy = sy - 26, end = p.angle + p.rot, passes: [number, string, number][] = [[15 * k, rgba(p.color, .3), .9], [7 * k, p.color, 1], [2.2 * k, '#ffffff', 1]];
      for (const [w, col, ga] of passes) { c.globalAlpha = a * ga; c.strokeStyle = col; c.lineWidth = Math.max(.6, w); c.beginPath(); c.ellipse(sx, cy, R, R * .54, 0, p.angle, end); c.stroke(); if (w > 10) { c.globalAlpha = a * .18; c.lineWidth = Math.max(.6, w + 8); c.stroke(); } }
      if (p.rot < 6.2) { c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath(); c.arc(sx + Math.cos(end) * R, cy + Math.sin(end) * R * .54, 3.2 * k, 0, TAU); c.fill(); }
    } else if (p.kind === 'ring') {
      c.lineWidth = Math.max(.7, 3 * k); c.beginPath(); c.ellipse(sx, sy, R, R * .5, 0, 0, TAU); c.stroke(); c.globalAlpha = a * .35; c.lineWidth = Math.max(.5, 1.2 * k); c.beginPath(); c.ellipse(sx, sy, R * .72, R * .36, 0, 0, TAU); c.stroke();
    } else if (p.kind === 'dust') {
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = a * .35; c.fillStyle = p.color; c.beginPath(); c.ellipse(sx, sy, R * .5, R * .25, 0, 0, TAU); c.fill();
    } else {
      const rr = R * .6, g = c.createRadialGradient(sx, sy, 0, sx, sy, Math.max(2, rr)); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, rgba(p.color, .85)); g.addColorStop(1, rgba(p.color, 0)); c.fillStyle = g; c.beginPath(); c.arc(sx, sy, Math.max(2, rr), 0, TAU); c.fill();
      if (p.kind === 'explosion' || p.kind === 'magic' || p.kind === 'teleport') { c.strokeStyle = p.color; c.lineWidth = 2 * k; for (let i = 0; i < 6; i++) { const an = i * TAU / 6 + k; c.beginPath(); c.moveTo(sx + Math.cos(an) * rr * .35, sy + Math.sin(an) * rr * .35); c.lineTo(sx + Math.cos(an) * R * 1.05, sy + Math.sin(an) * R * .55); c.stroke(); } }
      if (p.kind === 'heal') { c.strokeStyle = '#e7ffdd'; c.lineWidth = 2.4; const s = 5 + 4 * k; c.beginPath(); c.moveTo(sx, sy - s); c.lineTo(sx, sy + s); c.moveTo(sx - s, sy); c.lineTo(sx + s, sy); c.stroke(); }
    }
    c.restore();
  }

  drawFloatingText(c: CanvasRenderingContext2D, t: FloatingText, sx: number, sy: number): void {
    const k = Math.max(0, t.life / t.maxLife), pop = k > .86 ? 1 + (k - .86) * 2.5 : 1;
    c.save(); c.globalAlpha = Math.min(1, k * 2.5); c.translate(sx, sy - 56 - (1 - k) * 34); c.scale(pop, pop); c.font = `700 ${t.size}px "Palatino Linotype", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(3,5,9,.92)'; c.lineWidth = Math.max(3, t.size * .24); c.strokeText(t.text, 0, 0); if (t.size >= 21) { c.shadowColor = t.color; c.shadowBlur = 10; } c.fillStyle = t.color; c.fillText(t.text, 0, 0); c.restore();
  }
}
