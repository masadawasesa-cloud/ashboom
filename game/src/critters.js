// ASHBOOM — ambient life: songbirds, crows at ruins, fish jumps, high fliers.

import { TAU, dist, hash2, lerp } from './config.js';
import { proj } from './iso.js';
import { Particles } from './particles.js';
import { World } from './world.js';

export const Critters = {
  flocks: [],   // ground birds near village/fields
  crows: [],    // per ruin
  fliers: [],   // high silhouettes
  fish: [],     // jump events
  fishT: 0,

  init(){
    this.flocks = [];
    for (const [cx, cy] of [[26, 76], [17, 83], [44, 60], [66, 52]]){
      const birds = [];
      for (let i = 0; i < 4; i++){
        birds.push({ x: cx + (Math.random() - 0.5) * 5, y: cy + (Math.random() - 0.5) * 4,
                     ph: Math.random() * TAU, flying: 0, tx: cx, ty: cy, home: [cx, cy] });
      }
      this.flocks.push({ cx, cy, birds, scatterT: 0 });
    }
    this.crows = World.crows.map(r => ({
      rx: r.x, ry: r.y,
      birds: Array.from({ length: 3 }, () => ({
        x: r.x + (Math.random() - 0.5) * 4, y: r.y + (Math.random() - 0.5) * 4,
        state: 'perch', t: Math.random() * 4, ang: Math.random() * TAU,
      })),
    }));
    this.fliers = Array.from({ length: 4 }, (_, i) => ({
      x: 30 + i * 40, y: 30 + (i % 2) * 60, z: 420 + i * 60,
      vx: 6 + i * 1.5, ph: i * 1.7,
    }));
    this.fish = [];
    this.fishT = 0;
  },

  update(dt, player, t){
    // ground flocks: peck, hop; scatter when player close
    for (const F of this.flocks){
      const pd = dist(player.x, player.y, F.cx, F.cy);
      if (pd < 3.2) F.scatterT = 2.4;
      F.scatterT = Math.max(0, F.scatterT - dt);
      for (const b of F.birds){
        if (F.scatterT > 0){
          b.flying = Math.min(1, b.flying + dt * 3);
          b.x += Math.cos(b.ph + t * 2) * 6 * dt;
          b.y += Math.sin(b.ph + t * 2) * 6 * dt;
        } else {
          b.flying = Math.max(0, b.flying - dt * 1.6);
          // hop back home
          if (dist(b.x, b.y, F.cx, F.cy) > 3.5){
            const a = Math.atan2(F.cy - b.y, F.cx - b.x);
            b.x += Math.cos(a) * 1.4 * dt; b.y += Math.sin(a) * 1.4 * dt;
          } else if (Math.random() < dt * 0.5){
            b.x += (Math.random() - 0.5) * 0.8; b.y += (Math.random() - 0.5) * 0.8;
          }
        }
        b.ph += dt * 9;
      }
    }
    // crows: fly off when player nears the ruin
    for (const R of this.crows){
      const pd = dist(player.x, player.y, R.rx, R.ry);
      for (const c of R.birds){
        if (pd < 3.6 && c.state === 'perch'){ c.state = 'fly'; c.t = 0; }
        if (c.state === 'fly'){
          c.t += dt;
          c.ang += dt * 2.2;
          const rr = 3 + c.t * 1.6;
          c.x = R.rx + Math.cos(c.ang) * rr;
          c.y = R.ry + Math.sin(c.ang) * rr * 0.6;
          if (c.t > 5 && pd > 5){ c.state = 'land'; }
        } else if (c.state === 'land'){
          const tx = R.rx + (hash2(c.ang * 10, 3) - 0.5) * 5;
          const ty = R.ry + (hash2(c.ang * 7, 9) - 0.5) * 5;
          const a = Math.atan2(ty - c.y, tx - c.x);
          const d = dist(c.x, c.y, tx, ty);
          if (d < 0.3){ c.state = 'perch'; }
          else { c.x += Math.cos(a) * 4 * dt; c.y += Math.sin(a) * 4 * dt; }
        }
      }
    }
    // high fliers
    for (const f of this.fliers){
      f.x += f.vx * dt;
      if (f.x > World.W + 10) f.x = -10;
    }
    // fish jumps near the player when by the lake
    const dLake = dist(player.x, player.y, World.lake.x, World.lake.y);
    if (dLake < 26){
      this.fishT -= dt;
      if (this.fishT <= 0){
        this.fishT = 3 + Math.random() * 5;
        // random point in lake
        const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * 0.7;
        const fx = World.lake.x + Math.cos(a) * World.lake.rx * rr;
        const fy = World.lake.y + Math.sin(a) * World.lake.ry * rr;
        this.fish.push({ x: fx, y: fy, t: 0, dir: Math.random() > 0.5 ? 1 : -1,
                         col: Math.random() > 0.7 ? '#c9a24b' : '#8fa0aa' });
      }
    }
    for (let i = this.fish.length - 1; i >= 0; i--){
      const f = this.fish[i];
      f.t += dt;
      if (f.t > 1.1){ Particles.splash(proj(f.x, f.y)[0], proj(f.x, f.y)[1]); this.fish.splice(i, 1); }
    }
  },

  collect(out, view){
    for (const F of this.flocks){
      if (F.cx < view.x0 - 6 || F.cx > view.x1 + 6 || F.cy < view.y0 - 6 || F.cy > view.y1 + 6) continue;
      for (const b of F.birds) out.push({ d: b.x + b.y + 0.05, bird: b });
    }
    for (const R of this.crows){
      if (R.rx < view.x0 - 6 || R.rx > view.x1 + 6 || R.ry < view.y0 - 6 || R.ry > view.y1 + 6) continue;
      for (const c of R.birds) out.push({ d: c.x + c.y + 0.05, crow: c });
    }
    for (const f of this.fish) out.push({ d: f.x + f.y + 0.05, fish: f });
  },

  drawItem(ctx, item, t){
    if (item.bird) this._bird(ctx, item.bird, t, false);
    else if (item.crow) this._bird(ctx, item.crow, t, true);
    else if (item.fish) this._fish(ctx, item.fish, t);
  },

  drawSky(ctx){
    for (const f of this.fliers){
      const [ax, ay] = proj(f.x, f.y);
      const flap = Math.sin(t_global * 6 + f.ph) * 6;
      ctx.save();
      ctx.translate(ax, ay - f.z);
      ctx.strokeStyle = 'rgba(40,38,36,0.5)';
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, -flap); ctx.lineTo(0, 0); ctx.lineTo(10, -flap);
      ctx.stroke();
      ctx.restore();
    }
  },

  _bird(ctx, b, t, crow){
    const [px, py] = proj(b.x, b.y);
    const flying = crow ? (b.state === 'fly') : b.flying > 0.3;
    const z = crow ? (b.state === 'fly' ? 60 + Math.sin(b.t * 3) * 14 : 0)
                   : (b.flying > 0 ? b.flying * 46 : 0);
    ctx.save();
    ctx.translate(px, py - z - 4);
    const flap = Math.sin(t * (flying ? 14 : 6) + b.ph) * (flying ? 6 : 1);
    const body = crow ? '#2e2b28' : '#7a746a';
    const belly = crow ? '#3a3733' : '#a09a90';
    // body
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 3.4, 0, 0, TAU);
    ctx.fillStyle = body; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.6, 1, 3.4, 2.2, 0, 0, TAU);
    ctx.fillStyle = belly; ctx.fill();
    // head + beak
    ctx.beginPath(); ctx.arc(4.4, -1.6, 2.4, 0, TAU); ctx.fillStyle = body; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6.4, -1.8); ctx.lineTo(8.6, -1.2); ctx.lineTo(6.4, -0.6);
    ctx.closePath(); ctx.fillStyle = '#c9a24b'; ctx.fill();
    // eye
    ctx.beginPath(); ctx.arc(4.8, -2, 0.7, 0, TAU); ctx.fillStyle = '#111'; ctx.fill();
    // wings
    ctx.beginPath();
    ctx.moveTo(-1, -1); ctx.quadraticCurveTo(-4, -4 - flap, -8, -1 - flap * 1.4);
    ctx.quadraticCurveTo(-4, 0, -1, 1);
    ctx.fillStyle = body; ctx.fill();
    if (!flying){
      // legs
      ctx.strokeStyle = '#5a5148'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-1, 3); ctx.lineTo(-1, 5.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1.5, 3); ctx.lineTo(1.5, 5.5); ctx.stroke();
      // peck bob
      if (Math.sin(t * 3 + b.ph) > 0.9){
        ctx.beginPath(); ctx.arc(4.4, -1.6, 2.4, 0, TAU); ctx.fillStyle = body; ctx.fill();
        ctx.beginPath(); ctx.moveTo(6.2, -0.4); ctx.lineTo(8.4, 0.6); ctx.lineTo(6, 1);
        ctx.closePath(); ctx.fillStyle = '#c9a24b'; ctx.fill();
      }
    }
    // tail
    ctx.beginPath();
    ctx.moveTo(-4.4, 0); ctx.lineTo(-8, crow ? -2 : -1); ctx.lineTo(-7.6, 1.6);
    ctx.closePath(); ctx.fillStyle = body; ctx.fill();
    ctx.restore();
  },

  _fish(ctx, f, t){
    const [px, py] = proj(f.x, f.y);
    const p = f.t / 1.1;
    const h = Math.sin(p * Math.PI) * 46;
    const dx = f.dir * (p - 0.5) * 40;
    ctx.save();
    ctx.translate(px + dx, py - h - 4);
    ctx.rotate(f.dir * (0.6 - p * 1.2));
    const w = 11, hh = 4.6;
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(-2, -hh, w * 0.7, -hh * 0.4);
    ctx.quadraticCurveTo(w + 4, 0, w * 0.7, hh * 0.4);
    ctx.quadraticCurveTo(-2, hh, -w, 0);
    ctx.closePath();
    ctx.fillStyle = f.col; ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,56,0.7)'; ctx.lineWidth = 1; ctx.stroke();
    // tail fin
    ctx.beginPath();
    ctx.moveTo(-w, 0); ctx.lineTo(-w - 5, -3.6); ctx.lineTo(-w - 5, 3.6);
    ctx.closePath();
    ctx.fillStyle = f.col; ctx.fill();
    // eye
    ctx.beginPath(); ctx.arc(w * 0.45, -1, 1, 0, TAU); ctx.fillStyle = '#1c2226'; ctx.fill();
    ctx.restore();
  },
};

let t_global = 0;
export function tickSky(t){ t_global = t; }
