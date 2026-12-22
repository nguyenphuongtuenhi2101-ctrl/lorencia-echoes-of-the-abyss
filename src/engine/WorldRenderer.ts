import { WORLD } from '../config/gameConfig';
import { TILE_HALF_H, TILE_HALF_W, isoToScreen } from './IsoMath';

export type PropKind = 'fountain' | 'goblin' | 'brazier' | 'pillar' | 'tree' | 'rock' | 'banner' | 'sign';
export interface WorldProp { x: number; y: number; kind: PropKind; variant?: number; }
export interface Camera { x: number; y: number; }

const TAU = Math.PI * 2, H = WORLD.half, SX = TILE_HALF_W, SY = TILE_HALF_H;
const P_T1 = ['#253a2b', '#2a4030', '#223528', '#2d4332', '#1f3226'];
const P_T2 = ['#1b2b2b', '#1f302d', '#18262a', '#233430', '#1d2a28'];
const P_T3 = ['#211f2b', '#262330', '#1c1c27', '#2a2632', '#191b24'];
const P_CHASM = ['#0b1722', '#0d1c29', '#09131d', '#102331'];

function hash2(x: number, y: number): number {
  let n = Math.imul(x + 97, 374761393) ^ Math.imul(y + 53, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function poly(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]): void {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath();
}
function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, stroke?: string, lw = 1): void {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export class WorldRenderer {
  private readonly props: WorldProp[];
  constructor() {
    const p: WorldProp[] = [
      { x: 0, y: 0, kind: 'fountain' }, { x: -2.3, y: 1.8, kind: 'goblin' },
      { x: 4.9, y: 0, kind: 'brazier' }, { x: -4.9, y: 0, kind: 'brazier' }, { x: 0, y: 4.9, kind: 'brazier' }, { x: 0, y: -4.9, kind: 'brazier' },
      { x: 6.8, y: -2.35, kind: 'banner' }, { x: 6.8, y: 2.35, kind: 'banner', variant: 1 },
      { x: -13.5, y: -9, kind: 'pillar', variant: 0 }, { x: -18.5, y: 4.6, kind: 'pillar', variant: 1 }, { x: -21, y: -16, kind: 'pillar', variant: 2 }, { x: -12, y: 14, kind: 'pillar', variant: 1 },
      { x: 9, y: -14, kind: 'pillar', variant: 0 }, { x: 12, y: 13, kind: 'pillar', variant: 2 }, { x: -3.5, y: -22, kind: 'pillar', variant: 1 }, { x: 17, y: 5.2, kind: 'pillar', variant: 0 },
      { x: -28, y: 4.8, kind: 'tree', variant: 0 }, { x: 14.5, y: 17, kind: 'tree', variant: 1 }, { x: 20, y: -13, kind: 'tree', variant: 2 }, { x: 6, y: 27, kind: 'tree', variant: 0 },
      { x: -19, y: 26, kind: 'tree', variant: 2 }, { x: -32, y: -22, kind: 'tree', variant: 1 }, { x: 31.8, y: 10.5, kind: 'tree', variant: 0 }, { x: 34.2, y: -10.8, kind: 'tree', variant: 2 }, { x: -9, y: 18, kind: 'tree', variant: 1 },
      { x: 8.5, y: 13, kind: 'rock', variant: 0 }, { x: -14, y: -19, kind: 'rock', variant: 1 }, { x: 19, y: 8.4, kind: 'rock', variant: 0 }, { x: -27, y: -8, kind: 'rock', variant: 1 },
      { x: 29, y: 12.4, kind: 'rock', variant: 0 }, { x: 33.4, y: -13.2, kind: 'rock', variant: 1 }, { x: -17, y: 19, kind: 'rock', variant: 0 }, { x: -30, y: 18, kind: 'rock', variant: 1 },
      { x: 21.8, y: -3.1, kind: 'sign' }, { x: 31.5, y: 3.3, kind: 'sign', variant: 1 },
    ];
    this.props = p.sort((a, b) => a.x + a.y - (b.x + b.y));
  }
  getProps(): WorldProp[] { return this.props; }

  render(ctx: CanvasRenderingContext2D, cam: Camera, time: number, w: number, h: number): void {
    ctx.save(); ctx.translate(w / 2 - cam.x, h / 2 - cam.y);
    const left = cam.x - w / 2 - 90, right = cam.x + w / 2 + 90, top = cam.y - h / 2 - 80, bottom = cam.y + h / 2 + 90;
    ctx.lineWidth = 1;
    for (let x = -H; x <= H; x++) for (let y = -H; y <= H; y++) {
      const sx = (x - y) * SX, sy = (x + y) * SY;
      if (sx < left || sx > right || sy < top || sy > bottom) continue;
      const inChasm = x > WORLD.bridge.x1 && x < WORLD.bridge.x2, hsh = hash2(x, y);
      const pal = inChasm ? P_CHASM : x > WORLD.bridge.x2 ? P_T3 : x * x + y * y > 15.4 * 15.4 ? P_T2 : P_T1;
      ctx.fillStyle = pal[Math.floor(hsh * pal.length)];
      ctx.beginPath(); ctx.moveTo(sx, sy - SY); ctx.lineTo(sx + SX, sy); ctx.lineTo(sx, sy + SY); ctx.lineTo(sx - SX, sy); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.lineWidth = 1;
    for (let x = -H; x <= H; x++) for (let y = -H; y <= H; y++) {
      if (x > WORLD.bridge.x1 && x < WORLD.bridge.x2) continue;
      const sx = (x - y) * SX, sy = (x + y) * SY;
      if (sx < left || sx > right || sy < top || sy > bottom || hash2(x, y) < 0.64) continue;
      const bx = sx + (hash2(x + 7, y + 3) - 0.5) * 52, by = sy + (hash2(x + 11, y + 5) - 0.5) * 18 + 5, lean = (hash2(x + 17, y + 2) - 0.5) * 5;
      ctx.moveTo(bx, by); ctx.lineTo(bx + lean - 2, by - 5); ctx.moveTo(bx + 3, by + 1); ctx.lineTo(bx + lean + 5, by - 4);
    }
    ctx.strokeStyle = 'rgba(164,190,130,0.16)'; ctx.stroke();
    this.drawChasm(ctx, time);
    this.drawRoad(ctx, 'x', -H + 1, WORLD.bridge.x1, 1.35);
    this.drawRoad(ctx, 'x', WORLD.bridge.x2, H - 1, 1.35);
    this.drawRoad(ctx, 'y', -H + 1, H - 1, 1.05);
    this.drawCourtyard(ctx, time);
    this.drawBridge(ctx, time);
    for (const pr of this.props) if (pr.kind === 'pillar') {
      const s = isoToScreen(pr.x, pr.y);
      oval(ctx, s.x, s.y + 4, 38, 18, 'rgba(20,25,28,.55)', 'rgba(140,135,112,.2)', 1.5);
      ctx.strokeStyle = 'rgba(8,12,14,.5)'; ctx.beginPath(); ctx.moveTo(s.x - 22, s.y + 2); ctx.lineTo(s.x - 8, s.y + 8); ctx.lineTo(s.x + 2, s.y + 4); ctx.lineTo(s.x + 16, s.y + 12); ctx.stroke();
    }
    ctx.restore();
  }

  private drawChasm(ctx: CanvasRenderingContext2D, time: number): void {
    const b = WORLD.bridge, a = isoToScreen(b.x1, -H), bb = isoToScreen(b.x1, H), c = isoToScreen(b.x2, H), d = isoToScreen(b.x2, -H);
    const g = ctx.createLinearGradient(isoToScreen(b.x1, 0).x, isoToScreen(b.x1, 0).y, isoToScreen(b.x2, 0).x, isoToScreen(b.x2, 0).y);
    g.addColorStop(0, '#040a11'); g.addColorStop(0.28, '#0b1b2b'); g.addColorStop(0.6, '#102a40'); g.addColorStop(0.82, '#091a29'); g.addColorStop(1, '#03080e');
    ctx.save(); poly(ctx, [a, bb, c, d]); ctx.fillStyle = g; ctx.fill(); ctx.clip();
    for (let i = 0; i < 34; i++) {
      const yy = -H + ((i * 2.15 + time * (0.45 + (i % 3) * 0.12)) % (H * 2)) - 1.2;
      const xx = b.x1 + 0.45 + ((i * 7) % 13) * 0.255, len = 0.7 + (i % 5) * 0.33;
      const p1 = isoToScreen(xx, yy), p2 = isoToScreen(xx + 0.25, yy + len);
      ctx.strokeStyle = `rgba(${i % 3 === 0 ? '145,205,235' : '80,135,185'},${0.08 + (i % 4) * 0.03})`; ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    ctx.restore();
    const g2 = ctx.createLinearGradient(0, -50, 0, 90); g2.addColorStop(0, 'rgba(108,170,205,0)'); g2.addColorStop(.5, 'rgba(108,170,205,.08)'); g2.addColorStop(1, 'rgba(108,170,205,0)');
    poly(ctx, [isoToScreen(b.x1 + 0.6, -6), isoToScreen(b.x1 + 0.6, 6), isoToScreen(b.x2 - 0.6, 6), isoToScreen(b.x2 - 0.6, -6)]); ctx.fillStyle = g2; ctx.fill();
    for (const side of [b.x1, b.x2]) {
      ctx.strokeStyle = 'rgba(117,147,160,.25)'; ctx.lineWidth = 2.2; ctx.beginPath(); const p = isoToScreen(side, -H), q = isoToScreen(side, H); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      for (let y = -H + 0.4; y < H; y += 1.35) {
        if (Math.abs(y) < b.halfWidth + 0.6) continue;
        const hsh = hash2(Math.round(side * 10), Math.round(y * 10)), s = isoToScreen(side + (side === b.x1 ? -0.28 : 0.28), y), sz = 5 + hsh * 7;
        ctx.fillStyle = hsh > 0.5 ? '#161f22' : '#0c1316'; ctx.beginPath(); ctx.moveTo(s.x - sz, s.y + 3); ctx.lineTo(s.x - sz * 0.3, s.y - sz * 0.7); ctx.lineTo(s.x + sz, s.y - sz * 0.1); ctx.lineTo(s.x + sz * 0.6, s.y + 6); ctx.closePath(); ctx.fill();
      }
    }
  }

  private drawRoad(ctx: CanvasRenderingContext2D, axis: 'x' | 'y', from: number, to: number, half: number): void {
    const pt = (u: number, v: number) => axis === 'x' ? isoToScreen(u, v) : isoToScreen(v, u);
    const mid = (from + to) / 2, e0 = pt(mid, -half), e1 = pt(mid, half);
    const g = ctx.createLinearGradient(e0.x, e0.y, e1.x, e1.y); g.addColorStop(0, '#33342f'); g.addColorStop(.5, '#45433c'); g.addColorStop(1, '#2c2d2a');
    poly(ctx, [pt(from, -half), pt(to, -half), pt(to, half), pt(from, half)]); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(8,10,12,.36)'; ctx.lineWidth = 1.2;
    for (let u = Math.ceil(from); u < to; u += 1.05) {
      const p = pt(u, -half), q = pt(u + 0.01, half); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(178,170,148,.12)'; ctx.lineWidth = 1;
    for (let u = Math.floor(from) + 0.5; u < to; u += 2.1) {
      const p = pt(u, -half * 0.3), q = pt(u + 0.05, half * 0.3); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    ctx.restore();
    for (const v of [-half, half]) {
      const p = pt(from, v), q = pt(to, v); ctx.strokeStyle = '#111513'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(161,150,125,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p.x, p.y - 1); ctx.lineTo(q.x, q.y - 1); ctx.stroke();
    }
  }

  private drawCourtyard(ctx: CanvasRenderingContext2D, time: number): void {
    const r = WORLD.safeRadius, rx = r * SX * Math.SQRT2, ry = r * SY * Math.SQRT2;
    const g = ctx.createRadialGradient(-40, -36, 22, 0, 0, rx);
    g.addColorStop(0, '#555760'); g.addColorStop(.45, '#3c4049'); g.addColorStop(1, '#252a32');
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.clip();
    ctx.strokeStyle = 'rgba(8,11,15,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU, p = isoToScreen(Math.cos(a) * 1.75, Math.sin(a) * 1.75), q = isoToScreen(Math.cos(a) * r, Math.sin(a) * r);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    for (const rad of [2.15, 3.55, 4.95, 6.35]) {
      ctx.beginPath(); ctx.ellipse(0, 0, rad * SX * Math.SQRT2, rad * SY * Math.SQRT2, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(6,9,13,.42)'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, rad * SX * Math.SQRT2 + 2, rad * SY * Math.SQRT2 + 1, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(190,184,164,.12)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.strokeStyle = '#10141a'; ctx.lineWidth = 10; ctx.stroke();
    ctx.strokeStyle = '#7b725f'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.save(); ctx.setLineDash([9, 11]); ctx.lineDashOffset = -time * 7; ctx.strokeStyle = 'rgba(120,205,255,.42)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, rx - 17, ry - 8.5, 0, 0, TAU); ctx.stroke(); ctx.restore();
    const glow = ctx.createRadialGradient(0, -12, 6, 0, -12, 190); glow.addColorStop(0, 'rgba(85,185,255,.2)'); glow.addColorStop(.55, 'rgba(70,145,255,.06)'); glow.addColorStop(1, 'rgba(60,120,255,0)');
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = glow; ctx.beginPath(); ctx.ellipse(0, -12, 205, 118, 0, 0, TAU); ctx.fill(); ctx.restore();
  }

  private drawBridge(ctx: CanvasRenderingContext2D, time: number): void {
    const b = WORLD.bridge, hw = b.halfWidth, p = (u: number, v: number) => isoToScreen(u, v);
    poly(ctx, [p(b.x1, -hw), p(b.x2, -hw), p(b.x2, hw), p(b.x1, hw)]); ctx.fillStyle = '#343b43'; ctx.fill();
    ctx.save(); ctx.clip();
    for (let u = b.x1; u < b.x2; u += 0.68) {
      const u2 = Math.min(b.x2, u + 0.63), h = hash2(Math.round(u * 100), 7), shade = h > 0.52 ? '#5b646d' : h > 0.26 ? '#4e5760' : '#454e57';
      poly(ctx, [p(u, -hw), p(u2, -hw), p(u2, hw), p(u, hw)]); ctx.fillStyle = shade; ctx.fill();
      ctx.strokeStyle = 'rgba(10,14,18,.62)'; ctx.lineWidth = 1.2; ctx.beginPath(); let s = p(u2, -hw), e = p(u2, hw); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
      if (Math.round((u - b.x1) / 0.68) % 2 === 0) { ctx.strokeStyle = 'rgba(10,14,18,.5)'; ctx.beginPath(); s = p(u, 0); e = p(u2, 0); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(205,218,226,.11)'; ctx.beginPath(); s = p(u + 0.1, -hw * 0.82); e = p(u2 - 0.06, -hw * 0.82); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
    }
    ctx.restore();
    for (const v of [-hw, hw]) {
      const s = p(b.x1, v), e = p(b.x2, v);
      ctx.strokeStyle = '#141a20'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
      ctx.strokeStyle = '#77817e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, s.y - 3); ctx.lineTo(e.x, e.y - 3); ctx.stroke();
      ctx.strokeStyle = '#4f5960'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(s.x + 4, s.y - 15); ctx.lineTo(e.x - 4, e.y - 15); ctx.stroke();
      ctx.strokeStyle = 'rgba(184,192,184,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(s.x + 4, s.y - 17); ctx.lineTo(e.x - 4, e.y - 17); ctx.stroke();
    }
    for (const u of [b.x1 + 0.28, b.x2 - 0.28]) for (const v of [-hw, hw]) {
      const s = p(u, v), glow = .55 + .3 * Math.sin(time * 2.2 + u + v);
      oval(ctx, s.x, s.y, 10, 4.5, 'rgba(0,0,0,.4)'); ctx.fillStyle = '#303943'; ctx.fillRect(s.x - 5, s.y - 39, 10, 40); ctx.fillStyle = '#65717a'; ctx.fillRect(s.x - 5, s.y - 39, 2.4, 40); ctx.fillStyle = '#7e8a8a'; ctx.fillRect(s.x - 8, s.y - 42, 16, 4);
      const gl = ctx.createRadialGradient(s.x, s.y - 49, 1, s.x, s.y - 49, 28); gl.addColorStop(0, `rgba(135,225,255,${glow})`); gl.addColorStop(1, 'rgba(80,170,255,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(s.x, s.y - 49, 28, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9f4ff'; ctx.beginPath(); ctx.moveTo(s.x, s.y - 57); ctx.lineTo(s.x + 5, s.y - 49); ctx.lineTo(s.x, s.y - 41); ctx.lineTo(s.x - 5, s.y - 49); ctx.closePath(); ctx.fill();
    }
  }

  /** Foreground atmospheric pass rendered in screen space after all entities. */
  renderAtmosphere(ctx: CanvasRenderingContext2D, time: number, w: number, h: number): void {
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(4,8,20,.55)'); g.addColorStop(.3, 'rgba(0,0,0,0)'); g.addColorStop(.75, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,4,9,.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 === 0 ? 1 : -1, cx = ((time * (7 + i * 2) * dir + i * (w / 4.4)) % (w + 700) + (w + 700)) % (w + 700) - 350;
      const cy = h * (0.16 + i * 0.14) + Math.sin(time * 0.3 + i) * 18, rad = 250 + i * 24;
      const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad); fg.addColorStop(0, `rgba(120,162,180,${0.045 + (i % 3) * 0.015})`); fg.addColorStop(1, 'rgba(120,162,180,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(cx, cy, rad * 1.45, rad * 0.55, 0, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < 28; i++) {
      const seed = hash2(i * 13 + 5, i * 7 + 3), x = ((seed * w + Math.sin(time * 0.35 + i * 2.3) * 46 + time * (i % 3 ? 4 : -3)) % w + w) % w;
      const y = ((hash2(i + 40, i * 3) * h + Math.cos(time * 0.42 + i * 1.7) * 34) % h + h) % h, a = 0.12 + 0.38 * Math.pow(Math.sin(time * 1.25 + i), 2);
      ctx.fillStyle = i % 4 === 0 ? `rgba(255,205,135,${a})` : `rgba(145,214,255,${a})`; ctx.beginPath(); ctx.arc(x, y, 1 + seed * 1.8, 0, TAU); ctx.fill();
    }
    const v = ctx.createRadialGradient(w / 2, h * 0.47, Math.min(w, h) * 0.22, w / 2, h * 0.47, Math.max(w, h) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.62, 'rgba(0,0,0,.22)'); v.addColorStop(1, 'rgba(0,1,5,.8)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h); ctx.restore();
  }

  drawProp(ctx: CanvasRenderingContext2D, prop: WorldProp, sx: number, sy: number, time: number): void {
    const variant = prop.variant ?? 0;
    ctx.save(); ctx.translate(sx, sy);
    if (prop.kind === 'fountain') {
      const pulse = .88 + Math.sin(time * 2.5) * .12;
      let g = ctx.createRadialGradient(0, -44, 6, 0, -44, 152); g.addColorStop(0, `rgba(86,205,255,${.34 * pulse})`); g.addColorStop(.45, 'rgba(65,150,255,.12)'); g.addColorStop(1, 'rgba(65,150,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -38, 152, 106, 0, 0, TAU); ctx.fill();
      oval(ctx, 0, 7, 88, 35, 'rgba(0,0,0,.42)'); oval(ctx, 0, 0, 82, 35, '#242a34', '#11151c', 2); oval(ctx, 0, -10, 80, 33, '#4d5665', '#8b8c84', 1.4);
      g = ctx.createRadialGradient(-14, -22, 3, 0, -14, 68); g.addColorStop(0, '#c2f3ff'); g.addColorStop(.35, '#55c7f4'); g.addColorStop(1, '#0c3962');
      oval(ctx, 0, -14, 65, 25, g); ctx.save(); ctx.beginPath(); ctx.ellipse(0, -14, 65, 25, 0, 0, TAU); ctx.clip();
      for (let i = 0; i < 3; i++) { const rr = (time * .32 + i / 3) % 1; ctx.globalAlpha = 1 - rr; oval(ctx, 0, -14, 8 + rr * 55, 3 + rr * 21, '', 'rgba(200,242,255,.8)', 1.2); } ctx.restore(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#616b7c'; ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(-9, -56); ctx.lineTo(9, -56); ctx.lineTo(14, -12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e3643'; ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(3, -56); ctx.lineTo(9, -56); ctx.lineTo(14, -12); ctx.closePath(); ctx.fill();
      oval(ctx, 0, -58, 33, 14, '#252c37'); oval(ctx, 0, -64, 34, 14, '#687386', '#a7ada9', 1.2); oval(ctx, 0, -65, 25, 9, '#82e2ff');
      ctx.strokeStyle = 'rgba(151,228,255,.56)'; ctx.lineWidth = 1.7;
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * 5, -66); ctx.quadraticCurveTo(side * 49, -57, side * 42, -21); ctx.stroke(); }
      g = ctx.createLinearGradient(-12, -106, 12, -58); g.addColorStop(0, '#f2fdff'); g.addColorStop(.45, '#72d9ff'); g.addColorStop(1, '#1b64b5');
      ctx.save(); ctx.shadowColor = '#61cbff'; ctx.shadowBlur = 22; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -100); ctx.lineTo(14, -77); ctx.lineTo(0, -54); ctx.lineTo(-14, -77); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(232,250,255,.72)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -100); ctx.lineTo(0, -54); ctx.moveTo(-14, -77); ctx.lineTo(0, -68); ctx.lineTo(14, -77); ctx.stroke();
      for (let i = 0; i < 7; i++) { const a = time * .8 + i * .9; ctx.fillStyle = `rgba(178,239,255,${.3 + .35 * Math.sin(time * 3 + i)})`; ctx.beginPath(); ctx.arc(Math.cos(a) * (30 + 6 * Math.sin(time * 2 + i)), -62 - Math.abs(Math.sin(a * 1.4)) * 44, 1.8, 0, TAU); ctx.fill(); }
    } else if (prop.kind === 'goblin') {
      const bob = Math.sin(time * 2.2) * 2;
      oval(ctx, 0, 4, 28, 11, 'rgba(0,0,0,.42)'); ctx.translate(0, bob);
      ctx.fillStyle = '#4a3422'; ctx.fillRect(-13, -14, 10, 15); ctx.fillRect(4, -14, 10, 15); ctx.fillStyle = '#1d1712'; ctx.fillRect(-15, -3, 14, 5); ctx.fillRect(3, -3, 14, 5);
      ctx.fillStyle = '#65432b'; ctx.beginPath(); ctx.moveTo(-17, -36); ctx.quadraticCurveTo(0, -45, 17, -36); ctx.lineTo(21, -11); ctx.quadraticCurveTo(0, -3, -21, -11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3c6e48'; ctx.beginPath(); ctx.ellipse(0, -35, 15, 16, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7fa657'; ctx.beginPath(); ctx.ellipse(-12, -42, 11, 6, -.35, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(13, -31, 10, 6, .4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -53, 18, 16, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, -59); ctx.lineTo(-34, -70); ctx.lineTo(-18, -48); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(14, -59); ctx.lineTo(34, -70); ctx.lineTo(18, -48); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c8a657'; ctx.fillRect(-14, -58, 11, 8); ctx.fillRect(3, -58, 11, 8); ctx.fillStyle = '#17251b'; ctx.fillRect(-12, -56, 7, 5); ctx.fillRect(5, -56, 7, 5);
      ctx.fillStyle = '#ffe686'; ctx.beginPath(); ctx.arc(-8, -54, 2.2, 0, TAU); ctx.arc(9, -54, 2.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#426f45'; ctx.beginPath(); ctx.moveTo(-1, -52); ctx.lineTo(-5, -46); ctx.lineTo(2, -47); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c19b52'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -39); ctx.lineTo(-19, -14); ctx.moveTo(12, -39); ctx.lineTo(19, -14); ctx.stroke();
      const gl = ctx.createRadialGradient(26, -24, 1, 26, -24, 24); gl.addColorStop(0, 'rgba(255,184,80,.55)'); gl.addColorStop(1, 'rgba(255,134,45,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(26, -24, 24, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e8b45e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(26, -23, 7, 0, TAU); ctx.moveTo(19, -23); ctx.lineTo(33, -23); ctx.moveTo(26, -30); ctx.lineTo(26, -16); ctx.stroke();
      ctx.restore(); ctx.save(); ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(5,8,12,.82)'; ctx.fillRect(sx - 66, sy - 103, 132, 36); ctx.strokeStyle = 'rgba(197,166,102,.62)'; ctx.lineWidth = 1; ctx.strokeRect(sx - 65.5, sy - 102.5, 131, 35);
      ctx.font = '700 11px "Palatino Linotype", Georgia, serif'; ctx.fillStyle = '#f0d492'; ctx.fillText('CHAOS GOBLIN', sx, sy - 88);
      ctx.font = '700 9px "Segoe UI", sans-serif'; ctx.fillStyle = '#94ddff'; ctx.fillText('[M]  CHAOS MACHINE', sx, sy - 75);
    } else if (prop.kind === 'brazier') {
      const pulse = .8 + .2 * Math.sin(time * 8 + sx * .01);
      let g = ctx.createRadialGradient(0, -44, 2, 0, -44, 68); g.addColorStop(0, `rgba(255,153,66,${.34 * pulse})`); g.addColorStop(1, 'rgba(255,110,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -44, 68, 0, TAU); ctx.fill();
      oval(ctx, 0, 4, 20, 8, 'rgba(0,0,0,.45)'); ctx.strokeStyle = '#514d46'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-7, -24); ctx.moveTo(12, 0); ctx.lineTo(7, -24); ctx.stroke();
      ctx.fillStyle = '#2e2f33'; ctx.beginPath(); ctx.moveTo(-22, -34); ctx.lineTo(22, -34); ctx.lineTo(14, -20); ctx.lineTo(-14, -20); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#755e40'; ctx.fillRect(-22, -37, 44, 5);
      for (const [dx, stretch, col] of [[-8, 19, '#ff7a2d'], [8, 17, '#ff922f'], [0, 27, '#ffc24d'], [0, 14, '#fff0a8']] as [number, number, string][]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(dx - 7, -34); ctx.quadraticCurveTo(dx - 10, -34 - stretch * .45, dx + Math.sin(time * 9 + dx) * 4, -34 - stretch * pulse); ctx.quadraticCurveTo(dx + 10, -34 - stretch * .4, dx + 7, -34); ctx.closePath(); ctx.fill();
      }
    } else if (prop.kind === 'pillar') {
      const hh = 58 + variant * 15;
      oval(ctx, 0, 5, 26, 11, 'rgba(0,0,0,.4)'); ctx.fillStyle = '#343834'; ctx.fillRect(-21, -9, 42, 12); ctx.fillStyle = '#52564f'; ctx.fillRect(-21, -12, 42, 5);
      const g = ctx.createLinearGradient(-14, 0, 14, 0); g.addColorStop(0, '#555a55'); g.addColorStop(.45, '#393d39'); g.addColorStop(1, '#1e2220'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-13, -11); ctx.lineTo(-12, -hh); ctx.lineTo(-5, -hh - 8); ctx.lineTo(1, -hh - 2); ctx.lineTo(8, -hh - 11); ctx.lineTo(13, -hh + 3); ctx.lineTo(14, -11); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(13,16,16,.55)'; ctx.lineWidth = 1.5; for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(dx, -14); ctx.lineTo(dx * .9, -hh + 1); ctx.stroke(); }
      ctx.fillStyle = '#3f6a4b'; ctx.globalAlpha = .55; ctx.fillRect(-14, -hh + 14, 9, 7); ctx.fillRect(3, -23, 11, 8); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(10,12,12,.7)'; ctx.beginPath(); ctx.moveTo(5, -hh * .55); ctx.lineTo(-2, -hh * .38); ctx.lineTo(4, -hh * .25); ctx.stroke();
    } else if (prop.kind === 'tree') {
      oval(ctx, 4, 4, 36, 13, 'rgba(0,0,0,.34)');
      const trunk = variant === 0 ? '#332a23' : variant === 1 ? '#292b27' : '#2b2420'; ctx.strokeStyle = trunk; ctx.fillStyle = trunk; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.quadraticCurveTo(-2, -32, -5, -57); ctx.lineTo(7, -59); ctx.quadraticCurveTo(6, -28, 12, 0); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-1, -52); ctx.lineTo(-25, -78); ctx.lineTo(-35, -104); ctx.moveTo(-17, -67); ctx.lineTo(-34, -74); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -55); ctx.lineTo(24, -82); ctx.lineTo(30, -111); ctx.moveTo(16, -69); ctx.lineTo(33, -76); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -57); ctx.lineTo(1, -96); ctx.lineTo(-9, -121); ctx.moveTo(1, -84); ctx.lineTo(13, -103); ctx.stroke();
      ctx.fillStyle = variant === 1 ? 'rgba(86,112,76,.42)' : 'rgba(119,83,50,.36)';
      for (let i = 0; i < 7; i++) { const a = i * 1.8 + variant, tx = Math.cos(a) * (24 + i * 2), ty = -78 - i * 5; ctx.beginPath(); ctx.ellipse(tx, ty, 8 + (i % 3) * 3, 4, a, 0, TAU); ctx.fill(); }
    } else if (prop.kind === 'rock') {
      oval(ctx, 0, 4, 29, 11, 'rgba(0,0,0,.35)');
      const g = ctx.createLinearGradient(-20, -30, 22, 5); g.addColorStop(0, '#575d60'); g.addColorStop(1, '#20272b'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-25, 1); ctx.lineTo(-16, -21); ctx.lineTo(2, -31); ctx.lineTo(20, -19); ctx.lineTo(27, 1); ctx.lineTo(9, 9); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(91,128,82,.5)'; ctx.beginPath(); ctx.moveTo(-16, -21); ctx.lineTo(2, -31); ctx.lineTo(13, -24); ctx.lineTo(-5, -17); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3f4a52'; ctx.beginPath(); ctx.ellipse(20 + variant * 3, 2, 10, 7, 0, 0, TAU); ctx.fill();
    } else if (prop.kind === 'banner') {
      oval(ctx, 0, 3, 13, 6, 'rgba(0,0,0,.4)'); ctx.fillStyle = '#3f3225'; ctx.fillRect(-2.5, -108, 5, 110); ctx.fillStyle = '#8c6e47'; ctx.fillRect(-2.5, -108, 1.8, 110); ctx.fillStyle = '#b39158'; ctx.beginPath(); ctx.arc(0, -110, 5, 0, TAU); ctx.fill();
      ctx.fillRect(-2, -99, 31, 3.5);
      const wave = Math.sin(time * 2.4 + variant * 2) * 5, g = ctx.createLinearGradient(0, -96, 0, -20); g.addColorStop(0, variant ? '#6d2026' : '#5d1d2a'); g.addColorStop(1, '#2f1118'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(4, -95); ctx.lineTo(27, -95); ctx.quadraticCurveTo(23 + wave, -68, 30 - wave, -45); ctx.lineTo(25, -51); ctx.lineTo(20 + wave, -31); ctx.lineTo(14, -42); ctx.lineTo(7 - wave, -25); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(222,182,106,.65)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(6, -92); ctx.lineTo(25, -92); ctx.stroke();
      ctx.fillStyle = 'rgba(234,194,112,.8)'; ctx.beginPath(); ctx.moveTo(15, -80); ctx.lineTo(19, -73); ctx.lineTo(15, -66); ctx.lineTo(11, -73); ctx.closePath(); ctx.fill();
    } else {
      oval(ctx, 0, 3, 15, 6, 'rgba(0,0,0,.4)'); ctx.fillStyle = '#30251b'; ctx.fillRect(-4, -70, 8, 72); ctx.fillStyle = '#7d6341'; ctx.fillRect(-4, -70, 2.5, 72);
      const sway = Math.sin(time * 1.4 + variant) * 2; ctx.fillStyle = '#4a3925'; ctx.strokeStyle = '#a48556'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-31, -75 + sway); ctx.lineTo(27, -75 + sway); ctx.lineTo(38, -64 + sway); ctx.lineTo(27, -53 + sway); ctx.lineTo(-31, -53 + sway); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore(); ctx.save(); ctx.textAlign = 'center'; ctx.font = '700 10px "Palatino Linotype", Georgia, serif';
      ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineWidth = 3; const label = variant ? 'SHADOW REACH  ◂' : 'DARK BRIDGE  ▸'; ctx.strokeText(label, sx, sy - 60 + sway); ctx.fillStyle = '#e5cc99'; ctx.fillText(label, sx, sy - 60 + sway);
    }
    ctx.restore();
  }
}
