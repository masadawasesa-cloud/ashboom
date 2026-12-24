// ASHBOOM — isometric projection (2:1 dimetric) and screen<->world math.

import { CFG } from './config.js';

export const TW = CFG.TILE_W, TH = CFG.TILE_H;
export const HW = TW / 2, HH = TH / 2;

/** world tile (x,y,z-height px) -> projected world px */
export function proj(x, y, z = 0){
  return [ (x - y) * HW, (x + y) * HH - z ];
}
/** projected world px -> world tile */
export function unproj(sx, sy){
  const a = sx / HW, b = sy / HH;
  return [ (a + b) / 2, (b - a) / 2 ];
}
/** unit world direction -> projected direction (for drawing limbs in screen-ish space) */
export function dirProj(dx, dy){
  return [ (dx - dy) * HW, (dx + dy) * HH ];
}
