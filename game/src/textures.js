// ASHBOOM — procedural texture factory: tiles, props, buildings, landmarks.
// Everything is prerendered once into offscreen canvases (variant-stable via seeded noise).

import { PAL, hash2, mulberry32, TAU } from './config.js';

export const TEX = { ready: false, tiles: {}, props: {}, buildings: {} };

function cv(w, h){ const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
function poly(ctx, pts, close = true){
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  if (close) ctx.closePath();
}
function speckle(ctx, w, h, n, color, alpha, rnd, r = 1.3){
  ctx.fillStyle = color; ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++){
    const x = rnd() * w, y = rnd() * h, rr = 0.4 + rnd() * r;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function strokeSeg(ctx, x1, y1, x2, y2, w, color){
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
}

/* ---------------- tiles ---------------- */
function diamond(ctx, fill, stroke){
  // overfill past the canvas edge so neighbouring tiles share pixels — no seam grid
  ctx.beginPath();
  ctx.moveTo(32, -2); ctx.lineTo(66, 16); ctx.lineTo(32, 34); ctx.lineTo(-2, 16);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke){ ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
function makeTile(kind, v){
  const c = cv(64, 32), x = c.getContext('2d'), rnd = mulberry32(kind.length * 977 + v * 31 + 5);
  if (kind === 'ash'){
    diamond(x, PAL.ash);
    // large soft blotches — organic drift instead of a checkerboard
    for (let i = 0; i < 3; i++){
      x.globalAlpha = 0.10 + rnd() * 0.08;
      x.fillStyle = rnd() > 0.5 ? PAL.ashLight : PAL.ashDark;
      x.beginPath();
      x.ellipse(rnd() * 64, rnd() * 32, 10 + rnd() * 16, 5 + rnd() * 8, rnd() * 3, 0, TAU);
      x.fill();
    }
    x.globalAlpha = 1;
    speckle(x, 64, 32, 46, PAL.ashDark, 0.5, rnd, 1.1);
    speckle(x, 64, 32, 14, '#b7b4ad', 0.5, rnd, 0.9);
    // (no directional strokes — they clumped into visible patches once variants
    //  were chosen by smooth noise; blotches + speckle carry the texture)
  } else if (kind === 'grass'){
    diamond(x, PAL.grass);
    speckle(x, 64, 32, 40, PAL.grassDark, 0.55, rnd, 1.2);
    // dry tufts
    x.strokeStyle = '#7e7768'; x.lineWidth = 1; x.lineCap = 'round';
    for (let i = 0; i < 9; i++){
      const px = 6 + rnd() * 52, py = 4 + rnd() * 24;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 4, py - 3 - rnd() * 3); x.stroke();
    }
  } else if (kind === 'cobble'){
    diamond(x, PAL.cobbleDark);
    const rnd2 = mulberry32(v * 7 + 11);
    for (let i = 0; i < 14; i++){
      const px = rnd2() * 56 + 4, py = rnd2() * 24 + 4, w = 7 + rnd2() * 8, h = 4 + rnd2() * 4;
      x.beginPath(); x.ellipse(px, py, w / 2, h / 2, 0, 0, TAU);
      x.fillStyle = rnd2() > 0.5 ? PAL.cobble : '#a8a296'; x.fill();
      x.strokeStyle = 'rgba(60,56,50,0.4)'; x.lineWidth = 0.8; x.stroke();
    }
  } else if (kind === 'road'){
    diamond(x, PAL.road);
    speckle(x, 64, 32, 30, '#9a9384', 0.5, rnd, 1.1);
    strokeSeg(x, 16, 6, 34, 28, 3, 'rgba(140,132,118,0.12)');   // wheel rut (subtle)
    strokeSeg(x, 30, 4, 48, 26, 3, 'rgba(140,132,118,0.10)');
  } else if (kind === 'dirt'){
    diamond(x, PAL.dirt);
    speckle(x, 64, 32, 36, '#7b7264', 0.5, rnd, 1.2);
  } else if (kind === 'shore'){
    diamond(x, PAL.shore);
    speckle(x, 64, 32, 30, '#8d8474', 0.5, rnd, 1.1);
    strokeSeg(x, 8, 18, 50, 14, 1.5, 'rgba(110,104,92,0.24)');
  } else if (kind === 'plank'){
    diamond(x, PAL.wood);
    for (let i = 0; i < 5; i++) strokeSeg(x, 4 + i * 12, 2, 20 + i * 12, 30, 1, 'rgba(60,48,38,0.55)');
    speckle(x, 64, 32, 16, '#8f7c64', 0.5, rnd, 0.9);
  } else if (kind === 'water'){
    diamond(x, PAL.water);
    speckle(x, 64, 32, 22, PAL.waterDeep, 0.5, rnd, 1.4);
    x.strokeStyle = 'rgba(178,196,204,0.5)'; x.lineWidth = 1.2;
    for (let i = 0; i < 3; i++){
      const py = 8 + rnd() * 16, px = 10 + rnd() * 30;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 6, py - 2, px + 13, py); x.stroke();
    }
  }
  return c;
}

/* ---------------- props (billboards, anchor bottom-center) ---------------- */
function branch(ctx, x, y, ang, len, w, depth, rnd){
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  const mx = (x + x2) / 2 + (rnd() - 0.5) * 5, my = (y + y2) / 2 + (rnd() - 0.5) * 5;
  ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
  if (depth > 0 && w > 1.1){
    const n = rnd() < 0.35 ? 3 : 2;
    for (let i = 0; i < n; i++){
      const side = i % 2 ? 1 : -1;
      const na = ang + side * (0.45 + rnd() * 0.75) + (rnd() - 0.5) * 0.25;
      branch(ctx, x2, y2, na, len * (0.6 + rnd() * 0.2), w * 0.6, depth - 1, rnd);
    }
  }
}
function drawTree(v, petrified = false){
  const rnd = mulberry32(v * 131 + (petrified ? 77 : 3));
  const W = 120 + rnd() * 40, H = 150 + rnd() * 55;
  const c = cv(W, H), x = c.getContext('2d');
  const bx = W / 2, by = H - 6;
  const depth = petrified ? 5 : 4;
  const pass = (col, dw) => {
    x.strokeStyle = col;
    branch(x, bx, by, -Math.PI / 2 + (rnd() - 0.5) * 0.3, 38 + rnd() * 16,
           (petrified ? 9 : 7) + dw, depth, rnd);
  };
  const outline = petrified ? 'rgba(70,66,60,0.9)' : 'rgba(40,34,28,0.85)';
  pass(outline, 3);                                   // outline pass
  x.save(); x.translate(0, -1.2); x.scale(0.92, 0.96); // inner fill pass
  pass(petrified ? '#a8a49c' : '#5c5148', 0);
  pass(petrified ? '#c2beb6' : '#6e6255', -1.5);
  x.restore();
  // living canopy — a tree must read as a mass, not a stick
  if (!petrified){
    const crowns = [];
    const nC = 4 + (v % 2);
    for (let i = 0; i < nC; i++){
      const px = bx + (rnd() - 0.5) * W * 0.55;
      const py = by - H * (0.52 + rnd() * 0.34);
      const r = W * (0.15 + rnd() * 0.1);
      crowns.push([px, py, r]);
    }
    x.fillStyle = 'rgba(38,40,32,0.9)';               // canopy outline
    for (const [px, py, r] of crowns){
      x.beginPath(); x.ellipse(px, py, r + 2.5, r * 0.86 + 2.5, 0, 0, TAU); x.fill();
    }
    for (const [px, py, r] of crowns){
      const g = x.createRadialGradient(px - r * 0.3, py - r * 0.4, r * 0.15, px, py, r);
      g.addColorStop(0, '#767d68'); g.addColorStop(1, '#575e4e');
      x.fillStyle = g;
      x.beginPath(); x.ellipse(px, py, r, r * 0.86, 0, 0, TAU); x.fill();
      for (let i = 0; i < 10; i++){                    // leaf glints
        const a = rnd() * TAU, rr = rnd() * r * 0.8;
        x.globalAlpha = 0.5;
        x.fillStyle = '#8a9178';
        x.beginPath();
        x.ellipse(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.8, 2.4, 1.6, a, 0, TAU);
        x.fill();
        x.globalAlpha = 1;
      }
    }
  }
  // bark cracks / petrification veins
  x.strokeStyle = petrified ? 'rgba(90,88,84,0.7)' : 'rgba(50,44,36,0.6)';
  x.lineWidth = 1;
  for (let i = 0; i < 5; i++){
    const px = bx + (rnd() - 0.5) * 8;
    x.beginPath(); x.moveTo(px, by - rnd() * 20);
    x.quadraticCurveTo(px + (rnd() - 0.5) * 8, by - 40 - rnd() * 30, px + (rnd() - 0.5) * 12, by - 70 - rnd() * 40);
    x.stroke();
  }
  if (petrified){ // ashen tips
    speckle(x, W, H, 24, '#d8d5cf', 0.5, rnd, 1.1);
  }
  return { c, anchor: [bx, H] };
}
function drawTuft(v){
  const rnd = mulberry32(v * 37 + 5);
  const W = 34, H = 24, c = cv(W, H), x = c.getContext('2d');
  const cx = W / 2, cy = H - 4;
  x.lineCap = 'round';
  for (let i = 0; i < 7; i++){
    const bx = cx + (rnd() - 0.5) * 20;
    x.strokeStyle = i % 2 ? '#8a836a' : '#7e7768';
    x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(bx, cy);
    x.quadraticCurveTo(bx + (rnd() - 0.5) * 6, cy - 8 - rnd() * 4,
                       bx + (rnd() - 0.5) * 10, cy - 12 - rnd() * 6);
    x.stroke();
  }
  if (v){ x.fillStyle = '#b0a99a'; x.beginPath(); x.arc(cx + 4, cy - 14, 1.7, 0, TAU); x.fill(); }
  return { c, anchor: [cx, H] };
}
function drawLog(){
  const W = 64, H = 26, c = cv(W, H), x = c.getContext('2d');
  const cy = H - 7;
  const g = x.createLinearGradient(0, cy - 9, 0, cy + 5);
  g.addColorStop(0, '#7d6a55'); g.addColorStop(1, '#5f5040');
  x.fillStyle = g;
  x.beginPath(); x.ellipse(W / 2, cy, 26, 8, 0, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(40,34,28,0.8)'; x.lineWidth = 1.4; x.stroke();
  x.fillStyle = '#93806a';
  x.beginPath(); x.ellipse(W / 2 - 24, cy, 4.5, 7, 0, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(40,34,28,0.7)'; x.lineWidth = 1; x.stroke();
  x.strokeStyle = '#5f5040'; x.lineWidth = 3; x.lineCap = 'round';
  x.beginPath(); x.moveTo(W / 2 + 14, cy - 4); x.lineTo(W / 2 + 24, cy - 12); x.stroke();
  x.strokeStyle = 'rgba(40,34,28,0.35)'; x.lineWidth = 1;
  for (let i = 0; i < 4; i++){
    const yy = cy - 4 + i * 2.4;
    x.beginPath(); x.moveTo(W / 2 - 16 + i * 3, yy); x.lineTo(W / 2 + 14, yy + 1); x.stroke();
  }
  return { c, anchor: [W / 2, H - 2] };
}
function drawBush(v){
  const rnd = mulberry32(v * 71 + 9);
  const W = 52, H = 40, c = cv(W, H), x = c.getContext('2d');
  const cx = W / 2, cy = H - 8;
  // twig skeleton
  x.strokeStyle = '#4c4a3e'; x.lineWidth = 1.6; x.lineCap = 'round';
  for (let i = 0; i < 6; i++){
    x.beginPath(); x.moveTo(cx, cy);
    x.quadraticCurveTo(cx + (rnd() - 0.5) * 30, cy - 14 - rnd() * 10, cx + (rnd() - 0.5) * 38, cy - 16 - rnd() * 14);
    x.stroke();
  }
  // leaf clusters (grey-green, ash world)
  for (let i = 0; i < 9; i++){
    const px = cx + (rnd() - 0.5) * 40, py = cy - 6 - rnd() * 24, r = 7 + rnd() * 7;
    x.beginPath(); x.ellipse(px, py, r, r * 0.8, 0, 0, TAU);
    x.fillStyle = i % 3 === 0 ? '#6d7460' : '#5c6353'; x.fill();
    x.strokeStyle = 'rgba(38,40,32,0.55)'; x.lineWidth = 1; x.stroke();
    x.beginPath(); x.ellipse(px - r * 0.3, py - r * 0.3, r * 0.5, r * 0.4, 0, 0, TAU);
    x.fillStyle = 'rgba(140,148,124,0.5)'; x.fill();
  }
  return { c, anchor: [cx, H] };
}
function drawRock(v){
  const rnd = mulberry32(v * 53 + 17);
  const W = 56 + rnd() * 20, H = 34 + rnd() * 14;
  const c = cv(W, H), x = c.getContext('2d');
  const cx = W / 2, cy = H - 6;
  const pts = [];
  const n = 7;
  for (let i = 0; i < n; i++){
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    const r = 16 + rnd() * 12;
    pts.push([cx + Math.cos(a) * r * 1.35, cy + Math.sin(a) * r * 0.85]);
  }
  pts.push([cx + 24, cy + 4], [cx - 24, cy + 4]);
  poly(x, pts);
  const g = x.createLinearGradient(0, cy - 26, 0, cy + 6);
  g.addColorStop(0, PAL.stoneLight); g.addColorStop(1, PAL.stoneDark);
  x.fillStyle = g; x.fill();
  x.strokeStyle = 'rgba(48,44,40,0.7)'; x.lineWidth = 1.4; x.stroke();
  // cracks
  x.strokeStyle = 'rgba(60,56,50,0.6)'; x.lineWidth = 1;
  for (let i = 0; i < 3; i++){
    x.beginPath(); x.moveTo(cx + (rnd() - 0.5) * 24, cy - 16 + rnd() * 8);
    x.lineTo(cx + (rnd() - 0.5) * 30, cy - 4 + rnd() * 6); x.stroke();
  }
  return { c, anchor: [cx, H - 2] };
}
function drawFence(alongX){
  const c = cv(alongX ? 70 : 70, 46), x = c.getContext('2d');
  const P = (wx, wy, z = 0) => [ (wx - wy) * 32, (wx + wy) * 16 - z ];
  // posts at both ends of a 1-tile segment
  const a = alongX ? [0, 0.5] : [0.5, 0], b = alongX ? [1, 0.5] : [0.5, 1];
  const ox = 34, oy = 40;
  const post = (p) => {
    const [px, py] = P(p[0], p[1]);
    const sx = px + ox, sy = py + oy;
    strokeSeg(x, sx, sy, sx, sy - 22, 5, PAL.woodDark);
    strokeSeg(x, sx - 1.5, sy - 2, sx - 1.5, sy - 20, 2, PAL.wood);
  };
  const [ax, ay] = P(a[0], a[1]), [bx, by] = P(b[0], b[1]);
  // rails
  strokeSeg(x, ax + ox, ay + oy - 16, bx + ox, by + oy - 16, 3.5, PAL.wood);
  strokeSeg(x, ax + ox, ay + oy - 8, bx + ox, by + oy - 8, 3.5, PAL.wood);
  post(a); post(b);
  return { c, anchor: [ox, oy] };
}
function drawLampPost(lit){
  const c = cv(40, 116), x = c.getContext('2d');
  const cx = 20;
  strokeSeg(x, cx, 112, cx, 26, 5, '#4a4038');
  strokeSeg(x, cx - 1.5, 110, cx - 1.5, 28, 1.6, '#6a5c50');
  strokeSeg(x, cx, 30, cx + 12, 24, 4, '#4a4038');   // arm
  // lantern box
  x.fillStyle = '#3a3630'; x.fillRect(cx + 6, 24, 16, 18);
  x.strokeStyle = '#2c2925'; x.lineWidth = 1.5; x.strokeRect(cx + 6, 24, 16, 18);
  x.fillStyle = lit ? PAL.lamp : '#55524c';
  x.fillRect(cx + 9, 27, 10, 12);
  if (lit){
    x.fillStyle = PAL.lampHot; x.fillRect(cx + 11, 29, 5, 7);
  }
  x.fillStyle = '#3a3630';
  x.beginPath(); x.moveTo(cx + 4, 24); x.lineTo(cx + 24, 24); x.lineTo(cx + 19, 17); x.lineTo(cx + 9, 17); x.closePath(); x.fill();
  return { c, anchor: [cx, 114] };
}
function drawCampfire(){
  const c = cv(64, 44), x = c.getContext('2d'), rnd = mulberry32(42);
  const cx = 32, cy = 34;
  for (let i = 0; i < 8; i++){
    const a = (i / 8) * TAU;
    const px = cx + Math.cos(a) * 18, py = cy + Math.sin(a) * 9;
    x.beginPath(); x.ellipse(px, py, 6, 4, 0, 0, TAU);
    x.fillStyle = PAL.stone; x.fill();
    x.strokeStyle = 'rgba(50,46,42,0.7)'; x.lineWidth = 1; x.stroke();
  }
  strokeSeg(x, cx - 12, cy + 2, cx + 12, cy - 4, 5, '#54463a');
  strokeSeg(x, cx - 10, cy - 4, cx + 13, cy + 3, 5, '#615244');
  return { c, anchor: [cx, 40] };
}
function drawWell(){
  const c = cv(100, 96), x = c.getContext('2d');
  const P = (wx, wy, z = 0) => [ (wx - wy) * 32, (wx + wy) * 16 - z ];
  const ox = 50, oy = 76;
  const ring = (r, z, h) => {
    x.beginPath();
    x.ellipse(ox, oy - z, r, r * 0.5, 0, 0, TAU);
    x.fillStyle = PAL.stone; x.fill();
    x.strokeStyle = 'rgba(50,46,42,0.8)'; x.lineWidth = 1.5; x.stroke();
    if (h){
      x.beginPath(); x.ellipse(ox, oy - z - h, r, r * 0.5, 0, 0, TAU);
      x.fillStyle = PAL.stoneLight; x.fill(); x.stroke();
      x.beginPath(); x.rect(ox - r, oy - z - h, r * 2, h);
      x.fillStyle = PAL.stoneDark; x.fill();
    }
  };
  ring(24, 0, 16);
  x.beginPath(); x.ellipse(ox, oy - 17, 18, 9, 0, 0, TAU);
  x.fillStyle = '#3f4750'; x.fill();                 // water inside
  strokeSeg(x, ox - 26, oy - 18, ox - 26, oy - 54, 4, PAL.woodDark);
  strokeSeg(x, ox + 26, oy - 18, ox + 26, oy - 54, 4, PAL.woodDark);
  // little roof
  x.beginPath(); x.moveTo(ox - 34, oy - 50); x.lineTo(ox, oy - 72); x.lineTo(ox + 34, oy - 50);
  x.lineTo(ox + 26, oy - 44); x.lineTo(ox, oy - 62); x.lineTo(ox - 26, oy - 44); x.closePath();
  x.fillStyle = PAL.thatchDark; x.fill();
  x.strokeStyle = 'rgba(60,52,40,0.7)'; x.stroke();
  strokeSeg(x, ox, oy - 48, ox, oy - 34, 2, '#4a4038');   // rope
  x.fillStyle = PAL.wood; x.fillRect(ox - 7, oy - 34, 14, 10); // bucket
  return { c, anchor: [ox, 92] };
}
function drawCrateStack(){
  const c = cv(56, 50), x = c.getContext('2d');
  const box = (bx, by, w, h) => {
    x.fillStyle = PAL.wood; x.fillRect(bx, by, w, h);
    x.strokeStyle = PAL.woodDark; x.lineWidth = 2; x.strokeRect(bx, by, w, h);
    strokeSeg(x, bx + 2, by + h / 2, bx + w - 2, by + h / 2, 1.5, PAL.woodDark);
    strokeSeg(x, bx + w / 2, by + 2, bx + w / 2, by + h - 2, 1.5, PAL.woodDark);
  };
  box(4, 24, 26, 22); box(30, 28, 22, 18); box(12, 8, 24, 18);
  return { c, anchor: [28, 48] };
}
function drawBarrel(){
  const c = cv(40, 52), x = c.getContext('2d');
  x.beginPath(); x.ellipse(20, 44, 14, 6, 0, 0, TAU);
  x.fillStyle = PAL.woodDark; x.fill();
  x.fillStyle = PAL.wood; x.fillRect(6, 14, 28, 30);
  x.beginPath(); x.ellipse(20, 14, 14, 6, 0, 0, TAU); x.fillStyle = '#8f7c64'; x.fill();
  x.strokeStyle = '#43382c'; x.lineWidth = 2.5;
  x.beginPath(); x.moveTo(6, 22); x.lineTo(34, 22); x.stroke();
  x.beginPath(); x.moveTo(6, 36); x.lineTo(34, 36); x.stroke();
  return { c, anchor: [20, 50] };
}
function drawLaundry(){
  const c = cv(150, 92), x = c.getContext('2d');
  strokeSeg(x, 14, 86, 14, 22, 4, PAL.woodDark);
  strokeSeg(x, 136, 86, 136, 22, 4, PAL.woodDark);
  x.strokeStyle = '#8d8578'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(14, 26); x.quadraticCurveTo(75, 36, 136, 26); x.stroke();
  const cloths = [[30, 30, 26, 34, '#7d8577'], [64, 33, 30, 40, '#9a8d7a'], [104, 31, 24, 30, '#6d7580']];
  for (const [cx, cy, w, h, col] of cloths){
    x.beginPath(); x.moveTo(cx, cy);
    x.quadraticCurveTo(cx + w / 2, cy + 6, cx + w, cy - 1);
    x.lineTo(cx + w, cy + h); x.quadraticCurveTo(cx + w / 2, cy + h + 5, cx, cy + h - 2);
    x.closePath();
    x.fillStyle = col; x.fill();
    x.strokeStyle = 'rgba(40,38,32,0.5)'; x.lineWidth = 1; x.stroke();
    // fold lines
    x.strokeStyle = 'rgba(255,255,255,0.18)';
    x.beginPath(); x.moveTo(cx + w * 0.3, cy + 4); x.lineTo(cx + w * 0.32, cy + h - 4); x.stroke();
    x.beginPath(); x.moveTo(cx + w * 0.65, cy + 4); x.lineTo(cx + w * 0.63, cy + h - 3); x.stroke();
  }
  return { c, anchor: [75, 88] };
}
function drawReeds(){
  const c = cv(44, 46), x = c.getContext('2d'), rnd = mulberry32(9);
  x.lineCap = 'round';
  for (let i = 0; i < 12; i++){
    const px = 8 + rnd() * 28, h = 20 + rnd() * 20;
    x.strokeStyle = i % 3 === 0 ? '#7a8068' : '#68705c';
    x.lineWidth = 2;
    x.beginPath(); x.moveTo(px, 44);
    x.quadraticCurveTo(px + (rnd() - 0.5) * 8, 44 - h * 0.6, px + (rnd() - 0.5) * 12, 44 - h);
    x.stroke();
    if (rnd() > 0.6){ x.fillStyle = '#5a5248'; x.beginPath(); x.ellipse(px + (rnd() - 0.5) * 10, 44 - h, 2.4, 5, 0, 0, TAU); x.fill(); }
  }
  return { c, anchor: [22, 44] };
}
function drawBoat(){
  const c = cv(110, 56), x = c.getContext('2d');
  x.beginPath(); x.moveTo(8, 30); x.quadraticCurveTo(55, 52, 102, 30);
  x.quadraticCurveTo(55, 44, 8, 30); x.closePath();
  x.fillStyle = PAL.woodDark; x.fill();
  x.beginPath(); x.moveTo(8, 30); x.quadraticCurveTo(55, 44, 102, 30);
  x.quadraticCurveTo(55, 38, 8, 30); x.closePath();
  x.fillStyle = '#4e4238'; x.fill();
  x.strokeStyle = 'rgba(30,26,22,0.7)'; x.lineWidth = 1.4; x.stroke();
  strokeSeg(x, 30, 34, 30, 40, 3, PAL.wood);
  strokeSeg(x, 70, 34, 70, 40, 3, PAL.wood);
  return { c, anchor: [55, 48] };
}
function drawStiltHouse(){
  const P = (wx, wy, z = 0) => [ (wx - wy) * 32, (wx + wy) * 16 - z ];
  const fw = 3, fh = 3, wallH = 46, roofH = 40;
  const pts = [P(0, 0, 0), P(fw, 0, 0), P(fw, fh, 0), P(0, fh, 0),
               P(0, 0, wallH + roofH), P(fw, 0, wallH + roofH), P(fw, fh, wallH + roofH), P(0, fh, wallH + roofH)];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minx = Math.min(...xs) - 16, miny = Math.min(...ys) - 16;
  const c = cv(Math.max(...xs) - minx + 16, Math.max(...ys) - miny + 56), x = c.getContext('2d');
  const O = (p) => [p[0] - minx, p[1] - miny];
  const zLift = 34; // stilts
  const B = (wx, wy, z = 0) => O(P(wx, wy, z - zLift));
  // stilts
  for (const [sx, sy] of [[0.4, 0.4], [fw - 0.4, 0.4], [0.4, fh - 0.4], [fw - 0.4, fh - 0.4]]){
    const [px, py] = B(sx, sy, 0);
    strokeSeg(x, px, py + zLift + 18, px, py + 6, 5, '#54463a');
  }
  // deck
  poly(x, [B(0, 0, wallH), B(fw, 0, wallH), B(fw, fh, wallH), B(0, fh, wallH)]);
  x.fillStyle = PAL.wood; x.fill(); x.strokeStyle = PAL.woodDark; x.lineWidth = 2; x.stroke();
  // walls
  const wall = (a, b, col) => {
    const [x1, y1] = B(a[0], a[1], wallH), [x2, y2] = B(b[0], b[1], wallH);
    const [x3, y3] = B(b[0], b[1], 0), [x4, y4] = B(a[0], a[1], 0);
    poly(x, [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]);
    x.fillStyle = col; x.fill(); x.strokeStyle = 'rgba(40,36,30,0.7)'; x.lineWidth = 1.5; x.stroke();
    // planks
    x.strokeStyle = 'rgba(50,44,36,0.4)'; x.lineWidth = 1;
    for (let i = 1; i < 4; i++){
      const t = i / 4;
      x.beginPath();
      x.moveTo(x1 + (x4 - x1) * t, y1 + (y4 - y1) * t);
      x.lineTo(x2 + (x3 - x2) * t, y2 + (y3 - y2) * t);
      x.stroke();
    }
  };
  wall([0, fh], [fw, fh], '#796b58');     // left-front
  wall([fw, 0], [fw, fh], '#6d6050');     // right-front
  // roof
  const R0 = [fw * 0.15, fh / 2, wallH + roofH], R1 = [fw * 0.85, fh / 2, wallH + roofH];
  const roof = (a, b, cc, d, col) => {
    poly(x, [B(a[0], a[1], a[2] ?? wallH), B(b[0], b[1], b[2] ?? wallH), B(cc[0], cc[1], cc[2] ?? wallH), B(d[0], d[1], d[2] ?? wallH)]);
    x.fillStyle = col; x.fill(); x.strokeStyle = 'rgba(50,44,34,0.75)'; x.lineWidth = 1.5; x.stroke();
  };
  roof([0, fh], [fw, fh], R1, R0, PAL.thatch);        // south slope
  roof([fw, 0], [fw, fh], R1, R1, PAL.thatchDark);    // east triangle (degenerate->tri below)
  poly(x, [B(fw, 0, wallH), B(fw, fh, wallH), B(R1[0], R1[1], R1[2])]);
  x.fillStyle = PAL.thatchDark; x.fill(); x.strokeStyle = 'rgba(50,44,34,0.75)'; x.lineWidth = 1.5; x.stroke();
  // window + door on left-front wall
  const [dx, dy] = B(1.5, fh, 0);
  x.fillStyle = '#3c342c'; x.fillRect(dx - 9, dy - 34, 18, 30);
  x.strokeStyle = '#2e2822'; x.lineWidth = 1.5; x.strokeRect(dx - 9, dy - 34, 18, 30);
  const [wx2, wy2] = B(2.4, fh, 0);
  x.fillStyle = '#33302a'; x.fillRect(wx2 - 6, wy2 - 40, 12, 12);
  x.strokeStyle = '#555048'; x.strokeRect(wx2 - 6, wy2 - 40, 12, 12);
  return { c, offset: [-minx, 34 - miny], smoke: null, wins: [], door: null };
}

/* ---------------- buildings ---------------- */
function isoBuilding(opt){
  const { fw, fh, wallH, roofH, wallL = '#9a9080', wallR = '#897f6f', thatch = PAL.thatch,
          doorAt = 'L', winUps = 0, extra, chamfer = 0, annex = null } = opt;
  const P = (wx, wy, z = 0) => [ (wx - wy) * 32, (wx + wy) * 16 - z ];
  const jr = mulberry32(fw * 7 + fh * 13 + wallH);
  const ridgeShift = (jr() - 0.5) * fw * 0.12;      // ridge is never dead-centre
  const R0 = [fw * 0.14 + ridgeShift, fh / 2, wallH + roofH], R1 = [fw * 0.86 + ridgeShift * 0.6, fh / 2, wallH + roofH];
  const corners = [];
  for (const [ax, ay] of [[0,0],[fw,0],[fw,fh],[0,fh]]) for (const z of [0, wallH, wallH + roofH + 6]) corners.push(P(ax, ay, z));
  if (annex) for (const [ax, ay] of [[annex.x, annex.y],[annex.x+annex.w, annex.y],[annex.x+annex.w, annex.y+annex.h],[annex.x, annex.y+annex.h]])
    for (const z of [0, annex.wallH, annex.wallH + annex.roofH + 6]) corners.push(P(ax, ay, z));
  corners.push(P(R0[0], R0[1], R0[2]), P(R1[0], R1[1], R1[2]));
  const xs = corners.map(p => p[0]), ys = corners.map(p => p[1]);
  const minx = Math.min(...xs) - 20, miny = Math.min(...ys) - 20;
  const c = cv(Math.max(...xs) - minx + 20, Math.max(...ys) - miny + 24);
  const x = c.getContext('2d');
  const B = (wx, wy, z = 0) => { const p = P(wx, wy, z); return [p[0] - minx, p[1] - miny]; };
  const wall = (a, b, col, shade, topH = wallH) => {
    const [x1, y1] = B(a[0], a[1], topH), [x2, y2] = B(b[0], b[1], topH);
    const [x3, y3] = B(b[0], b[1], 0), [x4, y4] = B(a[0], a[1], 0);
    poly(x, [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]);
    const g = x.createLinearGradient(0, y1, 0, y3);
    g.addColorStop(0, col); g.addColorStop(1, shade);
    x.fillStyle = g; x.fill();
    x.strokeStyle = 'rgba(38,34,28,0.75)'; x.lineWidth = 1.6; x.stroke();
    // stone courses (soft — must not read as a screen grid)
    x.strokeStyle = 'rgba(56,52,46,0.22)'; x.lineWidth = 1;
    const rows = Math.max(3, Math.floor(wallH / 16));
    for (let i = 1; i < rows; i++){
      const t = i / rows;
      x.beginPath();
      x.moveTo(x1 + (x4 - x1) * t, y1 + (y4 - y1) * t);
      x.lineTo(x2 + (x3 - x2) * t, y2 + (y3 - y2) * t);
      x.stroke();
    }
    for (let i = 1; i < 3; i++){
      const t = i / 3;
      x.beginPath();
      x.moveTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
      x.lineTo(x4 + (x3 - x4) * t, y4 + (y3 - y4) * t);
      x.stroke();
    }
    return { x1, y1, x2, y2, x3, y3, x4, y4 };
  };
  // walls: left-front (y=fh), right-front (x=fw)
  const chm = chamfer;                            // chamfered front corners
  const wL = wall(chm > 0 ? [chm, fh] : [0, fh], [fw, fh], wallL, '#7b7264');
  if (chm > 0) wall([0, fh - chm], [chm, fh], wallL, '#6f6759');
  const wR = wall(chm > 0 ? [fw, chm] : [fw, 0], [fw, fh], wallR, '#6b6357');
  if (chm > 0) wall([fw - chm, 0], [fw, chm], wallR, '#5f584d');
  // door
  const dp = doorAt === 'L'
    ? (() => { const p = B(fw * 0.55, fh, 0); return p; })()
    : (() => { const p = B(fw, fh * 0.45, 0); return p; })();
  x.fillStyle = '#463b30';
  if (doorAt === 'L'){ x.fillRect(dp[0] - 11, dp[1] - 36, 22, 36); }
  else { x.fillRect(dp[0] - 8, dp[1] - 36, 18, 36); }
  x.strokeStyle = '#31291f'; x.lineWidth = 2;
  x.strokeRect(doorAt === 'L' ? dp[0] - 11 : dp[0] - 8, dp[1] - 36, doorAt === 'L' ? 22 : 18, 36);
  x.fillStyle = '#c9a24b';
  x.beginPath(); x.arc(doorAt === 'L' ? dp[0] + 6 : dp[0] + 3, dp[1] - 18, 2, 0, TAU); x.fill();
  // windows (dark glass + warm inner glow added at night by world)
  const wins = [];
  const mkWin = (p, w, h) => {
    x.fillStyle = '#2e2b26'; x.fillRect(p[0] - w / 2, p[1] - h, w, h);
    x.strokeStyle = '#5d5346'; x.lineWidth = 2; x.strokeRect(p[0] - w / 2, p[1] - h, w, h);
    x.strokeStyle = '#5d5346'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(p[0], p[1] - h); x.lineTo(p[0], p[1]); x.stroke();
    x.beginPath(); x.moveTo(p[0] - w / 2, p[1] - h / 2); x.lineTo(p[0] + w / 2, p[1] - h / 2); x.stroke();
    wins.push([p[0], p[1] - h / 2]);
  };
  mkWin(B(Math.max(fw * 0.22, (chm || 0) + 0.45), fh, 0), 15, 15);
  mkWin(B(fw, fh * 0.7, 0), 14, 14);
  if (winUps){
    mkWin(B(fw * 0.3, fh, wallH * 0.55), 13, 13);
    mkWin(B(fw * 0.75, fh, wallH * 0.55), 13, 13);
  }
  // roof (thatch): flared overhang, jagged eave lip, three-tone band
  const OV = 0.26;                               // eave overhang in tiles
  const flare = p => {
    const dx = p[0] - fw / 2, dy = p[1] - fh / 2, l = Math.hypot(dx, dy) || 1;
    return [p[0] + dx / l * OV, p[1] + dy / l * OV];
  };
  const roofFace = (base, apexes, col) => {
    const pts = [...base.map(p => [p[0], p[1], p[2] ?? wallH]), ...apexes];
    const sp = pts.map(p => B(p[0], p[1], p[2]));
    poly(x, sp);
    const ys = sp.map(p => p[1]);
    const g = x.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
    g.addColorStop(0, PAL.thatchLight); g.addColorStop(0.5, col); g.addColorStop(1, PAL.thatchDark);
    x.fillStyle = g; x.fill();
    x.strokeStyle = 'rgba(48,42,32,0.8)'; x.lineWidth = 1.6; x.stroke();
    // straw strokes
    x.save(); x.clip();
    const xs2 = sp.map(p => p[0]);
    const x0 = Math.min(...xs2), x1 = Math.max(...xs2), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let i = 0; i < 70; i++){
      const sx2 = x0 + jr() * (x1 - x0);
      const sy2 = y0 + jr() * (y1 - y0);
      x.strokeStyle = jr() > 0.5 ? 'rgba(200,188,150,0.35)' : 'rgba(90,80,60,0.35)';
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(sx2, sy2); x.lineTo(sx2 + (jr() - 0.5) * 4, sy2 + 6 + jr() * 6); x.stroke();
    }
    x.restore();
    // jagged eave lip along the visible base edge
    const b0 = B(base[0][0], base[0][1], base[0][2] ?? wallH);
    const bN = B(base[base.length - 1][0], base[base.length - 1][1], base[base.length - 1][2] ?? wallH);
    const segs = Math.max(4, Math.round(Math.hypot(bN[0] - b0[0], bN[1] - b0[1]) / 7));
    x.fillStyle = PAL.thatchDark;
    for (let i = 0; i < segs; i++){
      const t0 = i / segs, t1 = (i + 1) / segs, tm = (t0 + t1) / 2;
      const p0 = [b0[0] + (bN[0] - b0[0]) * t0, b0[1] + (bN[1] - b0[1]) * t0];
      const p1 = [b0[0] + (bN[0] - b0[0]) * t1, b0[1] + (bN[1] - b0[1]) * t1];
      const pm = [b0[0] + (bN[0] - b0[0]) * tm, b0[1] + (bN[1] - b0[1]) * tm + 4];
      poly(x, [p0, p1, pm]); x.fill();
    }
  };
  const southBase = (chm > 0 ? [[0, fh - chm], [chm, fh]] : [[0, fh]]).concat([[fw, fh]]).map(flare);
  roofFace(southBase, [R1, R0], thatch);
  const eastBase = (chm > 0 ? [[fw - chm, 0], [fw, chm]] : [[fw, 0]]).concat([[fw, fh]]).map(flare);
  roofFace(eastBase, [R1], PAL.thatchDark);
  // ridge cap
  const [rx1, ry1] = B(R0[0], R0[1], R0[2]), [rx2, ry2] = B(R1[0], R1[1], R1[2]);
  strokeSeg(x, rx1, ry1, rx2, ry2, 5, '#7c7059');
  strokeSeg(x, rx1, ry1 - 2, rx2, ry2 - 2, 2, '#94866c');
  // chimney
  const chP = [fw * 0.16, fh * 0.82];             // chimney hugs the eave, never centred
  const ch = B(chP[0], chP[1], 0);
  const chT = B(chP[0], chP[1], wallH + roofH + 26);
  x.fillStyle = '#6f6a62'; x.fillRect(chT[0] - 8, chT[1] - 4, 16, 34);
  x.strokeStyle = 'rgba(40,36,32,0.8)'; x.lineWidth = 1.5; x.strokeRect(chT[0] - 8, chT[1] - 4, 16, 34);
  x.fillStyle = '#3a3630'; x.fillRect(chT[0] - 8, chT[1] - 4, 16, 5);
  // attached annex — breaks the box silhouette (side fixed per cottage variant)
  if (annex){
    const { x: ax, y: ay, w: aw, h: ah, wallH: aH, roofH: aRH } = annex;
    wall([ax, ay + ah], [ax + aw, ay + ah], wallL, '#7b7264', aH);      // south face
    if (ax + aw > fw) wall([ax + aw, ay], [ax + aw, ay + ah], wallR, '#6b6357', aH); // east face only on east side
    const aR0 = [ax + aw * 0.16, ay + ah / 2, aH + aRH], aR1 = [ax + aw * 0.84, ay + ah / 2, aH + aRH];
    poly(x, [B(ax, ay + ah, aH), B(ax + aw, ay + ah, aH), B(aR1[0], aR1[1], aR1[2]), B(aR0[0], aR0[1], aR0[2])]);
    x.fillStyle = thatch; x.fill();
    x.strokeStyle = 'rgba(48,42,32,0.8)'; x.lineWidth = 1.4; x.stroke();
    poly(x, [B(ax + aw, ay, aH), B(ax + aw, ay + ah, aH), B(aR1[0], aR1[1], aR1[2])]);
    x.fillStyle = PAL.thatchDark; x.fill();
    x.strokeStyle = 'rgba(48,42,32,0.8)'; x.lineWidth = 1.4; x.stroke();
  }
  if (extra) extra(x, B, { wins, chimney: [chT[0], chT[1]] });
  return {
    c,
    offset: [-minx, -miny],
    smoke: [chT[0], chT[1] - 4],
    wins: wins.map(w => [w[0], w[1]]),
    door: dp,
  };
}

function drawInn(){
  return isoBuilding({
    fw: 5, fh: 4, wallH: 66, roofH: 52,
    wallL: '#a39781', wallR: '#918674', thatch: PAL.thatch,
    doorAt: 'L', winUps: 1,
    extra(x, B){
      // hanging sign
      const s = B(4.4, 4, 0);
      strokeSeg(x, s[0], s[1] - 52, s[0] + 2, s[1] - 38, 2, '#4a4038');
      x.fillStyle = '#4e4236'; x.fillRect(s[0] - 9, s[1] - 38, 22, 15);
      x.strokeStyle = '#31291f'; x.lineWidth = 1.4; x.strokeRect(s[0] - 9, s[1] - 38, 22, 15);
      x.fillStyle = PAL.lamp; x.beginPath(); x.arc(s[0] + 2, s[1] - 31, 4, 0, TAU); x.fill();
      // stone steps to door
      const d = B(5 * 0.55, 4, 0);
      x.fillStyle = '#9a958c'; x.fillRect(d[0] - 14, d[1] - 2, 28, 6);
      x.fillStyle = '#8a857c'; x.fillRect(d[0] - 17, d[1] + 4, 34, 6);
    },
  });
}
function drawForge(){
  return isoBuilding({
    fw: 4, fh: 3, wallH: 54, roofH: 34,
    wallL: '#8a7f6e', wallR: '#7a7060', thatch: '#8f8268',
    doorAt: 'L',
    extra(x, B){
      // open furnace mouth (left-front) with ember bed
      const f = B(1.0, 3, 0);
      x.fillStyle = '#2c2620'; x.fillRect(f[0] - 16, f[1] - 30, 32, 26);
      const g = x.createRadialGradient(f[0], f[1] - 12, 2, f[0], f[1] - 12, 18);
      g.addColorStop(0, '#ffd08a'); g.addColorStop(0.5, PAL.forge); g.addColorStop(1, 'rgba(120,40,10,0.2)');
      x.fillStyle = g; x.fillRect(f[0] - 15, f[1] - 28, 30, 23);
      x.strokeStyle = '#241f1a'; x.lineWidth = 2; x.strokeRect(f[0] - 16, f[1] - 30, 32, 26);
      // anvil out front
      const a = B(3.4, 3.4, 0);
      x.fillStyle = '#4a4a4e'; x.fillRect(a[0] - 12, a[1] - 14, 24, 8);
      x.fillStyle = '#3a3a3e'; x.fillRect(a[0] - 5, a[1] - 6, 10, 8);
      x.fillRect(a[0] - 9, a[1] + 2, 18, 4);
      // woodpile
      const w = B(0.4, 2.6, 0);
      for (let i = 0; i < 5; i++){
        x.beginPath(); x.arc(w[0] + (i % 3) * 7, w[1] - Math.floor(i / 3) * 6, 4, 0, TAU);
        x.fillStyle = i % 2 ? '#6a5a48' : '#5a4c3c'; x.fill();
        x.strokeStyle = '#42372a'; x.lineWidth = 1; x.stroke();
      }
    },
  });
}
function drawStall(){
  return isoBuilding({
    fw: 3, fh: 2, wallH: 34, roofH: 22,
    wallL: '#7c6f5d', wallR: '#6e6253', thatch: '#a89a7e',
    doorAt: 'L',
    extra(x, B){
      // striped awning over the counter (left-front)
      const a1 = B(0, 2, 34), a2 = B(3, 2, 34), b1 = B(0, 2.9, 20), b2 = B(3, 2.9, 20);
      poly(x, [a1, a2, b2, b1]);
      x.fillStyle = '#9a6a55'; x.fill();
      x.strokeStyle = 'rgba(48,36,30,0.7)'; x.lineWidth = 1.4; x.stroke();
      x.save(); x.clip();
      x.strokeStyle = '#d8cbb2'; x.lineWidth = 5;
      for (let i = 0; i < 6; i++){
        const t = (i + 0.5) / 6;
        const px = a1[0] + (a2[0] - a1[0]) * t, py = a1[1] + (a2[1] - a1[1]) * t;
        x.beginPath(); x.moveTo(px, py); x.lineTo(b1[0] + (b2[0] - b1[0]) * t, b1[1] + (b2[1] - b1[1]) * t); x.stroke();
      }
      x.restore();
      // goods on counter
      const goods = B(1.4, 2, 0);
      for (let i = 0; i < 6; i++){
        x.beginPath(); x.arc(goods[0] - 14 + i * 6, goods[1] - 26 - (i % 2) * 3, 3.4, 0, TAU);
        x.fillStyle = i < 3 ? '#b04a3a' : '#8a9070'; x.fill();
      }
      const jars = B(2.5, 2, 0);
      for (let i = 0; i < 3; i++){
        x.fillStyle = i % 2 ? '#7d8a94' : '#94866c';
        x.fillRect(jars[0] + i * 7 - 4, jars[1] - 34, 6, 10);
      }
    },
  });
}
function drawCottage(v){
  const rnd = mulberry32(v * 19 + 3);
  const wallH = 48 + Math.floor(rnd() * 10);
  const fw = 3, fh = 3;
  const annex = v % 2 === 0                                              // deterministic side (world solids match)
    ? { x: fw, y: fh - 1, w: 1, h: 1, wallH: Math.round(wallH * 0.55), roofH: 22 }
    : { x: -1, y: fh - 1, w: 1, h: 1, wallH: Math.round(wallH * 0.55), roofH: 22 };
  return isoBuilding({
    fw, fh, wallH, roofH: 40 + Math.floor(rnd() * 8),
    wallL: rnd() > 0.5 ? '#9d9382' : '#a79d8a', wallR: '#877d6d',
    thatch: rnd() > 0.5 ? PAL.thatch : PAL.thatchDark,
    doorAt: rnd() > 0.5 ? 'L' : 'R',
    chamfer: 0.7, annex,
  });
}
function drawHut(){ // hermit turf hut
  return isoBuilding({
    fw: 3, fh: 3, wallH: 42, roofH: 34,
    wallL: '#7a7466', wallR: '#6b665a', thatch: '#6f7460',
    doorAt: 'L',
  });
}
function drawTower(){
  const P = (wx, wy, z = 0) => [ (wx - wy) * 32, (wx + wy) * 16 - z ];
  const bw = 5;
  const H1 = 150, H2 = 130, H3 = 110;
  const pts = [];
  for (const [ax, ay] of [[0,0],[bw,0],[bw,bw],[0,bw]]) for (const z of [0, H1 + H2 + H3 + 60]) pts.push(P(ax, ay, z));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minx = Math.min(...xs) - 30, miny = Math.min(...ys) - 40;
  const c = cv(Math.max(...xs) - minx + 30, Math.max(...ys) - miny + 40);
  const x = c.getContext('2d');
  const B = (wx, wy, z = 0) => { const p = P(wx, wy, z); return [p[0] - minx, p[1] - miny]; };
  const band = (w0, z0, h, colL, colR) => {
    const w1 = w0;
    // left face
    poly(x, [B(0, w1, z0 + h), B(w1, w1, z0 + h), B(w1, w1, z0), B(0, w1, z0)]);
    x.fillStyle = colL; x.fill(); x.strokeStyle = 'rgba(40,36,32,0.8)'; x.lineWidth = 1.6; x.stroke();
    // right face
    poly(x, [B(w1, 0, z0 + h), B(w1, w1, z0 + h), B(w1, w1, z0), B(w1, 0, z0)]);
    x.fillStyle = colR; x.fill(); x.stroke();
    // courses
    x.strokeStyle = 'rgba(58,54,48,0.45)'; x.lineWidth = 1;
    for (let i = 1; i * 18 < h; i++){
      const z = z0 + i * 18;
      const a = B(0, w1, z), b = B(w1, w1, z), cc = B(w1, 0, z);
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(cc[0], cc[1]); x.stroke();
    }
  };
  band(bw, 0, H1, '#8a857c', '#78736a');
  band(bw - 0.7, H1, H2, '#948f86', '#817c74');
  band(bw - 1.4, H1 + H2, H3, '#9a958c', '#88837b');
  const topZ = H1 + H2 + H3;
  // spiral stair hint on left face
  x.strokeStyle = '#6e6960'; x.lineWidth = 5; x.lineCap = 'round';
  x.beginPath();
  for (let i = 0; i <= 24; i++){
    const t = i / 24;
    const z = 14 + t * (topZ - 30);
    const wv = bw - t * 1.2;
    const p = B(t * 2.4 + 0.3, wv, z);
    if (i === 0) x.moveTo(p[0], p[1]); else x.lineTo(p[0], p[1]);
  }
  x.stroke();
  x.strokeStyle = '#57534c'; x.lineWidth = 2;
  x.beginPath();
  for (let i = 0; i <= 24; i++){
    const t = i / 24;
    const z = 14 + t * (topZ - 30);
    const wv = bw - t * 1.2;
    const p = B(t * 2.4 + 0.3, wv, z - 6);
    if (i === 0) x.moveTo(p[0], p[1]); else x.lineTo(p[0], p[1]);
  }
  x.stroke();
  // gallery
  const gw = bw - 1.2;
  poly(x, [B(-0.3, gw + 0.3, topZ), B(gw + 0.3, gw + 0.3, topZ), B(gw + 0.3, -0.3, topZ), B(-0.3, -0.3, topZ)]);
  x.fillStyle = '#8f8a82'; x.fill(); x.strokeStyle = 'rgba(40,36,32,0.8)'; x.lineWidth = 1.6; x.stroke();
  // railing
  x.strokeStyle = '#5a564f'; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++){
    const t = i / 8;
    const p1 = B(t * (gw + 0.6) - 0.3, gw + 0.3, topZ), p2 = B(t * (gw + 0.6) - 0.3, gw + 0.3, topZ + 16);
    x.beginPath(); x.moveTo(p1[0], p1[1]); x.lineTo(p2[0], p2[1]); x.stroke();
    const q1 = B(gw + 0.3, t * (gw + 0.6) - 0.3, topZ), q2 = B(gw + 0.3, t * (gw + 0.6) - 0.3, topZ + 16);
    x.beginPath(); x.moveTo(q1[0], q1[1]); x.lineTo(q2[0], q2[1]); x.stroke();
  }
  const r1 = B(-0.3, gw + 0.3, topZ + 16), r2 = B(gw + 0.3, gw + 0.3, topZ + 16);
  strokeSeg(x, r1[0], r1[1], r2[0], r2[1], 3, '#5a564f');
  const s1 = B(gw + 0.3, -0.3, topZ + 16), s2 = B(gw + 0.3, gw + 0.3, topZ + 16);
  strokeSeg(x, s1[0], s1[1], s2[0], s2[1], 3, '#5a564f');
  // lantern room (dark — dead light)
  const lz = topZ + 16;
  const lw = gw - 1.6;
  const glass = (a, b, col) => {
    poly(x, [B(a[0], a[1], lz + 34), B(b[0], b[1], lz + 34), B(b[0], b[1], lz), B(a[0], a[1], lz)]);
    x.fillStyle = col; x.fill(); x.strokeStyle = '#3c3833'; x.lineWidth = 2; x.stroke();
  };
  glass([0.8, lw], [lw - 0.8, lw], '#42454c');
  glass([lw, 0.8], [lw, lw - 0.8], '#383b42');
  // cage bars + dome
  x.strokeStyle = '#3c3833'; x.lineWidth = 1.5;
  for (let i = 1; i < 4; i++){
    const t = i / 4;
    const a = B(0.8 + t * (lw - 1.6), lw, lz), a2 = B(0.8 + t * (lw - 1.6), lw, lz + 34);
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(a2[0], a2[1]); x.stroke();
  }
  const d1 = B(0.4, lw - 0.4, lz + 34), d2 = B(lw - 0.4, lw - 0.4, lz + 34), d3 = B(lw - 0.4, 0.4, lz + 34);
  x.beginPath(); x.moveTo(d1[0], d1[1]);
  x.quadraticCurveTo(d1[0] + 6, d1[1] - 34, (d1[0] + d3[0]) / 2 + 4, (d1[1] + d3[1]) / 2 - 44);
  x.quadraticCurveTo(d2[0] + 30, d2[1] - 30, d3[0], d3[1]);
  x.fillStyle = '#4a4640'; x.fill(); x.strokeStyle = '#312e2a'; x.lineWidth = 2; x.stroke();
  // perched birds
  for (const t of [0.2, 0.55, 0.8]){
    const p = B(t * gw, gw + 0.3, topZ + 18);
    x.fillStyle = '#2e2b28';
    x.beginPath(); x.ellipse(p[0], p[1] - 4, 4, 3, 0, 0, TAU); x.fill();
    x.beginPath(); x.arc(p[0] + 3, p[1] - 6, 2, 0, TAU); x.fill();
  }
  return { c, offset: [-minx, -miny], smoke: null, wins: [], beacon: B(lw / 2, lw / 2, lz + 16) };
}
function drawWorldroot(){
  const W = 720, H = 840, c = cv(W, H), x = c.getContext('2d');
  const rnd = mulberry32(2026);
  const cx = W / 2, groundY = H - 60;
  // roots — thick tapering strokes spreading wide
  const root = (x0, y0, ang, len, w, depth) => {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    const mx = (x0 + x1) / 2 + (rnd() - 0.5) * 30, my = (y0 + y1) / 2 + (rnd() - 0.5) * 16;
    x.lineCap = 'round';
    x.strokeStyle = 'rgba(52,48,44,0.9)'; x.lineWidth = w + 3;
    x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(mx, my, x1, y1); x.stroke();
    x.strokeStyle = '#8d8981'; x.lineWidth = w;
    x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(mx, my, x1, y1); x.stroke();
    x.strokeStyle = 'rgba(180,176,168,0.5)'; x.lineWidth = Math.max(1, w * 0.35);
    x.beginPath(); x.moveTo(x0 - 2, y0 - 2); x.quadraticCurveTo(mx - 2, my - 2, x1 - 2, y1 - 2); x.stroke();
    if (depth > 0 && w > 6){
      const n = 2 + (rnd() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++){
        root(x1, y1, ang + (i % 2 ? 1 : -1) * (0.35 + rnd() * 0.5), len * (0.6 + rnd() * 0.2), w * 0.6, depth - 1);
      }
    }
  };
  for (let i = 0; i < 7; i++){
    const a = Math.PI + 0.25 + (i / 6) * (Math.PI - 0.5);
    root(cx + Math.cos(a) * 40, groundY - 10, a + (rnd() - 0.5) * 0.2, 130 + rnd() * 90, 34 - i % 3 * 6, 3);
  }
  // trunk
  const trunkW = 150;
  x.beginPath();
  x.moveTo(cx - trunkW / 2 - 30, groundY);
  x.bezierCurveTo(cx - trunkW / 2 - 6, groundY - 140, cx - trunkW / 2 + 14, groundY - 320, cx - trunkW / 2 + 34, groundY - 430);
  x.lineTo(cx + trunkW / 2 - 34, groundY - 430);
  x.bezierCurveTo(cx + trunkW / 2 - 10, groundY - 300, cx + trunkW / 2 + 8, groundY - 130, cx + trunkW / 2 + 36, groundY);
  x.closePath();
  const tg = x.createLinearGradient(cx - trunkW / 2, 0, cx + trunkW / 2, 0);
  tg.addColorStop(0, '#7e7a73'); tg.addColorStop(0.45, '#a5a199'); tg.addColorStop(1, '#6e6a64');
  x.fillStyle = tg; x.fill();
  x.strokeStyle = 'rgba(44,40,36,0.85)'; x.lineWidth = 3; x.stroke();
  // bark grooves
  x.strokeStyle = 'rgba(70,66,60,0.55)'; x.lineWidth = 2;
  for (let i = 0; i < 26; i++){
    const bx0 = cx - trunkW / 2 - 16 + rnd() * (trunkW + 32);
    x.beginPath();
    x.moveTo(bx0, groundY - rnd() * 30);
    x.bezierCurveTo(bx0 + (rnd() - 0.5) * 30, groundY - 140, bx0 + (rnd() - 0.5) * 40, groundY - 300, bx0 + (rnd() - 0.5) * 30, groundY - 420 + rnd() * 60);
    x.stroke();
  }
  // hollow (the planting place)
  const holl = x.createRadialGradient(cx, groundY - 46, 4, cx, groundY - 46, 58);
  holl.addColorStop(0, '#1c1916'); holl.addColorStop(0.7, '#2a2521'); holl.addColorStop(1, 'rgba(42,37,33,0)');
  x.fillStyle = holl;
  x.beginPath(); x.ellipse(cx, groundY - 44, 52, 62, 0, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(40,36,32,0.9)'; x.lineWidth = 4;
  x.beginPath(); x.ellipse(cx, groundY - 44, 52, 62, 0, 0, TAU); x.stroke();
  // inner glow (seed answers)
  const glow = x.createRadialGradient(cx, groundY - 40, 2, cx, groundY - 40, 44);
  glow.addColorStop(0, 'rgba(255,217,138,0.85)'); glow.addColorStop(0.4, 'rgba(255,179,71,0.35)'); glow.addColorStop(1, 'rgba(255,179,71,0)');
  x.fillStyle = glow;
  x.beginPath(); x.ellipse(cx, groundY - 40, 44, 50, 0, 0, TAU); x.fill();
  // canopy — huge bare branches
  const bstart = groundY - 430;
  const limb2 = (x0, y0, ang, len, w, depth) => {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    const mxx = (x0 + x1) / 2 + (rnd() - 0.5) * 20, myy = (y0 + y1) / 2 + (rnd() - 0.5) * 20;
    x.strokeStyle = 'rgba(50,46,42,0.95)'; x.lineWidth = w + 2.5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(mxx, myy, x1, y1); x.stroke();
    x.strokeStyle = '#8d8981'; x.lineWidth = w;
    x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(mxx, myy, x1, y1); x.stroke();
    if (depth > 0 && w > 2){
      const n = 2 + (rnd() < 0.45 ? 1 : 0);
      for (let i = 0; i < n; i++){
        limb2(x1, y1, ang + (i % 2 ? 1 : -1) * (0.4 + rnd() * 0.6), len * (0.62 + rnd() * 0.18), w * 0.58, depth - 1);
      }
    } else if (w <= 2){
      x.fillStyle = 'rgba(216,213,207,0.8)';
      x.beginPath(); x.arc(x1, y1, 2.2, 0, TAU); x.fill();
    }
  };
  for (let i = 0; i < 9; i++){
    const a = -Math.PI / 2 + (i - 4) * 0.33 + (rnd() - 0.5) * 0.12;
    limb2(cx + (i - 4) * 16, bstart, a, 150 + rnd() * 60, 26 - Math.abs(i - 4) * 3, 5);
  }
  limb2(cx - 40, bstart + 40, -Math.PI / 2 - 1.05, 190, 30, 5);
  limb2(cx + 44, bstart + 30, -Math.PI / 2 + 1.1, 185, 28, 5);
  return { c, offset: [W / 2, H - 40], smoke: null, wins: [], hollow: [W / 2, groundY - 40] };
}

/* ---------------- init ---------------- */
export function initTextures(){
  if (TEX.ready) return;
  for (const k of ['ash', 'grass', 'cobble', 'road', 'dirt', 'shore', 'plank', 'water']){
    TEX.tiles[k] = [];
    const n = k === 'water' ? 3 : 6;   // more variants → less visible repetition
    for (let v = 0; v < n; v++) TEX.tiles[k].push(makeTile(k, v));
  }
  const put = (name, fn) => { TEX.props[name] = fn; };
  put('tree0', () => drawTree(0)); put('tree1', () => drawTree(1));
  put('tree2', () => drawTree(2)); put('tree3', () => drawTree(3));
  put('petrified0', () => drawTree(0, true)); put('petrified1', () => drawTree(1, true));
  put('bush0', () => drawBush(0)); put('bush1', () => drawBush(1));
  put('rock0', () => drawRock(0)); put('rock1', () => drawRock(1)); put('rock2', () => drawRock(2));
  put('fenceX', () => drawFence(true)); put('fenceY', () => drawFence(false));
  put('lampOff', () => drawLampPost(false)); put('lampOn', () => drawLampPost(true));
  put('campfire', drawCampfire); put('well', drawWell);
  put('crates', drawCrateStack); put('barrel', drawBarrel);
  put('laundry', drawLaundry); put('reeds', drawReeds); put('boat', drawBoat);
  put('stiltHouse', drawStiltHouse);
  put('tuft0', () => drawTuft(0)); put('tuft1', () => drawTuft(1));
  put('log', drawLog);
  TEX.buildings.cottage0 = drawCottage(0); TEX.buildings.cottage1 = drawCottage(1);
  TEX.buildings.cottage2 = drawCottage(2); TEX.buildings.cottage3 = drawCottage(3);
  TEX.buildings.inn = drawInn();
  TEX.buildings.forge = drawForge();
  TEX.buildings.stall = drawStall();
  TEX.buildings.hut = drawHut();
  TEX.buildings.tower = drawTower();
  TEX.buildings.worldroot = drawWorldroot();
  TEX.buildings.stilt = TEX.props.stiltHouse();
  TEX.ready = true;
}
