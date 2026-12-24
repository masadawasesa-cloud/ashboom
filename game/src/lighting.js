// ASHBOOM — lighting: night tint with punched light circles + warm additive glow.

import { hash2 } from './config.js';

export const Lighting = {
  cv: null, cx: null, w: 0, h: 0,

  ensure(w, h){
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    this.cv = document.createElement('canvas');
    this.cv.width = w; this.cv.height = h;
    this.cx = this.cv.getContext('2d');
  },

  /**
   * lights: [{ax, ay, r, col:'255,179,71', mode:'always'|'night', flicker, kind}]
   * darkness: 0..1 from Time.darkness()
   */
  draw(ctx, lights, darkness, t, w, h){
    if (darkness < 0.04) { this._warmPass(ctx, lights, darkness, t); return; }
    this.ensure(w, h);
    const c = this.cx;
    c.clearRect(0, 0, w, h);
    // night tint (cool blue-grey)
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = `rgba(18,22,40,${(darkness * 0.82).toFixed(3)})`;
    c.fillRect(0, 0, w, h);
    // punch holes for lights
    c.globalCompositeOperation = 'destination-out';
    let i = 0;
    for (const L of lights){
      i++;
      const mode = L.mode === 'night' ? darkness : Math.max(darkness, L.mode === 'always' ? Math.min(darkness + 0.25, 0.45) : 0);
      const on = L.mode === 'night' ? darkness : (L.kind === 'seed' ? 1 : Math.max(darkness * 1.4, 0.18));
      if (on <= 0.02) continue;
      const fl = 1 - (L.flicker || 0) * hash2(Math.floor(t * 9), i * 7) * 0.9;
      const r = (L.r || 60) * fl * (0.65 + on * 0.55);
      const g = c.createRadialGradient(L.ax, L.ay, r * 0.1, L.ax, L.ay, r);
      g.addColorStop(0, `rgba(0,0,0,${Math.min(1, on * 1.5).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(0,0,0,${(on * 0.8).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(L.ax, L.ay, r, 0, Math.PI * 2); c.fill();
    }
    ctx.drawImage(this.cv, 0, 0);
    this._warmPass(ctx, lights, darkness, t);
  },

  /** additive warm pools so lamps feel warm, not just bright */
  _warmPass(ctx, lights, darkness, t){
    if (darkness < 0.04) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let i = 0;
    for (const L of lights){
      i++;
      const night = L.mode === 'night' ? darkness : Math.max(darkness, 0.22);
      if (night < 0.1) continue;
      const fl = 1 - (L.flicker || 0) * hash2(Math.floor(t * 11), i * 13) * 0.85;
      const r = (L.r || 60) * 0.8 * fl;
      const g = ctx.createRadialGradient(L.ax, L.ay, 0, L.ax, L.ay, r);
      const a = (L.kind === 'seed' ? 0.5 : 0.34) * night;
      g.addColorStop(0, `rgba(${L.col},${a.toFixed(3)})`);
      g.addColorStop(1, `rgba(${L.col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(L.ax, L.ay, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },
};
