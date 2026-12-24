// ASHBOOM — Boma the Hearthback: six-legged IK gait, posture cycle (stand/sit/lie),
// living platform (ladder, bed, stove, canopy, lantern), lamp oil, mount & follow.

import { CFG, PAL, TAU, lerp, clamp, dist } from './config.js';
import { proj, dirProj } from './iso.js';
import { ik2, limb, furBody, eye } from './rig.js';
import { Input } from './input.js';
import { Time } from './daynight.js';
import { Player } from './player.js';

const FUR = { base: '#8b8882', light: '#a9a6a0', dark: '#66635f' };
const LOCAL = {
  hips: [[ 0.85, 0.55], [ 0.85,-0.55], [ 0.0, 0.62], [ 0.0,-0.62], [-0.85, 0.55], [-0.85,-0.55]],
  bed:  [-0.5, -0.2],
  stove:[ 0.72,-0.5],
  ladder:[0.15, 1.2],
  lantern:[-0.95, 0.75],
  neck: [ 1.35, 0.0],
};

export const Boma = {
  x: 21, y: 76, heading: -Math.PI / 4, radius: CFG.BOMA.radius,
  speed: 0, gait: 0,
  posture: 0,            // 0 stand, 1 sit, 2 lie (animated)
  postureTarget: 0,
  restT: 0, moving: false,
  oil: 14, lampOn: true,
  mounted: false,
  feet: [],              // {x,y,from,to,swingT,group}
  fx: [],                // one-shot fx events for main
  forceSleep: false,
  earFlick: 0, tailPh: 0, breath: 0,
  lastPosture: 0,

  init(x, y){
    this.x = x; this.y = y; this.speed = 0; this.posture = 0; this.postureTarget = 0;
    this.oil = 14; this.lampOn = true; this.mounted = false; this.restT = 0;
    this.forceSleep = false;
    this.feet = LOCAL.hips.map(([hx, hy], i) => {
      const c = Math.cos(this.heading), s = Math.sin(this.heading);
      return {
        x: this.x + hx * c - hy * s, y: this.y + hx * s + hy * c,
        to: null, swingT: 1, group: i % 2,
      };
    });
  },

  _rot(lx, ly){
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    return [lx * c - ly * s, lx * s + ly * c];
  },
  worldOf(lx, ly, lift = 0){
    const [dx, dy] = this._rot(lx, ly);
    return [this.x + dx, this.y + dy, lift];
  },
  ladderPos(){ const [x, y] = this.worldOf(LOCAL.ladder[0], LOCAL.ladder[1]); return [x, y]; },
  bedPos(){ const [x, y] = this.worldOf(LOCAL.bed[0], LOCAL.bed[1]); return [x, y]; },
  stovePos(){ const [x, y] = this.worldOf(LOCAL.stove[0], LOCAL.stove[1]); return [x, y]; },
  deckZ(){ return lerp(48, 20, clamp(this.posture - 1, 0, 1)) - (this.posture > 0 && this.posture < 1 ? this.posture * 8 : 0) + (this.posture >= 1 ? 0 : 0); },

  /** camera-facing flank for the ladder */
  _flankSign(){
    const [nx, ny] = this._rot(0, 1);
    const [, sy] = dirProj(nx, ny);
    return sy >= 0 ? 1 : -1;
  },

  setPosture(p, reason){
    if (this.postureTarget !== p){
      if (this.postureTarget === 0 && p > 0) this.fx.push({ k: 'dust' });
      this.postureTarget = p;
      this.restT = p > 0 ? CFG.BOMA.sitAfter : 0;
    }
  },
  restToggle(){
    if (this.postureTarget > 0) this.setPosture(0);
    else this.setPosture(1);
  },

  update(dt, world, player, night){
    this.breath += dt;
    this.tailPh += dt * (this.speed > 0.3 ? 6 : 1.4);
    this.earFlick = Math.max(0, this.earFlick - dt);
    if (Math.random() < dt * 0.12) this.earFlick = 0.3;

    // lamp oil
    if (this.lampOn && this.oil > 0){
      this.oil = Math.max(0, this.oil - (night ? CFG.BOMA.oilNight : CFG.BOMA.oilDay) * dt * 60 / 60);
      if (this.oil <= 0){ this.lampOn = false; this.fx.push({ k: 'lampOut' }); }
    }

    const attached = Player.attach === 'ride' || Player.attach === 'platform' || Player.attach === 'climb';

    // posture logic
    if (this.forceSleep) this.postureTarget = 2;
    else if (attached) this.postureTarget = 0;
    else if (this.moving) this.postureTarget = 0;
    else if (!night && dist(this.x, this.y, player.x, player.y) < 3.4){
      this.restT += dt;
      if (this.restT > CFG.BOMA.lieAfter) this.postureTarget = 2;
      else if (this.restT > CFG.BOMA.sitAfter) this.postureTarget = 1;
    } else if (night) this.postureTarget = 0;
    const before = this.posture;
    this.posture = lerp(this.posture, this.postureTarget, 1 - Math.pow(0.02, dt));
    if (Math.abs(this.posture - this.postureTarget) < 0.01) this.posture = this.postureTarget;
    if (before < 0.5 && this.posture >= 0.5 && this.postureTarget > before) this.fx.push({ k: 'dust' });

    // movement
    let targetSpeed = 0;
    if (Player.attach === 'ride'){
      // tank controls: W/S forward-back, A/D turn
      const turn = (Input.down('KeyA') ? -1 : 0) + (Input.down('KeyD') ? 1 : 0);
      this.heading += turn * 2.4 * dt;
      const fwd = (Input.down('KeyW') ? 1 : 0) + (Input.down('KeyS') ? -0.55 : 0);
      targetSpeed = fwd * CFG.BOMA.ride;
      if (turn !== 0 && fwd === 0 && Math.abs(this.speed) > 0.4) targetSpeed = this.speed * 0.92;
    } else if (!attached && !this.forceSleep){
      const d = dist(this.x, this.y, player.x, player.y);
      if (d > CFG.BOMA.followAt && this.posture < 0.3){
        const ang = Math.atan2(player.y - this.y, player.x - this.x);
        let da = ((ang - this.heading + Math.PI * 3) % TAU) - Math.PI;
        this.heading += clamp(da, -1.8 * dt, 1.8 * dt);
        targetSpeed = CFG.BOMA.followSpd * clamp(d - CFG.BOMA.followAt * 0.6, 0, 6) / 6;
        if (Math.abs(da) > 1.2) targetSpeed *= 0.35;
      }
    }
    this.moving = Math.abs(targetSpeed) > 0.2 || Math.abs(this.speed) > 0.25;
    this.speed = lerp(this.speed, targetSpeed, 1 - Math.pow(this.moving ? 0.01 : 0.0005, dt));
    if (Math.abs(this.speed) < 0.05) this.speed = 0;

    if (this.speed !== 0){
      const nx = this.x + Math.cos(this.heading) * this.speed * dt;
      const ny = this.y + Math.sin(this.heading) * this.speed * dt;
      const ox = this.x, oy = this.y;
      world.move(this, nx, ny);
      if (this.x === ox && this.y === oy) this.speed = 0; // bumped
      this.gait = (this.gait + dt * Math.abs(this.speed) / 1.55) % 1;
    }

    // feet IK targets
    const lying = this.posture > 1.4;
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    for (let i = 0; i < 6; i++){
      const [hx, hy] = LOCAL.hips[i];
      const f = this.feet[i];
      const hipX = this.x + hx * c - hy * s, hipY = this.y + hx * s + hy * c;
      if (lying){
        f.x = lerp(f.x, hipX - c * 0.2, 1 - Math.pow(0.01, dt));
        f.y = lerp(f.y, hipY - s * 0.2, 1 - Math.pow(0.01, dt));
        continue;
      }
      if (this.moving && this.posture < 0.3){
        const off = i % 2 === 0 ? 0 : 0.5;
        const ph = (this.gait + off) % 1;
        const swinging = ph < 0.44;
        if (swinging && f.swingT >= 1){
          f.swingT = 0;
          f.from = [f.x, f.y];
          const lead = clamp(this.speed, 0, 6) * 0.28;
          f.to = [hipX + c * lead, hipY + s * lead];
        }
        if (swinging){
          f.swingT = Math.min(1, f.swingT + dt / 0.28);
          const t = f.swingT;
          const e = t * t * (3 - 2 * t);
          f.x = lerp(f.from[0], f.to[0], e);
          f.y = lerp(f.from[1], f.to[1], e);
          f.lift = Math.sin(t * Math.PI) * 7;
        } else {
          f.swingT = 1; f.lift = 0;
        }
      } else {
        // rest stance
        const restX = hipX - c * 0.15, restY = hipY - s * 0.15;
        f.x = lerp(f.x, restX, 1 - Math.pow(0.01, dt));
        f.y = lerp(f.y, restY, 1 - Math.pow(0.01, dt));
        f.lift = 0; f.swingT = 1;
      }
    }
  },

  /** absolute projected light for the lantern (or null) */
  lanternLight(){
    if (!this.lampOn || this.oil <= 0) return null;
    const [lx, ly] = this.worldOf(LOCAL.lantern[0], LOCAL.lantern[1]);
    const [ax, ay] = proj(lx, ly);
    const hang = this.deckZ() + 34 + Math.sin(this.breath * 1.4) * 1.5;
    return { ax, ay: ay - hang, r: CFG.BOMA.lampR * 32, col: '255,179,71',
             mode: 'always', flicker: 0.16, kind: 'bomalamp' };
  },

  /** draw under-body: far legs */
  drawBack(ctx, t){
    const pose = this.posture;
    const bodyZ = this._bodyZ();
    const ordered = this.feet.map((f, i) => ({ f, i, d: proj(f.x, f.y)[1] }))
      .sort((a, b) => a.d - b.d);
    const far = ordered.slice(0, 3), near = ordered.slice(3);
    this._legs(ctx, far, bodyZ, pose, true);
    this._farCache = near;
    this._bodyZc = bodyZ;
  },
  drawFront(ctx, t){
    const pose = this.posture;
    const bodyZ = this._bodyZc ?? this._bodyZ();
    const [bx, by] = proj(this.x, this.y);
    const [fxw, fyw] = dirProj(Math.cos(this.heading), Math.sin(this.heading));
    const fa = Math.atan2(fyw, fxw);

    // body (behind head/platform base)
    ctx.save();
    ctx.translate(bx, by - bodyZ);
    const tilt = pose < 1 ? -0.10 * pose : lerp(-0.10, 0, pose - 1);
    ctx.rotate(tilt + fa * 0);
    const rx = 52, ry = pose > 1.4 ? 26 : 30;
    furBody(ctx, 0, 0, rx, ry, FUR.base, FUR.light, FUR.dark, 7, 30, this.breath * 1.4 + this.tailPh * 0.2);
    // harness straps
    ctx.strokeStyle = '#6b5a44'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(-8, 2, 17, ry - 4, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(16, 1, 13, ry - 6, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(-8, 0, 17, ry - 4, 0, 0, TAU); ctx.stroke();
    ctx.restore();

    // tail
    this._tail(ctx, bx, by, bodyZ, fa, pose);

    // near legs
    if (this._farCache) this._legs(ctx, this._farCache, bodyZ, pose, false);

    // neck + head
    this._head(ctx, bx, by, bodyZ, fa, pose, t);

    // platform
    this._platform(ctx, bx, by, bodyZ, fa, t);
  },

  _bodyZ(){
    const p = this.posture;
    if (p <= 1) return lerp(34, 24, p);
    return lerp(24, 13, clamp(p - 1, 0, 1));
  },

  _legs(ctx, list, bodyZ, pose, far){
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    for (const { f } of list){
      const [hipx, hipy] = proj(this.x + (f.x - this.x) * 0 + (f.x - this.x) * 0, 0); // placeholder
      // hip is above foot's tile toward body
      const hx = lerp(f.x, this.x, 0.55), hy = lerp(f.y, this.y, 0.55);
      const [hpx, hpy] = proj(hx, hy);
      const hipZ = bodyZ * 0.92;
      const [fpx, fpy0] = proj(f.x, f.y);
      const fpy = fpy0 - (f.lift || 0);
      const fold = pose > 1.4 ? 0.55 : 0;
      const tx = lerp(hpx, fpx, 1 - fold * 0.5), ty = lerp(hpy - hipZ, fpy, 1 - fold * 0.5);
      const reach = Math.hypot(tx - hpx, ty - (hpy - hipZ)) || 1;
      const bone = clamp(reach * 0.62, 7, 22);
      const knee = ik2(hpx, hpy - hipZ, tx, ty, bone, bone, far ? -1 : 1);
      const col = far ? '#706d68' : '#83807b';
      const dark = far ? '#54514d' : '#605d59';
      limb(ctx, hpx, hpy - hipZ, knee[0], knee[1], far ? 6 : 7.5, far ? 4.6 : 5.6, col, dark);
      limb(ctx, knee[0], knee[1], tx, ty, far ? 4.6 : 5.6, far ? 3.4 : 4.2, col, dark);
      // paw
      ctx.beginPath(); ctx.ellipse(tx, ty, far ? 4.4 : 5.4, far ? 2.6 : 3.2, 0, 0, TAU);
      ctx.fillStyle = far ? '#5c5955' : '#6d6a66'; ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 1; ctx.stroke();
    }
  },

  _tail(ctx, bx, by, bodyZ, fa, pose){
    const wag = Math.sin(this.tailPh * 1.6) * (this.moving ? 0.5 : 0.28);
    const backA = fa + Math.PI;
    const x0 = bx + Math.cos(backA) * 44, y0 = by - bodyZ * 0.55 + Math.sin(backA) * 20;
    const x1 = x0 + Math.cos(backA + wag) * 26, y1 = y0 + Math.sin(backA + wag) * 16 - 10;
    limb(ctx, x0, y0, x1, y1, 7, 3.5, FUR.base, FUR.dark);
    ctx.beginPath(); ctx.arc(x1, y1, 4, 0, TAU); ctx.fillStyle = FUR.light; ctx.fill();
  },

  _head(ctx, bx, by, bodyZ, fa, pose, t){
    const alert = Time.isNight() ? 1 : 0;
    const hx = bx + Math.cos(fa) * 56, hy = by - bodyZ - 6 + Math.sin(fa) * 22
             + (pose > 1.4 ? 16 : pose > 0.5 ? 6 : 0) + Math.sin(this.breath * 1.5) * 1.2;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(fa * 0.35 + (pose > 1.4 ? 0.5 : 0));
    // neck ruff
    furBody(ctx, -Math.cos(fa) * 16, 8, 24, 20, FUR.base, FUR.light, FUR.dark, 11, 18, this.breath);
    // skull + snout
    const dirx = Math.cos(fa), diry = Math.sin(fa) * 0.55;
    ctx.beginPath();
    ctx.ellipse(dirx * 6, diry * 6, 24, 19, fa * 0.3, 0, TAU);
    ctx.fillStyle = FUR.base; ctx.fill();
    ctx.strokeStyle = FUR.dark; ctx.lineWidth = 1.6; ctx.stroke();
    // snout
    ctx.beginPath();
    ctx.ellipse(dirx * 26, diry * 26 + 4, 13, 10, fa * 0.3, 0, TAU);
    ctx.fillStyle = '#96938d'; ctx.fill();
    ctx.strokeStyle = FUR.dark; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(dirx * 36, diry * 36 + 3, 4.5, 3.4, 0, 0, TAU);
    ctx.fillStyle = '#3a3633'; ctx.fill();
    // mouth line / gentle smile
    ctx.strokeStyle = 'rgba(60,56,52,0.7)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(dirx * 32, diry * 32 + 7);
    ctx.quadraticCurveTo(dirx * 26, diry * 26 + 12, dirx * 20, diry * 20 + 10);
    ctx.stroke();
    // ears (alert at night / flick)
    const earUp = 0.5 + alert * 0.5 + (this.earFlick > 0 ? 0.3 : 0);
    for (const sgn of [-1, 1]){
      const ex = dirx * -4 - diry * sgn * 14, ey = diry * -4 + dirx * sgn * 12 - 14;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(sgn * 0.4 - earUp * 0.25);
      ctx.beginPath();
      ctx.moveTo(-7, 4); ctx.quadraticCurveTo(-4, -14 * earUp - 4, 2, -16 * earUp);
      ctx.quadraticCurveTo(8, -12 * earUp, 7, 5);
      ctx.closePath();
      ctx.fillStyle = FUR.dark; ctx.fill();
      ctx.strokeStyle = 'rgba(40,38,36,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3, 2); ctx.quadraticCurveTo(-1, -8 * earUp, 2, -9 * earUp);
      ctx.quadraticCurveTo(4, -7 * earUp, 4, 2);
      ctx.fillStyle = '#b09a90'; ctx.fill();
      ctx.restore();
    }
    // eyes — kind, half-closed when lying
    const sleepy = pose > 1.4 ? 0.45 : 0;
    for (const sgn of [-1, 1]){
      const ex = dirx * 8 - diry * sgn * 9, ey = diry * 8 + dirx * sgn * 8 - 2;
      if (sleepy){
        ctx.strokeStyle = '#2c2926'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(ex - 3, ey); ctx.quadraticCurveTo(ex, ey + 2.4, ex + 3, ey); ctx.stroke();
      } else {
        eye(ctx, ex, ey, 3.4, '#2f2a26');
        // eyelid blink
        if (Math.sin(this.breath * 0.7 + sgn) > 0.985){
          ctx.fillStyle = FUR.base;
          ctx.beginPath(); ctx.ellipse(ex, ey - 1, 4, 3, 0, 0, TAU); ctx.fill();
        }
      }
    }
    // brow tuft
    ctx.strokeStyle = FUR.light; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(dirx * 2 - 8, diry * 2 - 14); ctx.quadraticCurveTo(dirx * 6, diry * 6 - 18, dirx * 12 + 6, diry * 12 - 12); ctx.stroke();
    ctx.restore();
  },

  _platform(ctx, bx, by, bodyZ, fa, t){
    const deckZ = bodyZ + (this.posture > 1.4 ? 6 : 16);
    const sway = Math.sin(t * 1.1) * 0.012 * (this.moving ? 2.4 : 1);
    ctx.save();
    ctx.translate(bx, by - deckZ);
    ctx.rotate(fa * 0.12 + sway);

    // deck planks
    const W = 96, H = 54;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(-W / 2, -H / 2, W, H, 8); ctx.clip();
    ctx.fillStyle = '#7d6a55'; ctx.fillRect(-W / 2, -H / 2, W, H);
    ctx.strokeStyle = 'rgba(60,48,38,0.55)'; ctx.lineWidth = 1.6;
    for (let i = -3; i <= 3; i++){
      ctx.beginPath(); ctx.moveTo(-W / 2, i * 8); ctx.lineTo(W / 2, i * 8); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(160,140,110,0.35)';
    for (let i = -3; i <= 3; i++){
      ctx.beginPath(); ctx.moveTo(-W / 2, i * 8 - 1.5); ctx.lineTo(W / 2, i * 8 - 1.5); ctx.stroke();
    }
    const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
    g.addColorStop(0, 'rgba(255,240,210,0.12)'); g.addColorStop(1, 'rgba(20,16,12,0.28)');
    ctx.fillStyle = g; ctx.fillRect(-W / 2, -H / 2, W, H);
    ctx.restore();
    ctx.strokeStyle = '#54463a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-W / 2, -H / 2, W, H, 8); ctx.stroke();

    // crates, baskets, bedroll
    const box = (x, y, w, h, col) => {
      ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#4d4133'; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(60,48,38,0.6)';
      ctx.beginPath(); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
    };
    box(-40, -18, 26, 20, '#7a674f');
    box(-42, -32, 22, 15, '#8a7660');
    // basket (weave)
    ctx.beginPath(); ctx.ellipse(34, 4, 13, 10, 0, 0, TAU);
    ctx.fillStyle = '#9a8768'; ctx.fill();
    ctx.strokeStyle = '#6b5a44'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(107,90,68,0.7)';
    for (let i = -2; i <= 2; i++){
      ctx.beginPath(); ctx.moveTo(34 + i * 5, -5); ctx.lineTo(34 + i * 5, 13); ctx.stroke();
    }
    // bedroll under canopy
    ctx.beginPath(); ctx.roundRect(-18, -14, 34, 26, 7);
    ctx.fillStyle = '#8d8578'; ctx.fill();
    ctx.strokeStyle = '#5f594f'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#a49a89';
    ctx.beginPath(); ctx.roundRect(-18, -14, 34, 9, 5); ctx.fill();

    // canopy: posts + sagging cloth
    const posts = [[-44, -22], [40, -22], [-44, 22], [40, 22]];
    for (const [px, py] of posts){
      ctx.strokeStyle = '#5f5040'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 44); ctx.stroke();
    }
    // cloth (wind wobble)
    const wob = Math.sin(t * 2.2) * 2.5 + (this.moving ? Math.sin(t * 7) * 2 : 0);
    ctx.beginPath();
    ctx.moveTo(-46, -64);
    ctx.quadraticCurveTo(-6, -56 + wob, 42, -64);
    ctx.lineTo(44, -46);
    ctx.quadraticCurveTo(-6, -38 - wob * 0.6, -46, -46);
    ctx.closePath();
    const cg = ctx.createLinearGradient(0, -66, 0, -38);
    cg.addColorStop(0, '#d8d2c4'); cg.addColorStop(1, '#b3ac9c');
    ctx.fillStyle = cg; ctx.fill();
    ctx.strokeStyle = 'rgba(70,64,54,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,112,96,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-46, -56); ctx.quadraticCurveTo(-6, -48 + wob, 42, -56); ctx.stroke();
    // patch stitch
    ctx.strokeStyle = 'rgba(90,84,70,0.8)';
    ctx.strokeRect(6, -60, 12, 9);

    // hanging lantern (light source)
    const lanX = -40 + Math.sin(this.breath * 1.4) * 2 + (this.moving ? Math.sin(t * 6) * 3 : 0);
    const lanY = -44 + Math.abs(Math.sin(this.breath * 1.4)) * 1.5;
    ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-44, -46); ctx.lineTo(lanX, lanY); ctx.stroke();
    ctx.fillStyle = '#3a3630';
    ctx.beginPath(); ctx.roundRect(lanX - 6, lanY, 12, 14, 2); ctx.fill();
    const lampCol = this.lampOn && this.oil > 0 ? 'rgba(255,179,71,0.95)' : 'rgba(85,82,76,1)';
    ctx.fillStyle = lampCol;
    ctx.fillRect(lanX - 4, lanY + 2.5, 8, 9);
    if (this.lampOn && this.oil > 0){
      ctx.fillStyle = PAL.lampHot;
      ctx.fillRect(lanX - 1.5, lanY + 4, 3, 6);
      const lg = ctx.createRadialGradient(lanX, lanY + 7, 1, lanX, lanY + 7, 26);
      lg.addColorStop(0, 'rgba(255,200,120,0.5)'); lg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lanX, lanY + 7, 26, 0, TAU); ctx.fill();
    }

    // ladder on the camera-facing flank
    const flank = this._flankSign();
    const lx = 14, ly = flank * (H / 2 + 2);
    ctx.strokeStyle = '#6b5a44'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx - 10, ly); ctx.lineTo(lx - 10, ly + 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx + 10, ly); ctx.lineTo(lx + 10, ly + 40); ctx.stroke();
    ctx.strokeStyle = '#8a7660'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++){
      const ry = ly + 4 + i * 8.5;
      ctx.beginPath(); ctx.moveTo(lx - 10, ry); ctx.lineTo(lx + 10, ry); ctx.stroke();
    }
    ctx.restore();

    // seated rider on the neck
    if (Player.attach === 'ride'){
      const rx = bx + Math.cos(fa) * 30, ry = by - deckZ - 6 + Math.sin(fa) * 12 - 6;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(0.92, 0.92);
      Player._drawBody(ctx, t, 1, 'sit');
      ctx.restore();
    }
  },

  /** full back+front draw split for depth sorting with entities */
  draw(ctx, t){
    this.drawBack(ctx, t);
    this.drawFront(ctx, t);
  },
};
