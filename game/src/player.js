// ASHBOOM — Sorrel: articulated rig (legs/arms IK, cloak sway, spear thrust, roll).

import { CFG, PAL, TAU, lerp, clamp } from './config.js';
import { proj, dirProj } from './iso.js';
import { ik2, limb, eye, clothFolds } from './rig.js';
import { Input } from './input.js';

export const Player = {
  x: 24, y: 75, vx: 0, vy: 0, radius: CFG.PLAYER.radius,
  hp: CFG.PLAYER.hp,
  facing: -Math.PI / 4, aim: -Math.PI / 4,
  walkPhase: 0, speed01: 0, bob: 0,
  rollT: 0, rollCD: 0, rollDX: 0, rollDY: 0, invulnT: 0,
  atkT: 0, atkCD: 0, atkApplied: false,
  attach: null,          // null | 'ride' | 'platform' | 'climb'
  loc: [0, 0],           // local offset on Boma's deck
  climbT: 0, climbUp: true,
  hurtT: 0, stepT: 0,
  seedGlow: 1,

  reset(x, y){
    this.x = x; this.y = y; this.vx = this.vy = 0;
    this.hp = CFG.PLAYER.hp; this.attach = null; this.rollT = 0; this.atkT = 0;
    this.hurtT = 0; this.invulnT = 0;
  },

  /** screen-space WASD -> world direction */
  _inputWorldDir(){
    let sx = 0, sy = 0;
    if (Input.down('KeyW') || Input.down('ArrowUp')) sy -= 1;
    if (Input.down('KeyS') || Input.down('ArrowDown')) sy += 1;
    if (Input.down('KeyA') || Input.down('ArrowLeft')) sx -= 1;
    if (Input.down('KeyD') || Input.down('ArrowRight')) sx += 1;
    if (!sx && !sy) return [0, 0];
    // screen dir -> world dir (iso inverse)
    let wx = (sx / 32 + sy / 16) / 2;
    let wy = (sy / 16 - sx / 32) / 2;
    const m = Math.hypot(wx, wy) || 1;
    return [wx / m, wy / m];
  },

  update(dt, move, world){
    this.invulnT = Math.max(0, this.invulnT - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.rollCD = Math.max(0, this.rollCD - dt);
    this.atkCD = Math.max(0, this.atkCD - dt);
    this.seedGlow = 0.85 + Math.sin(performance.now() / 300) * 0.15;

    if (this.attach === 'climb'){
      this.climbT += dt / CFG.BOMA.climbS * (this.climbUp ? 1 : -1);
      if (this.climbT >= 1){ this.climbT = 1; this.attach = 'platform'; this.loc = [0.2, 0.7]; }
      if (this.climbT <= 0){ this.climbT = 0; this.attach = null; }
      return;
    }
    if (this.attach === 'ride' || this.attach === 'platform'){
      // movement handled by boma / local deck walk
      if (this.attach === 'platform'){
        const [lx, ly] = this._inputWorldDir();
        this.loc[0] = clamp(this.loc[0] + lx * dt * 2.2, -1.1, 1.1);
        this.loc[1] = clamp(this.loc[1] + ly * dt * 2.2, -1.1, 1.1);
        this.speed01 = (lx || ly) ? 1 : 0;
        if (this.speed01) this.walkPhase += dt * 7;
      }
      return;
    }

    const [ix, iy] = this._inputWorldDir();
    const mag = Math.hypot(ix, iy);

    // aim from mouse
    if (move) this.aim = move.aimAngle;
    const targetFacing = this.aim;
    let dAng = ((targetFacing - this.facing + Math.PI * 3) % TAU) - Math.PI;
    this.facing += dAng * clamp(dt * CFG.PLAYER.turnLerp, 0, 1);

    // roll
    if (this.rollT > 0){
      this.rollT -= dt;
      const sp = CFG.PLAYER.rollDist / 0.28;
      world.move(this, this.x + this.rollDX * sp * dt, this.y + this.rollDY * sp * dt);
      this.invulnT = Math.max(this.invulnT, 0.08);
      if (this.rollT <= 0) this.invulnT = CFG.PLAYER.rollIF;
    } else if (Input.pressed('Space') && this.rollCD <= 0 && mag > 0){
      this.rollT = 0.28; this.rollCD = CFG.PLAYER.rollCD;
      this.rollDX = ix; this.rollDY = iy;
      this.facing = Math.atan2(iy, ix);
    } else {
      // acceleration with weight
      const sp = CFG.PLAYER.speed;
      const k = 1 - Math.pow(0.0001, dt);
      this.vx = lerp(this.vx, ix * sp, k * 0.55);
      this.vy = lerp(this.vy, iy * sp, k * 0.55);
      if (mag === 0){ this.vx *= Math.pow(0.002, dt); this.vy *= Math.pow(0.002, dt); }
      world.move(this, this.x + this.vx * dt, this.y + this.vy * dt);
    }

    const spd = Math.hypot(this.vx, this.vy);
    this.speed01 = clamp(spd / CFG.PLAYER.speed, 0, 1);
    if (this.speed01 > 0.08){
      this.walkPhase += dt * (5.5 + this.speed01 * 4);
      this.stepT += dt;
      this.bob = Math.abs(Math.sin(this.walkPhase)) * 2.4;
    } else {
      this.bob = Math.sin(performance.now() / 480) * 1.1;
      this.stepT = 99;
    }

    // spear attack
    if (this.atkT > 0){
      this.atkT -= dt;
      const p = 1 - this.atkT / 0.26;
      if (p > 0.25 && p < 0.75) this.atkActive = true; else this.atkActive = false;
      if (this.atkT <= 0) this.atkActive = false;
    } else this.atkActive = false;
    if (Input.clicked() && this.atkCD <= 0 && this.rollT <= 0){
      this.atkT = 0.26; this.atkCD = CFG.PLAYER.spearCD; this.atkApplied = false;
    }
  },

  takeDamage(n, fx, fy){
    if (this.invulnT > 0 || this.rollT > 0) return false;
    this.hp = Math.max(0, this.hp - n);
    this.hurtT = 0.5; this.invulnT = 0.6;
    const dx = this.x - fx, dy = this.y - fy;
    const m = Math.hypot(dx, dy) || 1;
    this.vx = (dx / m) * 4.5; this.vy = (dy / m) * 4.5;
    return true;
  },

  /* ================= drawing ================= */

  /** screen-space facing unit + perpendicular */
  _basis(){
    const [fx, fy] = dirProj(Math.cos(this.facing), Math.sin(this.facing));
    const m = Math.hypot(fx, fy) || 1;
    const f = [fx / m, fy / m];
    return { f, s: [-f[1], f[0]] };
  },

  draw(ctx, t){
    if (this.attach === 'ride') return; // drawn by boma
    const [px, py] = proj(this.x, this.y);
    ctx.save();
    ctx.translate(px, py - this.bob * 0.4);
    if (this.hurtT > 0 && Math.floor(this.hurtT * 20) % 2 === 0) ctx.globalAlpha = 0.5;
    this._drawBody(ctx, t, 1, this.attach === 'platform' || this.attach === 'climb' ? 'deck' : 'foot');
    ctx.restore();
  },

  drawSeated(ctx, t){
    // local origin = platform center already translated by boma
    ctx.save();
    ctx.translate(0, -6);
    this._drawBody(ctx, t, 0.9, 'sit');
    ctx.restore();
  },

  _drawBody(ctx, t, scale, mode){
    const { f, s } = this._basis();
    const moving = this.speed01 > 0.1 && mode === 'foot';
    const ph = this.walkPhase;
    const lean = moving ? 3.2 : 0;
    const px0 = 0, py0 = 0;

    ctx.save();
    ctx.scale(scale, scale);

    if (mode === 'roll'){
      ctx.rotate(this.rollT / 0.28 * TAU * 0.55 * (this.rollDX || 1));
      ctx.translate(0, -8);
    }

    const hipY = -17 + (moving ? 0 : 0);
    const stride = moving ? 8 * this.speed01 : 0;
    const liftA = moving ? Math.max(0, Math.sin(ph)) * 4 : 0;
    const liftB = moving ? Math.max(0, Math.sin(ph + Math.PI)) * 4 : 0;

    const legColor = '#5a5148', boot = PAL.boots;
    const mkFoot = (side, phOff, lift) => {
      const sw = Math.sin(ph + phOff) * stride;
      const bx = s[0] * side * 4.5 + f[0] * sw;
      const by = hipY + 16 - lift + s[1] * side * 4.5 * 0.55 + f[1] * sw * 0.6;
      return [bx, by];
    };
    const feet = mode === 'sit'
      ? [[f[0] * 7 + s[0] * 4, -2], [f[0] * 9 - s[0] * 3, -1]]
      : mode === 'deck'
        ? [[s[0] * 5 + f[0] * Math.sin(ph) * 3, -1], [s[0] * 5 - f[0] * Math.sin(ph) * 3 - 1, -1]]
        : [mkFoot(-1, 0, liftA), mkFoot(1, Math.PI, liftB)];

    // legs (far then near)
    for (const side of [1, -1]){
      const foot = feet[side === -1 ? 0 : 1];
      const hipX = s[0] * side * 4.5, hip = [hipX, hipY];
      const knee = ik2(hip[0], hip[1], foot[0], foot[1], 9, 9, side * (moving ? 1 : 0.7) || 0.7);
      limb(ctx, hip[0], hip[1], knee[0], knee[1], 3.4, 2.8, legColor, PAL.outline);
      limb(ctx, knee[0], knee[1], foot[0], foot[1], 2.8, 2.4, boot, PAL.outline);
    }

    // torso pivot
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate((f[1] * lean) / 40 + (moving ? f[1] * 0.07 : 0));

    // cloak / torso — trapezoid with breathing
    const breath = 1 + Math.sin(t * 1.9) * 0.015;
    const bodyW = 11 * breath;
    ctx.beginPath();
    ctx.moveTo(-bodyW, -1);
    ctx.quadraticCurveTo(-bodyW - 2.5, -10, -6.5, -16);
    ctx.lineTo(6.5, -16);
    ctx.quadraticCurveTo(bodyW + 2.5, -10, bodyW, -1);
    ctx.quadraticCurveTo(0, 3.5, -bodyW, -1);
    ctx.closePath();
    const g = ctx.createLinearGradient(-bodyW, 0, bodyW, -14);
    g.addColorStop(0, PAL.cloakDark); g.addColorStop(0.5, PAL.cloak); g.addColorStop(1, '#757b6c');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = PAL.outline; ctx.lineWidth = 1.4; ctx.stroke();
    // cloak folds + hem sway
    const hem = Math.sin(t * 3 + ph) * (moving ? 2.4 : 1);
    clothFolds(ctx, -9, -13, 18, 13, 4, 'rgba(38,40,34,0.7)', t * 2 + ph);
    ctx.beginPath();
    ctx.moveTo(-bodyW, -1);
    ctx.quadraticCurveTo(0, 3 + hem, bodyW, -1);
    ctx.strokeStyle = 'rgba(38,40,34,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();

    // leather strap + seed pouch (hip, glowing)
    ctx.strokeStyle = '#6b5a44'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-6, -15); ctx.lineTo(7, -2); ctx.stroke();
    const pouchX = -s[0] * 9, pouchY = -4 + Math.sin(t * 2.4) * 0.6;
    ctx.beginPath(); ctx.arc(pouchX, pouchY, 4.6, 0, TAU);
    ctx.fillStyle = '#6b5a44'; ctx.fill();
    ctx.strokeStyle = '#4d4133'; ctx.lineWidth = 1.2; ctx.stroke();
    const sg = ctx.createRadialGradient(pouchX, pouchY - 1, 0.5, pouchX, pouchY, 5.5);
    sg.addColorStop(0, PAL.seed); sg.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(pouchX, pouchY - 1, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(pouchX, pouchY - 1.5, 1.8, 0, TAU); ctx.fill();

    // arms
    const shoulderY = -14;
    const armSw = moving ? Math.sin(ph + Math.PI) * 5 * this.speed01 : Math.sin(t * 1.9) * 0.8;
    const thrust = (this.atkT > 0) ? (1 - Math.abs(this.atkT / 0.26 - 0.5) * 2) : 0;
    // spear arm (along aim)
    const armLen = 8.5;
    const handAim = thrust > 0
      ? [f[0] * (armLen + thrust * 13), shoulderY + 6 + f[1] * (armLen + thrust * 13) * 0.55]
      : [s[0] * 6 + f[0] * armSw, shoulderY + 8 + s[1] * 6 * 0.5 + f[1] * armSw * 0.5];
    const elbA = ik2(f[0] * 5, shoulderY + 2, handAim[0], handAim[1], 7, 7, 1);
    limb(ctx, f[0] * 5, shoulderY + 2, elbA[0], elbA[1], 3.2, 2.6, PAL.cloakDark, PAL.outline);
    limb(ctx, elbA[0], elbA[1], handAim[0], handAim[1], 2.6, 2.2, PAL.skin, PAL.outline);
    // off arm
    const handB = [-s[0] * 6 + f[0] * armSw * -0.6, shoulderY + 8 + -s[1] * 6 * 0.5 + f[1] * armSw * -0.6];
    const elbB = ik2(-f[0] * 4, shoulderY + 2, handB[0], handB[1], 7, 7, -1);
    limb(ctx, -f[0] * 4, shoulderY + 2, elbB[0], elbB[1], 3.2, 2.6, PAL.cloakDark, PAL.outline);
    limb(ctx, elbB[0], elbB[1], handB[0], handB[1], 2.6, 2.2, PAL.skin, PAL.outline);

    // spear (in hand when thrusting / walking ready, else on back)
    ctx.save();
    if (thrust > 0){
      const hx = handAim[0], hy = handAim[1];
      const tipX = hx + f[0] * (30 + thrust * 16), tipY = hy + f[1] * (30 + thrust * 16) * 0.62 - 4;
      const tailX = hx - f[0] * 26, tailY = hy - f[1] * 26 * 0.62 + 4;
      limb(ctx, tailX, tailY, tipX, tipY, 2, 1.6, '#7a6248', PAL.outline);
      // head
      ctx.beginPath();
      ctx.moveTo(tipX + f[0] * 7, tipY + f[1] * 4.4);
      ctx.lineTo(tipX - f[1] * 2.4 - f[0] * 2, tipY + f[0] * 2.4 - f[1] * 1.4);
      ctx.lineTo(tipX + f[1] * 2.4 - f[0] * 2, tipY - f[0] * 2.4 - f[1] * 1.4);
      ctx.closePath();
      ctx.fillStyle = '#c9c5bd'; ctx.fill();
      ctx.strokeStyle = '#55524c'; ctx.lineWidth = 1; ctx.stroke();
    } else {
      // sheathed diagonally on back
      const a0 = [-f[0] * 10 - s[0] * 3, shoulderY + 12];
      const a1 = [f[0] * 14 + s[0] * 5, shoulderY - 22];
      limb(ctx, a0[0], a0[1], a1[0], a1[1], 1.8, 1.4, '#7a6248', PAL.outline);
      ctx.fillStyle = '#c9c5bd';
      ctx.beginPath(); ctx.arc(a1[0], a1[1], 2.2, 0, TAU); ctx.fill();
      // bow arc on back
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-f[0] * 6, shoulderY - 4, 13, f[0] > 0 ? -1.2 : 1.9, f[0] > 0 ? 1.9 : -1.2, f[0] < 0);
      ctx.stroke();
    }
    ctx.restore();

    // head — hooded
    ctx.save();
    ctx.translate(f[0] * 2.5, -23 + Math.sin(t * 1.9) * 0.4);
    // hood
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.quadraticCurveTo(-9.5, -7, -1, -9.5);
    ctx.quadraticCurveTo(9, -8.5, 8, 3);
    ctx.quadraticCurveTo(4, 6.5, -8, 4);
    ctx.closePath();
    ctx.fillStyle = PAL.cloakDark; ctx.fill();
    ctx.strokeStyle = PAL.outline; ctx.lineWidth = 1.3; ctx.stroke();
    // face opening
    const fa = Math.atan2(f[1] * 0.5, f[0]);
    const faceX = Math.cos(fa) * 2.2, faceY = Math.sin(fa) * 1.4 + 0.5;
    ctx.beginPath();
    ctx.ellipse(faceX, faceY, 5.4, 5.2, 0, 0, TAU);
    ctx.fillStyle = PAL.skin; ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,36,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    // fringe of hair
    ctx.strokeStyle = PAL.hair; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(faceX - 5, faceY - 3.4);
    ctx.quadraticCurveTo(faceX, faceY - 6.6, faceX + 5, faceY - 3);
    ctx.stroke();
    // eyes toward aim
    const ex = Math.cos(fa) * 1.6, ey = Math.sin(fa) * 1;
    eye(ctx, faceX + ex - 1.6, faceY + ey - 0.6, 1.35);
    eye(ctx, faceX + ex + 2.1, faceY + ey - 0.4, 1.35);
    // blush / freckles
    ctx.fillStyle = 'rgba(200,140,110,0.4)';
    ctx.beginPath(); ctx.arc(faceX - 2.6, faceY + 2, 1.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(faceX + 4, faceY + 1.8, 1.2, 0, TAU); ctx.fill();
    // hood point flop
    ctx.restore();
    ctx.restore(); // torso

    // ground shadow
    ctx.restore();
    ctx.globalAlpha = 1;
  },
};
