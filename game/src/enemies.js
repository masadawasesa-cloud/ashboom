// ASHBOOM — the Blighted: Gloamwolf packs at night (AI, combat, drops) + pack manager.

import { CFG, PAL, TAU, dist, clamp, hash2 } from './config.js';
import { proj, dirProj } from './iso.js';
import { ik2, limb, furBody, eye } from './rig.js';
import { Particles } from './particles.js';
import { World } from './world.js';
import { Time } from './daynight.js';

export const Enemies = {
  wolves: [],
  drops: [],
  nightBudget: 0,
  nightCount: 0,
  wasNight: false,

  reset(){ this.wolves = []; this.drops = []; this.nightCount = 0; this.wasNight = false; },

  onNightStart(){
    const n = Math.min(CFG.SPAWN.wolfCap,
      CFG.SPAWN.wolfBase + (Time.day - 1) * CFG.SPAWN.wolfPerNight);
    let spawned = 0;
    const pts = World.spawns;
    if (!pts.length) return;
    // prefer points away from the player but not absurdly far
    const order = pts.map((p, i) => ({ p, i, r: hash2(i, Time.day) }))
      .sort((a, b) => a.r - b.r);
    for (const { p } of order){
      if (spawned >= n) break;
      this.wolves.push(this._makeWolf(p.x + 0.5, p.y + 0.5));
      spawned++;
    }
    this.nightCount = spawned;
  },
  onDawn(){
    for (const w of this.wolves) if (w.state !== 'dead') w.state = 'flee';
  },

  _makeWolf(x, y){
    return {
      x, y, hp: CFG.SPAWN.wolfHP, heading: Math.random() * TAU,
      state: 'spawn', t: 0, ph: Math.random() * TAU,
      speed: 0, atkCD: 0, flash: 0, walkPh: 0,
      wanderX: x, wanderY: y, group: Math.random(),
    };
  },

  update(dt, player, boma, t){
    const night = Time.isNight();
    if (night && !this.wasNight) this.onNightStart();
    if (!night && this.wasNight) this.onDawn();
    this.wasNight = night;

    const lamp = boma.lampOn && boma.oil > 0
      ? { x: boma.x, y: boma.y, r: CFG.BOMA.lampR, on: true } : null;

    for (let i = this.wolves.length - 1; i >= 0; i--){
      const w = this.wolves[i];
      w.t += dt;
      w.flash = Math.max(0, w.flash - dt);
      w.atkCD = Math.max(0, w.atkCD - dt);

      if (w.state === 'spawn'){
        if (w.t > 0.9){ w.state = 'prowl'; w.t = 0; }
        continue;
      }
      if (w.state === 'flee' || (w.state === 'dead')){
        if (w.state === 'dead'){
          if (w.t > 1.1){ this.wolves.splice(i, 1); }
          continue;
        }
        // dawn dissolve
        w.speed = lerp0(w.speed, 3, dt * 3);
        w.x += Math.cos(w.heading) * w.speed * dt;
        w.y += Math.sin(w.heading) * w.speed * dt;
        if (w.t > 1.4){
          Particles.dissolve(proj(w.x, w.y)[0], proj(w.x, w.y)[1], 10);
          this.wolves.splice(i, 1);
        }
        continue;
      }

      const dp = dist(w.x, w.y, player.x, player.y);
      const inSafe = World.safeAt(player.x, player.y, lamp);
      const wInSafe = World.safeAt(w.x, w.y, lamp);

      if (!night){
        w.state = 'flee'; w.t = 0; w.heading = Math.atan2(w.y - player.y, w.x - player.x);
        continue;
      }

      // decide
      if (dp < 9.5 && !inSafe && w.state !== 'attack'){
        w.state = 'chase';
      } else if (w.state === 'chase' && (dp > 13 || inSafe)){
        w.state = 'prowl';
      }

      if (w.state === 'attack'){
        w.speed = 0;
        if (w.t > 0.42){
          // bite landed check
          if (!w.biteDone && dp < 1.7){
            player.takeDamage(CFG.SPAWN.wolfDmg, w.x, w.y);
            w.biteDone = true;
          }
        }
        if (w.t > 0.75){ w.state = 'chase'; w.t = 0; w.biteDone = false; }
        continue;
      }

      let tx, ty, spd;
      if (w.state === 'chase'){
        tx = player.x; ty = player.y; spd = CFG.SPAWN.wolfSpd;
        if (dp < 1.35 && w.atkCD <= 0){
          w.state = 'attack'; w.t = 0; w.atkCD = 1.25; w.biteDone = false;
          w.heading = Math.atan2(player.y - w.y, player.x - w.x);
          continue;
        }
      } else {
        // prowl: drift, avoid safe circles
        if (dist(w.x, w.y, w.wanderX, w.wanderY) < 1 || Math.random() < dt * 0.15){
          const a = Math.random() * TAU, r = 4 + Math.random() * 8;
          w.wanderX = clamp(w.x + Math.cos(a) * r, 3, World.W - 3);
          w.wanderY = clamp(w.y + Math.sin(a) * r, 3, World.H - 3);
        }
        tx = w.wanderX; ty = w.wanderY; spd = 1.7;
        if (wInSafe){ // slip away from light
          const a = Math.atan2(w.y - (lamp ? lamp.y : World.village.y), w.x - (lamp ? lamp.x : World.village.x));
          tx = w.x + Math.cos(a) * 6; ty = w.y + Math.sin(a) * 6; spd = 2.4;
        }
      }
      const ang = Math.atan2(ty - w.y, tx - w.x);
      let da = ((ang - w.heading + Math.PI * 3) % TAU) - Math.PI;
      w.heading += clamp(da, -4 * dt, 4 * dt);
      w.speed = lerp0(w.speed, spd, dt * 4);
      const nx = w.x + Math.cos(w.heading) * w.speed * dt;
      const ny = w.y + Math.sin(w.heading) * w.speed * dt;
      const ox = w.x, oy = w.y;
      World.move(w, nx, ny);
      if (w.x === ox && w.y === oy){ w.wanderX = w.x + (Math.random() - 0.5) * 4; w.wanderY = w.y + (Math.random() - 0.5) * 4; }
      w.walkPh += dt * (4 + w.speed * 2.2);
    }

    // drops auto-loot
    for (let i = this.drops.length - 1; i >= 0; i--){
      const d = this.drops[i];
      if (dist(d.x, d.y, player.x, player.y) < 0.85){
        this.drops.splice(i, 1);
        return { loot: 'meat' };
      }
    }
    return null;
  },

  /** spear hit; returns true if a wolf was hit */
  tryHitPlayerAttack(player){
    if (!player.atkActive || player.atkApplied) return null;
    const range = CFG.PLAYER.spearRange + 0.5;
    for (const w of this.wolves){
      if (w.state === 'dead' || w.state === 'spawn') continue;
      const d = dist(w.x, w.y, player.x, player.y);
      if (d > range) continue;
      // in facing arc?
      const ang = Math.atan2(w.y - player.y, w.x - player.x);
      let da = Math.abs(((ang - player.facing + Math.PI * 3) % TAU) - Math.PI);
      if (da > 1.1) continue;
      w.hp -= CFG.PLAYER.spearDmg;
      w.flash = 0.14;
      const kb = 0.7;
      w.x += Math.cos(ang) * kb; w.y += Math.sin(ang) * kb;
      player.atkApplied = true;
      const [px, py] = proj(w.x, w.y);
      Particles.hit(px, py - 18, '#ffd9a0');
      if (w.hp <= 0){
        w.state = 'dead'; w.t = 0;
        Particles.dissolve(px, py - 14, 18);
        this.drops.push({ x: w.x, y: w.y, t: 0 });
      }
      return w;
    }
    player.atkApplied = true; // whiff still consumes
    return null;
  },

  collect(out, view){
    for (const w of this.wolves){
      if (w.x < view.x0 - 3 || w.x > view.x1 + 3 || w.y < view.y0 - 3 || w.y > view.y1 + 3) continue;
      out.push({ d: w.x + w.y + 0.15, wolf: w });
    }
    for (const d of this.drops){
      if (d.x < view.x0 - 2 || d.x > view.x1 + 2 || d.y < view.y0 - 2 || d.y > view.y1 + 2) continue;
      out.push({ d: d.x + d.y + 0.1, drop: d });
    }
  },

  drawItem(ctx, item, t){
    if (item.wolf) this._drawWolf(ctx, item.wolf, t);
    else if (item.drop) this._drawDrop(ctx, item.drop, t);
  },

  _drawDrop(ctx, d, t){
    const [px, py] = proj(d.x, d.y);
    d.t += 0.016;
    const bob = Math.sin(t * 3 + d.x) * 1.5;
    ctx.save();
    ctx.translate(px, py - 5 + bob);
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 4.4, 0.3, 0, TAU);
    ctx.fillStyle = '#a05a4a'; ctx.fill();
    ctx.strokeStyle = 'rgba(50,30,26,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-2, -1, 3, 2, 0.3, 0, TAU);
    ctx.fillStyle = 'rgba(230,190,170,0.6)'; ctx.fill();
    // sparkle
    if (Math.sin(t * 5 + d.y) > 0.7){
      ctx.fillStyle = '#ffe9b0';
      ctx.fillRect(5, -8, 2, 6); ctx.fillRect(3, -6, 6, 2);
    }
    ctx.restore();
  },

  _drawWolf(ctx, w, t){
    const [px, py] = proj(w.x, w.y);
    ctx.save();
    ctx.translate(px, py);
    if (w.state === 'spawn'){
      const k = w.t / 0.9;
      ctx.globalAlpha = k;
      ctx.scale(0.6 + k * 0.4, 0.6 + k * 0.4);
    }
    if (w.state === 'dead'){
      const k = clamp(w.t / 1.1, 0, 1);
      ctx.globalAlpha = 1 - k;
      ctx.scale(1 + k * 0.3, 1 - k * 0.5);
      ctx.translate(0, k * 8);
    }
    if (w.flash > 0){ ctx.globalAlpha = 0.75; }

    const [fw, fh] = dirProj(Math.cos(w.heading), Math.sin(w.heading));
    const fm = Math.hypot(fw, fh) || 1;
    const f = [fw / fm, fh / fm];
    const fa = Math.atan2(f[1] * 0.6, f[0]);
    const bodyY = -13;
    const lunge = w.state === 'attack' ? clamp(w.t / 0.4, 0, 1) : 0;

    ctx.save();
    ctx.rotate(fa);
    ctx.translate(lunge * 6, -lunge * 3);

    // far legs
    const ph = w.walkPh;
    for (const side of [-1]){
      for (const front of [1, -1]){
        const off = (front > 0 ? 0 : Math.PI) + Math.PI;
        const sw = Math.sin(ph + off) * 5;
        const hx = front * 9 - 2, hy = bodyY + 2;
        const foot = [hx + sw, 0];
        const knee = ik2(hx, hy, foot[0], foot[1], 8, 7, front);
        limb(ctx, hx, hy, knee[0], knee[1], 3, 2.2, '#2c2d35', '#1e1f25');
        limb(ctx, knee[0], knee[1], foot[0], foot[1], 2.2, 1.8, '#2c2d35', '#1e1f25');
      }
    }

    // body — shaggy wolf
    furBody(ctx, 0, bodyY, 24, 13, PAL.wolfFur, PAL.wolfLight, PAL.wolfDark, w.group * 90 + 3, 26, t * 3 + ph);
    // ember ribs (Blighted mark)
    ctx.strokeStyle = PAL.ember;
    ctx.lineWidth = 2; ctx.globalAlpha = (w.flash > 0 ? 1 : 0.75) + Math.sin(t * 4 + w.x) * 0.15;
    for (let i = 0; i < 3; i++){
      ctx.beginPath();
      ctx.arc(-2 + i * 6, bodyY + 2, 7 - i, 0.5, 2.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // near legs
    for (const side of [1]){
      for (const front of [1, -1]){
        const off = (front > 0 ? 0 : Math.PI);
        const sw = Math.sin(ph + off) * 5;
        const hx = front * 9 + 2, hy = bodyY + 3;
        const foot = [hx + sw, 0];
        const knee = ik2(hx, hy, foot[0], foot[1], 8, 7, front);
        limb(ctx, hx, hy, knee[0], knee[1], 3.4, 2.6, '#2c2d35', '#1e1f25');
        limb(ctx, knee[0], knee[1], foot[0], foot[1], 2.6, 2, '#2c2d35', '#1e1f25');
        ctx.beginPath(); ctx.ellipse(foot[0], foot[1], 3, 2, 0, 0, TAU);
        ctx.fillStyle = '#3a3a42'; ctx.fill();
      }
    }

    // tail
    ctx.strokeStyle = PAL.wolfFur; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, bodyY - 2);
    ctx.quadraticCurveTo(-32, bodyY - 6 + Math.sin(t * 6 + ph) * 3, -36, bodyY + 2);
    ctx.stroke();

    // head — hackles up, pale eyes
    ctx.save();
    ctx.translate(26, bodyY - 4 - lunge * 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 9, 0, 0, TAU);
    ctx.fillStyle = PAL.wolfFur; ctx.fill();
    ctx.strokeStyle = '#2a2a31'; ctx.lineWidth = 1.4; ctx.stroke();
    // snout
    ctx.beginPath();
    ctx.ellipse(9, 3, 7.5, 5.5, 0.2, 0, TAU);
    ctx.fillStyle = PAL.wolfDark; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(15, 4, 2.2, 0, TAU); ctx.fillStyle = '#1c1c22'; ctx.fill();
    // jaws open on lunge
    if (lunge > 0.4){
      ctx.beginPath();
      ctx.moveTo(6, 6); ctx.lineTo(14, 8 + lunge * 3); ctx.lineTo(7, 10);
      ctx.closePath();
      ctx.fillStyle = '#2c1c1e'; ctx.fill();
      ctx.fillStyle = '#e8e4dc';
      for (let i = 0; i < 3; i++){
        ctx.beginPath();
        ctx.moveTo(7 + i * 3, 7); ctx.lineTo(8 + i * 3, 10 + lunge * 2); ctx.lineTo(9.4 + i * 3, 7);
        ctx.closePath(); ctx.fill();
      }
    }
    // ears (flattened when chasing)
    const flat = w.state === 'chase' || w.state === 'attack' ? 0.9 : 0.3;
    for (const sgn of [-1, 1]){
      ctx.save();
      ctx.translate(-3 + sgn * 5, -8);
      ctx.rotate(sgn * 0.5 * (1 - flat) - flat * 0.9);
      ctx.beginPath();
      ctx.moveTo(-4, 3); ctx.lineTo(0, -9); ctx.lineTo(5, 3);
      ctx.closePath();
      ctx.fillStyle = PAL.wolfDark; ctx.fill();
      ctx.strokeStyle = '#232329'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
    // pale glowing eyes
    const eyeGlow = 0.75 + Math.sin(t * 5 + w.x) * 0.2;
    for (const sgn of [-1, 1]){
      const ex = 3 + sgn * 3.4, ey = -2 + sgn * 1.4;
      ctx.beginPath(); ctx.arc(ex, ey, 2.4, 0, TAU);
      ctx.fillStyle = PAL.wolfEye; ctx.globalAlpha = eyeGlow; ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(ex, ey, 4.6, 0, TAU);
      ctx.fillStyle = 'rgba(216,230,255,0.18)'; ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey, 1.1, 0, TAU);
      ctx.fillStyle = '#fff'; ctx.fill();
    }
    // brow ridge
    ctx.strokeStyle = PAL.wolfDark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(8, -4); ctx.stroke();
    ctx.restore(); // head

    ctx.restore(); // rotate
    // health flash overlay
    if (w.flash > 0){
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = w.flash * 4;
      ctx.fillStyle = '#fff';
      ctx.fillRect(-40, -44, 80, 48);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    // spawn/dissolve motes
    if (w.state === 'spawn' && Math.random() < 0.3){
      Particles.dissolve(px + (Math.random() - 0.5) * 40, py - Math.random() * 26, 1);
    }
    ctx.restore();
  },
};

function lerp0(a, b, t){ return a + (b - a) * Math.min(1, Math.max(0, t)); }
