// ASHBOOM — camera: follow with look-lead, zoom, shake; begin/end world transform.

import { proj, unproj } from './iso.js';
import { CFG, lerp, clamp } from './config.js';

export const Cam = {
  cx: 24, cy: 70,          // world tile center
  zoom: 1, tzoom: 1,
  leadX: 0, leadY: 0,      // look-lead offset in tiles
  shakeT: 0, shakeAmp: 0,
  w: 0, h: 0,

  follow(tx, ty, dt){
    // Hollowback-style calm framing: deadzone + gentle ease (no jittery swing)
    const gx = tx + this.leadX, gy = ty + this.leadY;
    const dx = gx - this.cx, dy = gy - this.cy;
    const d = Math.hypot(dx, dy);
    const DZ = 1.25;
    if (d > DZ){
      const k = 1 - Math.pow(0.012, dt);
      const step = (d - DZ) * k;
      this.cx += dx / d * step;
      this.cy += dy / d * step;
    }
    this.zoom = lerp(this.zoom, this.tzoom, 1 - Math.pow(0.002, dt));
    if (this.shakeT > 0) this.shakeT -= dt;
  },
  shake(amp, t = 0.18){ this.shakeAmp = amp; this.shakeT = Math.max(this.shakeT, t); },

  begin(ctx){
    const [px, py] = proj(this.cx, this.cy);
    let sx = 0, sy = 0;
    if (this.shakeT > 0){
      sx = (Math.random() * 2 - 1) * this.shakeAmp;
      sy = (Math.random() * 2 - 1) * this.shakeAmp * 0.6;
    }
    ctx.save();
    ctx.translate(this.w / 2 + sx, this.h / 2 + sy);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-px, -py);
  },
  end(ctx){ ctx.restore(); },

  /** screen px (canvas space, dpr-scaled) -> world tile float */
  screenToWorld(mx, my){
    const [px, py] = proj(this.cx, this.cy);
    const wx = (mx - this.w / 2) / this.zoom + px;
    const wy = (my - this.h / 2) / this.zoom + py;
    return unproj(wx, wy);
  },
  /** world tile -> screen px */
  worldToScreen(x, y){
    const [px, py] = proj(this.cx, this.cy);
    const [wx, wy] = proj(x, y);
    return [ (wx - px) * this.zoom + this.w / 2, (wy - py) * this.zoom + this.h / 2 ];
  },
  /** visible tile bounds (xmin..xmax, ymin..ymax) with margin */
  viewBounds(margin = 4){
    const c = [
      this.screenToWorld(0, 0),
      this.screenToWorld(this.w, 0),
      this.screenToWorld(0, this.h),
      this.screenToWorld(this.w, this.h),
    ];
    const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
    return {
      x0: Math.max(0, Math.floor(Math.min(...xs)) - margin),
      x1: Math.min(CFG.WORLD_W - 1, Math.ceil(Math.max(...xs)) + margin),
      y0: Math.max(0, Math.floor(Math.min(...ys)) - margin),
      y1: Math.min(CFG.WORLD_H - 1, Math.ceil(Math.max(...ys)) + margin),
    };
  },
};
export { clamp };
