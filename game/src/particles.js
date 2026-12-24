// ASHBOOM — particles: ash, smoke, embers, fireflies, flames, Zzz, hit sparks, dissolve.

import { hash2, TAU, PAL } from './config.js';

export const Particles = {
  list: [],

  clear(){ this.list = []; },

  /* ---------- ambient: falling ash ---------- */
  ensureAsh(view, dt){
    const area = (view.x1 - view.x0) * (view.y1 - view.y0);
    const target = Math.min(160, Math.floor(area / 55));
    let count = 0;
    for (const p of this.list) if (p.k === 'ash') count++;
    for (let i = count; i < target; i++){
      const ax = (Math.random() * (view.x1 + 8 - view.x0) + view.x0 - 4);
      this.list.push({
        k: 'ash',
        x: ax * 32, y: (Math.random() * (view.y1 + 8 - view.y0) + view.y0 - 4) * 16 - 200,
        vy: 26 + Math.random() * 30, ph: Math.random() * TAU, life: 1e9,
      });
    }
  },

  /* ---------- emitters ---------- */
  smoke(x, y, n = 1){
    for (let i = 0; i < n; i++) this.list.push({
      k: 'smoke', x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 4,
      vx: 6 + Math.random() * 6, vy: -16 - Math.random() * 12,
      r: 4 + Math.random() * 5, life: 3 + Math.random() * 2, age: 0,
    });
  },
  ember(x, y, n = 1){
    for (let i = 0; i < n; i++) this.list.push({
      k: 'ember', x: x + (Math.random() - 0.5) * 14, y,
      vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 36,
      r: 1 + Math.random() * 1.6, life: 0.7 + Math.random() * 0.8, age: 0,
    });
  },
  spark(x, y, col = '255,220,150'){
    for (let i = 0; i < 6; i++) this.list.push({
      k: 'spark', x, y,
      vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 60,
      r: 1.4, life: 0.35 + Math.random() * 0.25, age: 0, col,
    });
  },
  firefly(x, y){
    this.list.push({
      k: 'firefly', x, y, ph: Math.random() * TAU,
      vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 6,
      r: 1.6, life: 4 + Math.random() * 4, age: 0,
    });
  },
  zzz(x, y){
    this.list.push({
      k: 'zzz', x: x + (Math.random() - 0.5) * 10, y,
      vx: 4, vy: -12, r: 5 + Math.random() * 3, life: 2.2, age: 0, ph: Math.random() * TAU,
    });
  },
  dust(x, y, n = 8){
    for (let i = 0; i < n; i++) this.list.push({
      k: 'dust', x, y, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 24,
      r: 2 + Math.random() * 2.5, life: 0.5 + Math.random() * 0.4, age: 0,
    });
  },
  hit(x, y, col = '#ffd9a0'){
    for (let i = 0; i < 7; i++) this.list.push({
      k: 'hit', x, y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 90,
      r: 1.5 + Math.random() * 2, life: 0.3 + Math.random() * 0.2, age: 0, col,
    });
  },
  dissolve(x, y, n = 16){
    for (let i = 0; i < n; i++) this.list.push({
      k: 'dissolve', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 30,
      vx: (Math.random() - 0.5) * 16, vy: -12 - Math.random() * 26,
      r: 1.5 + Math.random() * 2.4, life: 0.9 + Math.random() * 0.7, age: 0,
      col: Math.random() > 0.35 ? '#9a968e' : PAL.ember,
    });
  },
  splash(x, y){
    for (let i = 0; i < 8; i++) this.list.push({
      k: 'hit', x, y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 50,
      r: 1.4, life: 0.5, age: 0, col: '#aebfc8',
    });
    this.list.push({ k: 'ring', x, y, r: 3, life: 0.6, age: 0 });
  },

  /* ---------- update / draw ---------- */
  update(dt, view, t){
    const arr = this.list;
    for (let i = arr.length - 1; i >= 0; i--){
      const p = arr[i];
      p.age += dt;
      if (p.k === 'ash'){
        p.y += p.vy * dt;
        p.x += Math.sin(t * 0.9 + p.ph) * 9 * dt;
        const maxY = (view.y1 + 6) * 16;
        if (p.y > maxY){ p.y = (view.y0 - 4) * 16 - 40; p.x = (Math.random() * (view.x1 + 8 - view.x0) + view.x0 - 4) * 32; }
        continue;
      }
      if (p.k === 'firefly'){
        p.x += p.vx * dt + Math.sin(t * 2 + p.ph) * 6 * dt;
        p.y += p.vy * dt + Math.cos(t * 1.7 + p.ph) * 4 * dt;
        if (Math.random() < 0.4){ p.vx += (Math.random() - 0.5) * 14; p.vy += (Math.random() - 0.5) * 10; }
        p.vx *= 0.98; p.vy *= 0.98;
      } else if (p.vx !== undefined){
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.k === 'smoke'){ p.vy *= 0.99; p.vx += 4 * dt; p.r += 5 * dt; }
        if (p.k === 'ember' || p.k === 'spark') p.vy += 55 * dt;
        if (p.k === 'dissolve' || p.k === 'dust') p.vy += 18 * dt;
      }
      if (p.age >= p.life) arr.splice(i, 1);
    }
    this.ensureAsh(view, dt);
  },

  draw(ctx, t){
    for (const p of this.list){
      const k = p.age / p.life;
      if (p.k === 'ash'){
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = '#c9c6bf';
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.3, 0, TAU); ctx.fill();
      } else if (p.k === 'smoke'){
        ctx.globalAlpha = 0.24 * (1 - k);
        ctx.fillStyle = '#8f8b84';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      } else if (p.k === 'ember'){
        ctx.globalAlpha = (1 - k);
        ctx.fillStyle = '#ff9a4a';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      } else if (p.k === 'spark' || p.k === 'hit'){
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = p.col || '#ffd9a0';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, TAU); ctx.fill();
      } else if (p.k === 'dissolve'){
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * 0.6), 0, TAU); ctx.fill();
      } else if (p.k === 'dust'){
        ctx.globalAlpha = 0.4 * (1 - k);
        ctx.fillStyle = '#b0a99a';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      } else if (p.k === 'firefly'){
        const a = (0.35 + 0.65 * Math.abs(Math.sin(t * 3 + p.ph))) * (1 - k * 0.4);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffe9a0';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        ctx.globalAlpha = a * 0.3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, TAU); ctx.fill();
      } else if (p.k === 'zzz'){
        ctx.globalAlpha = 0.7 * (1 - k);
        ctx.fillStyle = '#dfe6ee';
        ctx.font = `${Math.round(p.r * 2)}px serif`;
        ctx.fillText('z', p.x + Math.sin(p.age * 3 + p.ph) * 4, p.y - p.age * 8);
      } else if (p.k === 'ring'){
        ctx.globalAlpha = 0.5 * (1 - k);
        ctx.strokeStyle = '#cfdbe2'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 6 + k * 26, 3 + k * 13, 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  },

  /** animated flames at fire lights (drawn in world space) */
  drawFlames(ctx, lights, t){
    for (const L of lights){
      if (L.kind !== 'fire' && L.kind !== 'forge' && L.kind !== 'seed') continue;
      const s = 1 + Math.sin(t * 9 + L.ax) * 0.14 + Math.sin(t * 15.7 + L.ay) * 0.1;
      ctx.save();
      ctx.translate(L.ax, L.ay + (L.kind === 'seed' ? 0 : 4));
      if (L.kind === 'seed'){
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
        g.addColorStop(0, 'rgba(255,217,138,0.9)'); g.addColorStop(1, 'rgba(255,217,138,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
        ctx.restore(); continue;
      }
      const h = (L.kind === 'forge' ? 26 : 20) * s;
      const w = (L.kind === 'forge' ? 15 : 11) * s;
      const g = ctx.createRadialGradient(0, -h * 0.3, 2, 0, -h * 0.4, h);
      g.addColorStop(0, 'rgba(255,236,180,0.95)');
      g.addColorStop(0.45, 'rgba(255,150,60,0.8)');
      g.addColorStop(1, 'rgba(220,80,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-w, 2);
      ctx.quadraticCurveTo(-w * 0.7, -h * 0.55, Math.sin(t * 11 + L.ax) * 3, -h);
      ctx.quadraticCurveTo(w * 0.7, -h * 0.55, w, 2);
      ctx.quadraticCurveTo(0, 8, -w, 2);
      ctx.fill();
      ctx.restore();
    }
  },
};
