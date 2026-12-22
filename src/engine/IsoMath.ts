import type { Vec2 } from '../types/game';

export const TILE_WIDTH = 80;
export const TILE_HEIGHT = 40;
export const TILE_HALF_W = TILE_WIDTH / 2;
export const TILE_HALF_H = TILE_HEIGHT / 2;

/** Project a world-space point (tile units) into isometric screen space. */
export function isoToScreen(x: number, y: number): Vec2 {
  return { x: (x - y) * TILE_HALF_W, y: (x + y) * TILE_HALF_H };
}

/** Exact inverse of isoToScreen. */
export function screenToIso(screenX: number, screenY: number): Vec2 {
  const a = screenX / TILE_HALF_W;
  const b = screenY / TILE_HALF_H;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Painter's-order key: larger screen-space Y means drawn later. */
export function tileDepth(x: number, y: number): number {
  return x + y;
}

export function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function distanceSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Frame-rate independent exponential smoothing. */
export function damp(a: number, b: number, lambda: number, dt: number): number {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

export function normalize(dx: number, dy: number): Vec2 {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

/** Screen-space angle of a world-space velocity vector. */
export function isoVelocityAngle(vx: number, vy: number): number {
  return Math.atan2((vx + vy) * TILE_HALF_H, (vx - vy) * TILE_HALF_W);
}
