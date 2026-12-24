// ASHBOOM — rigging helpers: two-bone IK, tapered limbs, fur & cloth strokes.
// All characters/creatures are drawn as articulated rigs (bones + joints), never flat sprites.

import { TAU, hash2 } from './config.js';

/** Two-bone IK: shoulder/hip A -> target B, bone lengths l1,l2, bend sign (+1/-1). Returns joint. */
export function ik2(ax, ay, bx, by, l1, l2, bend = 1){
  let dx = bx - ax, dy = by - ay;
  let d = Math.hypot(dx, dy) || 0.0001;
  const dMax = l1 + l2 - 0.001, dMin = Math.abs(l1 - l2) + 0.001;
  if (d > dMax){ dx *= dMax / d; dy *= dMax / d; d = dMax; }
  if (d < dMin){ dx *= dMin / d; dy *= dMin / d; d = dMin; }
  const cosA = clamp01((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const ang = Math.acos(cosA) * bend;
  const base = Math.atan2(dy, dx);
  return [ ax + Math.cos(base + ang) * l1, ay + Math.sin(base + ang) * l1 ];
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

/** Tapered limb segment with round joints. */
export function limb(ctx, x1, y1, x2, y2, w1, w2, fill, stroke = null){
  const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a);
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
  ctx.arc(x2, y2, w2, a + Math.PI / 2, a - Math.PI / 2);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.arc(x1, y1, w1, a - Math.PI / 2, a + Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke){ ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
}

/** Joint dot (knee/elbow highlight). */
export function joint(ctx, x, y, r, fill){
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
}

/**
 * Shaggy fur body: filled ellipse with spiked outline + interior fur strokes.
 * seed keeps the fur pattern stable per creature.
 */
export function furBody(ctx, cx, cy, rx, ry, base, light, dark, seed = 1, spikes = 26, wind = 0){
  // spiked silhouette
  ctx.beginPath();
  for (let i = 0; i <= spikes; i++){
    const t = (i / spikes) * TAU;
    const j = hash2(seed * 97 + i, seed * 13);
    const len = 1 + j * 4.5;
    const px = cx + Math.cos(t) * (rx + Math.sin(wind + i) * 0.8);
    const py = cy + Math.sin(t) * (ry + Math.cos(wind * 0.7 + i) * 0.6);
    const ox = Math.cos(t) * len, oy = Math.sin(t) * len;
    if (i === 0) ctx.moveTo(px + ox, py + oy);
    else ctx.lineTo(px + ox, py + oy);
  }
  ctx.closePath();
  ctx.fillStyle = base; ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 1.4; ctx.stroke();

  // interior fur strokes
  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx - 1, ry - 1, 0, 0, TAU); ctx.clip();
  const n = Math.floor(rx * ry / 22);
  for (let i = 0; i < n; i++){
    const h1 = hash2(seed * 31 + i, 7), h2 = hash2(seed * 17 + i, 53);
    const fx = cx - rx + h1 * rx * 2;
    const fy = cy - ry + h2 * ry * 2;
    const sway = Math.sin(wind * 1.3 + i * 0.7) * 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + 3 + sway, fy + 4, fx + 1 + sway, fy + 8 + h1 * 5);
    ctx.strokeStyle = (i % 3 === 0) ? light : dark;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // top light
  const g = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  g.addColorStop(0, light + '55'); g.addColorStop(0.5, 'transparent'); g.addColorStop(1, dark + '66');
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fillStyle = g; ctx.fill();
}

/** Cloth fold lines along a hem (garment texture detail). */
export function clothFolds(ctx, x, y, w, h, n, color, wind = 0){
  ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
  for (let i = 0; i < n; i++){
    const fx = x + (i + 0.5) * (w / n) + Math.sin(wind + i) * 1.2;
    ctx.beginPath();
    ctx.moveTo(fx, y + 2);
    ctx.quadraticCurveTo(fx + (i % 2 ? 2 : -2), y + h * 0.5, fx + (i % 2 ? 1 : -1), y + h - 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Stitching / seam dashes (leather straps, cloak seams). */
export function stitch(ctx, x1, y1, x2, y2, n, color, r = 1.2){
  ctx.fillStyle = color;
  for (let i = 0; i <= n; i++){
    const t = i / n;
    ctx.fillRect(x1 + (x2 - x1) * t - r / 2, y1 + (y2 - y1) * t - r / 2, r, r);
  }
}

/** Simple eye with highlight — used on every face. */
export function eye(ctx, x, y, r, iris = '#241d17'){
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = iris; ctx.fill();
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.38, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
}
