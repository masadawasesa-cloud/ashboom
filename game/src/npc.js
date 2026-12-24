// ASHBOOM — villagers: scheduled routines (work/evening/night), rigged draws, flavor lines.

import { CFG, PAL, TAU, lerp, clamp, dist } from './config.js';
import { proj, dirProj } from './iso.js';
import { ik2, limb, eye, clothFolds } from './rig.js';
import { Time } from './daynight.js';
import { Particles } from './particles.js';

const mk = o => ({
  speed: 1.7, scale: 1, state: 'idle', tx: 0, ty: 0, ph: Math.random() * TAU,
  lineIdx: 0, talkT: 0, workT: 0, ...o,
});

export const NPCs = {
  list: [],

  init(){
    this.list = [
      mk({ id:'torv', name:'Torv', role:'blacksmith',
        home:[14.5, 72.5], work:[19.1, 67.8], evening:[18.2, 67.2],
        look:{ body:'#5d5346', trim:'#8a6a44', hair:'#4a3a2c', style:'short', beard:true, apron:'#4d4238', scale:1.06 },
        lines:["Steel's gone grey like everything else. The edge still bites, though.",
               "Arrows fly straight if you fletch 'em true. Need any?",
               "That Hearthback of yours eats more than my forge burns."] }),
      mk({ id:'odette', name:'Odette', role:'trader',
        work:[30.2, 71.6], evening:[29.4, 72.4], home:[27, 78],
        look:{ body:'#7d6a7a', trim:'#c9a24b', hair:'#6b4a33', style:'bun', skirt:true, shawl:'#9a6a55', scale:0.98 },
        lines:["Oil, cherries, honest fish. In that order of usefulness after sundown.",
               "Fresh cherries! Picked before the ash fell on 'em.",
               "Buy oil before dusk — prices don't wait for the dark."] }),
      mk({ id:'rowan', name:'Rowan', role:'innkeeper',
        work:[28.6, 67.6], evening:[29.6, 67.9], home:[30, 66],
        look:{ body:'#6b7163', trim:'#b0a99a', hair:'#8a7660', style:'short', apron:'#9a9184', scale:1.02 },
        lines:["Bed's warm. Save your strength — the dark takes its own.",
               "Hearth & Hound: roof, stew, and a door that bars.",
               "You look half-carried by the road. Sleep on it."] }),
      mk({ id:'maren', name:'Maren', role:'elder',
        work:[23.2, 73.4], evening:[15.4, 72.8], home:[15.4, 72.8],
        look:{ body:'#7a6a80', trim:'#d8d2c4', hair:'#c9c5bd', style:'bun', cane:true, shawl:'#8d8494', scale:0.94, elder:true },
        lines:["The root still breathes. Plant this, and remember what color felt like.",
               "Ash takes us all sooner or later. The seed does not.",
               "Boma was a cub once. I wove his first saddle-blanket."] }),
      mk({ id:'pip', name:'Pip', role:'kid',
        home:[16.2, 75.4], evening:[16.2, 75.4], speed:2.5,
        loop:[[22,75.5],[26.5,76],[27.5,73],[23,71.8]],
        look:{ body:'#8a5a4a', trim:'#d8cbb2', hair:'#3a2e24', style:'short', scale:0.62, child:true },
        lines:["Tilly says the monsters are just sad. I say we throw cherries at 'em.",
               "Race you to the well! …you'd win. You always win.",
               "Boma waved at me! …okay, he swayed. Same thing."] }),
      mk({ id:'tilly', name:'Tilly', role:'kid',
        home:[16.8, 75.6], evening:[16.8, 75.6], speed:2.5, ph:2.1,
        loop:[[24.5,76.5],[28,74.5],[25.5,71.5],[21.5,73.5]],
        look:{ body:'#5a7a6a', trim:'#e8dcc8', hair:'#6b4a33', style:'long', scale:0.6, child:true },
        lines:["Mama says if you listen, the ash sounds like rain on a roof.",
               "I found a beetle with an ember shell! It was sleepy.",
               "Don't tell Pip I'm faster."] }),
      mk({ id:'bran', name:'Bran', role:'fisherman',
        work:[89, 103], evening:[89.4, 98.6], home:[87.5, 100.5], speed:1.5,
        look:{ body:'#4d5a66', trim:'#9a8f80', hair:'#5a4a3a', style:'short', cap:true, scale:1.02, fisher:true },
        lines:["The big one laughs at my net. Catch it, and I'll make you something that doesn't bend.",
               "Greybell shoals bite at dusk. Minnows are shameless all day.",
               "Lake's gone grey, but the fish don't mind. Wish I didn't either."] }),
      mk({ id:'wren', name:'Wren', role:'hermit',
        work:[128.5, 70.5], evening:[125.4, 70.4], home:[125.4, 70.4], speed:1.1,
        loop:[[127,69.5],[130,72],[128,73],[126,71]],
        look:{ body:'#6a6455', trim:'#8f9a7a', hair:'#b0a99a', style:'long', hood:true, scale:0.96, elder:true },
        lines:["Look at Boma. Same bones as what hunts you at night. Different heart.",
               "The tower keeper counts ships that never came. I count birds that did.",
               "Roots remember more than stones do. Walk softly near them."] }),
    ];
    for (const n of this.list){
      const start = n.work || n.home;
      n.tx = start[0]; n.ty = start[1]; n.x = start[0]; n.y = start[1];
    }
    // dog
    this.dog = {
      x: 24, y: 74, state: 'patrol', ph: 0, speed: 0,
      loop: [[24,74.5],[28,75.5],[29,72.5],[25.5,70.5],[21.5,72.5]],
      li: 0, sleepT: 0, heading: 0,
    };
  },

  /** schedule tick */
  update(dt, player, t){
    const night = Time.isNight();
    const phase = Time.phase();
    for (const n of this.list){
      // target by schedule
      let target;
      if (n.id === 'pip' || n.id === 'tilly'){
        if (phase === 'dusk' || phase === 'night') target = n.home;
        else {
          // tag loop
          n.workT += dt;
          if (n.workT > 3.2 + (n.id === 'tilly' ? 1.1 : 0)){ n.workT = 0; n.li = ((n.li || 0) + 1) % n.loop.length; }
          target = n.loop[n.li || 0];
          n.state = 'run';
        }
      } else if (n.id === 'wren'){
        n.workT += dt;
        if (n.workT > 5){ n.workT = 0; n.li = ((n.li || 0) + 1) % n.loop.length; }
        target = phase === 'night' ? n.home : n.loop[n.li || 0];
      } else {
        target = (phase === 'day' || phase === 'dawn') ? n.work
               : (phase === 'dusk') ? n.evening
               : n.home;
      }

      if (night && n.id !== 'bran'){ // everyone inside at night (bran camps)
        n.state = 'hidden';
        continue;
      }
      if (n.id === 'bran' && night){
        // fishing by lantern at night — keep at work but slower
      }

      const d = dist(n.x, n.y, target[0], target[1]);
      if (d > 0.35){
        const isRun = (n.id === 'pip' || n.id === 'tilly') && phase !== 'dusk' && phase !== 'night';
        n.state = isRun ? 'run' : 'walk';
        const ang = Math.atan2(target[1] - n.y, target[0] - n.x);
        const spd = isRun ? n.speed * 1.75 : n.speed;
        const nx = n.x + Math.cos(ang) * spd * dt;
        const ny = n.y + Math.sin(ang) * spd * dt;
        // light collision (villages keep to open cobble)
        if (!this._blocked(nx, n.y)) n.x = nx; else n.y += Math.sin(ang + 1.6) * spd * dt;
        if (!this._blocked(n.x, ny)) n.y = ny;
        n.heading = ang;
        n.ph += dt * (isRun ? 11 : 6.5);
        n.moving = true;
      } else {
        n.moving = false;
        n.state = (n.id === 'torv' && phase === 'day') ? 'hammer'
                : (n.id === 'rowan' && phase === 'day') ? 'sweep'
                : (n.id === 'odette' && phase === 'day') ? 'arrange'
                : (n.id === 'maren' && phase === 'day') ? 'feed'
                : (n.id === 'bran') ? 'fish'
                : 'idle';
        n.ph += dt * 2;
      }
      if (n.talkT > 0) n.talkT -= dt;
    }

    // ---- dog ----
    const dog = this.dog;
    dog.ph += dt;
    if (night && phase === 'night'){
      dog.state = 'sleep';
      dog.tx = 25.2; dog.ty = 73.4;
    } else {
      const kid = this.list.find(n => n.id === 'pip');
      const chase = dist(dog.x, dog.y, kid.x, kid.y) < 5 && kid.moving;
      if (chase){ dog.state = 'chase'; dog.tx = kid.x; dog.ty = kid.y; }
      else if (dog.state === 'chase' && dist(dog.x, dog.y, dog.tx, dog.ty) > 0.5){
        // keep chasing last spot
      } else {
        dog.state = 'patrol';
        dog.tx = dog.loop[dog.li][0]; dog.ty = dog.loop[dog.li][1];
        if (dist(dog.x, dog.y, dog.tx, dog.ty) < 0.4){
          dog.li = (dog.li + 1) % dog.loop.length;
        }
      }
    }
    if (dog.state === 'sleep'){
      dog.speed = 0;
    } else {
      const ang = Math.atan2(dog.ty - dog.y, dog.tx - dog.x);
      const spd = dog.state === 'chase' ? 3.4 : 1.6;
      if (dist(dog.x, dog.y, dog.tx, dog.ty) > 0.3){
        dog.x += Math.cos(ang) * spd * dt;
        dog.y += Math.sin(ang) * spd * dt;
        dog.heading = ang; dog.speed = spd;
        dog.walkPh = (dog.walkPh || 0) + dt * (dog.state === 'chase' ? 13 : 8);
      } else dog.speed = 0;
    }
  },

  _blocked(x, y){
    // reuse world solidity via global set by main
    return this._world ? this._world.blocked(x, y, 0.28) : false;
  },

  nearestTalk(x, y, maxD = 1.8){
    let best = null, bd = maxD;
    for (const n of this.list){
      if (n.state === 'hidden') continue;
      const d = dist(x, y, n.x, n.y);
      if (d < bd){ bd = d; best = n; }
    }
    return best;
  },

  /* ================= drawing ================= */
  collect(out, view){
    for (const n of this.list){
      if (n.state === 'hidden') continue;
      if (n.x < view.x0 - 2 || n.x > view.x1 + 2 || n.y < view.y0 - 2 || n.y > view.y1 + 2) continue;
      out.push({ d: n.x + n.y + 0.1, npc: n });
    }
    const dog = this.dog;
    if (dog.x >= view.x0 - 2 && dog.x <= view.x1 + 2 && dog.y >= view.y0 - 2 && dog.y <= view.y1 + 2)
      out.push({ d: dog.x + dog.y + 0.1, dog });
  },

  drawItem(ctx, item, t){
    if (item.npc) this._drawVillager(ctx, item.npc, t);
    else if (item.dog) this._drawDog(ctx, item.dog, t);
  },

  _drawVillager(ctx, n, t){
    const [px, py] = proj(n.x, n.y);
    const L = n.look;
    const sc = L.scale || 1;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(sc, sc);
    if (n.state === 'hidden'){ ctx.restore(); return; }

    const run = n.state === 'run';
    const ph = n.ph;
    const moving = n.moving;
    const stride = moving ? (run ? 7 : 5.5) : 0;
    const bob = moving ? Math.abs(Math.sin(ph)) * 2 : Math.sin(t * 2 + n.ph) * 0.7;

    // screen-facing from heading
    const [fw, fh] = dirProj(Math.cos(n.heading || 0), Math.sin(n.heading || 0));
    const fm = Math.hypot(fw, fh) || 1;
    const f = [fw / fm, fh / fm], s = [-f[1], f[0]];
    const fa = Math.atan2(f[1] * 0.6, f[0]);

    ctx.translate(0, -bob);
    const hipY = L.elder ? -15 : -17;

    // legs
    const legCol = L.skirt ? 'transparent' : '#4d4238';
    if (!L.skirt){
      for (const side of [-1, 1]){
        const sw = Math.sin(ph + (side > 0 ? Math.PI : 0)) * stride;
        const foot = [s[0] * side * 4 + f[0] * sw, -1 + f[1] * sw * 0.5];
        const hip = [s[0] * side * 4, hipY];
        const knee = ik2(hip[0], hip[1], foot[0], foot[1], 8.5, 8.5, side * 0.8);
        limb(ctx, hip[0], hip[1], knee[0], knee[1], 3.2, 2.6, '#5a5148', PAL.outline);
        limb(ctx, knee[0], knee[1], foot[0], foot[1], 2.6, 2.2, '#4d4238', PAL.outline);
      }
    }

    ctx.save();
    ctx.translate(0, hipY);
    if (L.elder) ctx.rotate(0.16); // stoop

    // torso
    const bw = L.child ? 8 : 10.5;
    ctx.beginPath();
    if (L.skirt){
      ctx.moveTo(-bw - 3, 2);
      ctx.quadraticCurveTo(-bw, -12, -6, -15);
      ctx.lineTo(6, -15);
      ctx.quadraticCurveTo(bw, -12, bw + 3, 2);
      ctx.quadraticCurveTo(0, 6, -bw - 3, 2);
    } else {
      ctx.moveTo(-bw, 0);
      ctx.quadraticCurveTo(-bw - 1.5, -10, -6.5, -16);
      ctx.lineTo(6.5, -16);
      ctx.quadraticCurveTo(bw + 1.5, -10, bw, 0);
      ctx.quadraticCurveTo(0, 3, -bw, 0);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(-bw, 0, bw, -14);
    g.addColorStop(0, L.body); g.addColorStop(1, L.trim);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = PAL.outline; ctx.lineWidth = 1.3; ctx.stroke();
    clothFolds(ctx, -bw + 1, -12, bw * 2 - 2, 12, 4, 'rgba(30,26,22,0.4)', t * 2 + ph);

    // apron / shawl
    if (L.apron){
      ctx.fillStyle = L.apron;
      ctx.beginPath();
      ctx.moveTo(-6, -8); ctx.lineTo(6, -8); ctx.lineTo(7.5, 1); ctx.quadraticCurveTo(0, 4, -7.5, 1);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(30,26,22,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (L.shawl){
      ctx.fillStyle = L.shawl;
      ctx.beginPath();
      ctx.moveTo(-bw - 1, -14); ctx.quadraticCurveTo(0, -20, bw + 1, -14);
      ctx.quadraticCurveTo(0, -8, -bw - 1, -14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,26,22,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    }

    // work arms
    const work = n.state;
    const hammer = work === 'hammer' ? Math.max(0, Math.sin(n.ph * 2.4)) : 0;
    const sweep = work === 'sweep' ? Math.sin(n.ph * 3) : 0;
    const feed = work === 'feed' ? (Math.sin(n.ph * 4) * 0.5 + 0.5) : 0;
    const armSw = moving ? Math.sin(ph + Math.PI) * 4 : 0;

    const handR = [f[0] * 7 + s[0] * 3 + armSw * f[0], -8 + f[1] * 4 + (hammer ? -hammer * 12 : 0) + (feed ? -6 : 0)];
    const elbR = ik2(f[0] * 5, -13, handR[0], handR[1], 7, 7, 1);
    limb(ctx, f[0] * 5, -13, elbR[0], elbR[1], 3, 2.4, L.body, PAL.outline);
    limb(ctx, elbR[0], elbR[1], handR[0], handR[1], 2.4, 2, PAL.skin, PAL.outline);

    const handL = [-f[0] * 4 - s[0] * 3 - armSw * f[0] * 0.5, -8 + (sweep ? sweep * 5 : 0)];
    const elbL = ik2(-f[0] * 4, -13, handL[0], handL[1], 7, 7, -1);
    limb(ctx, -f[0] * 4, -13, elbL[0], elbL[1], 3, 2.4, L.body, PAL.outline);
    limb(ctx, elbL[0], elbL[1], handL[0], handL[1], 2.4, 2, PAL.skin, PAL.outline);

    // tools
    if (work === 'hammer' && hammer > 0.6){
      n.sparkT = (n.sparkT || 0) - 0.016;
      if (n.sparkT <= 0){
        n.sparkT = 0.4;
        Particles.spark(px + f[0] * 26, py - 26, '255,210,140');
      }
    }
    if (work === 'hammer'){
      // hammer in hand
      limb(ctx, handR[0], handR[1], handR[0] + f[0] * 6, handR[1] - 8, 1.6, 1.4, '#6b5a44');
      ctx.fillStyle = '#8a8a8e';
      ctx.fillRect(handR[0] + f[0] * 6 - 3, handR[1] - 13, 7, 5);
    }
    if (work === 'sweep'){
      limb(ctx, handL[0], handL[1], handL[0] + f[0] * 10 + 4, 4, 1.4, 1.2, '#8a7660');
      ctx.strokeStyle = '#a89a7e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(handL[0] + f[0] * 10 + 4, 4); ctx.lineTo(handL[0] + f[0] * 10 + 8 + sweep * 4, 8); ctx.stroke();
    }
    if (n.role === 'fisher'){
      // rod + line
      const tipX = f[0] * 34, tipY = -44;
      limb(ctx, handR[0], handR[1], tipX, tipY, 1.6, 0.9, '#7a6248');
      const cast = (Math.sin(n.ph * 0.5) * 0.5 + 0.5);
      ctx.strokeStyle = 'rgba(220,230,235,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(tipX + 14 + cast * 18, tipY + 20, tipX + 22 + cast * 26, 6 + cast * 6);
      ctx.stroke();
    }

    // head
    ctx.save();
    ctx.translate(f[0] * 1.5, -22 + (L.elder ? 2 : 0));
    // hair / hood / cap
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 7, 0, 0, TAU);
    ctx.fillStyle = PAL.skin; ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,36,0.45)'; ctx.lineWidth = 1; ctx.stroke();

    if (L.hood){
      ctx.beginPath();
      ctx.moveTo(-8, 3); ctx.quadraticCurveTo(-9, -9, 0, -10); ctx.quadraticCurveTo(9, -9, 8, 3);
      ctx.quadraticCurveTo(0, 6, -8, 3);
      ctx.fillStyle = L.body; ctx.fill();
      ctx.strokeStyle = PAL.outline; ctx.stroke();
    } else if (L.cap){
      ctx.beginPath();
      ctx.ellipse(0, -3, 7.5, 5, 0, Math.PI, TAU);
      ctx.fillStyle = '#4d5a66'; ctx.fill();
      ctx.fillRect(-7.5, -3.5, 15, 2.4);
      ctx.fillStyle = '#3f4a54'; ctx.fillRect(f[0] > 0 ? 4 : -11, -3.5, 7, 2);
    } else {
      // hair styles
      ctx.beginPath();
      ctx.ellipse(0, -2, 7.4, 6.4, 0, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fillStyle = L.hair; ctx.fill();
      if (L.style === 'bun'){
        ctx.beginPath(); ctx.arc(-f[0] * 5, -6, 3.4, 0, TAU); ctx.fillStyle = L.hair; ctx.fill();
      } else if (L.style === 'long'){
        ctx.beginPath();
        ctx.moveTo(-7, -2); ctx.quadraticCurveTo(-9, 6, -6, 11);
        ctx.quadraticCurveTo(0, 8, -4, -2);
        ctx.fillStyle = L.hair; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(7, -2); ctx.quadraticCurveTo(9, 6, 6, 11);
        ctx.quadraticCurveTo(0, 8, 4, -2);
        ctx.fill();
      } else if (L.child){
        // spikes
        ctx.beginPath();
        ctx.moveTo(-6, -5); ctx.lineTo(-3, -10); ctx.lineTo(0, -6); ctx.lineTo(3, -11); ctx.lineTo(6, -5);
        ctx.closePath(); ctx.fillStyle = L.hair; ctx.fill();
      }
    }
    if (L.beard){
      ctx.beginPath();
      ctx.ellipse(f[0] * 2, 4.5, 4.5, 3.4, 0, 0, TAU);
      ctx.fillStyle = L.hair; ctx.fill();
    }
    if (L.elder){
      ctx.strokeStyle = L.hair; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-5, -1); ctx.quadraticCurveTo(-3, 1.5, -1.5, 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, -1); ctx.quadraticCurveTo(3, 1.5, 1.5, 1); ctx.stroke();
    }
    const ex = Math.cos(Math.atan2(f[1] * 0.5, f[0])) * 1.4;
    eye(ctx, -1.8 + ex, 0.6, 1.3);
    eye(ctx, 2.2 + ex, 0.7, 1.3);
    ctx.fillStyle = 'rgba(200,140,110,0.35)';
    ctx.beginPath(); ctx.arc(-3.4, 3, 1.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(4.4, 2.8, 1.3, 0, TAU); ctx.fill();
    ctx.restore();

    // cane for elder
    if (L.cane){
      const cx = f[0] * 12 + s[0] * 6;
      limb(ctx, cx, -8, cx + 2, 2, 1.6, 1.4, '#6b5a44');
    }

    ctx.restore(); // torso pivot

    // talk bubble
    if (n.talkT > 0){
      ctx.save();
      ctx.translate(0, -52);
      const a = clamp(n.talkT, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = PAL.panel;
      ctx.beginPath(); ctx.roundRect(-7, -12, 14, 14, 5); ctx.fill();
      ctx.fillStyle = PAL.text;
      ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('…', 0, -1);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  },

  _drawDog(ctx, dog, t){
    const [px, py] = proj(dog.x, dog.y);
    ctx.save();
    ctx.translate(px, py);
    const sleeping = dog.state === 'sleep';
    const [fw, fh] = dirProj(Math.cos(dog.heading || 0), Math.sin(dog.heading || 0));
    const fm = Math.hypot(fw, fh) || 1;
    const f = [fw / fm, fh / fm];
    const fa = Math.atan2(f[1] * 0.6, f[0]);

    if (sleeping){
      // curled up
      ctx.save();
      ctx.rotate(fa);
      ctx.beginPath(); ctx.ellipse(0, -7, 14, 9, 0, 0, TAU);
      ctx.fillStyle = '#9a7a5a'; ctx.fill();
      ctx.strokeStyle = 'rgba(50,40,30,0.7)'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(8, -6, 6.5, 5.5, 0, 0, TAU);
      ctx.fillStyle = '#a8886a'; ctx.fill(); ctx.stroke();
      // ear flop
      ctx.beginPath(); ctx.ellipse(9, -9, 3.4, 2.6, 0.5, 0, TAU);
      ctx.fillStyle = '#7a5c40'; ctx.fill();
      // closed eye
      ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(9, -6); ctx.quadraticCurveTo(10.5, -5, 12, -6); ctx.stroke();
      // tail wrap
      ctx.strokeStyle = '#9a7a5a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -6, 12, 2.6, 4.6); ctx.stroke();
      // Zzz
      if (Math.sin(t * 1.4) > 0.9) Particles.zzz(px + 14, py - 22);
      ctx.restore();
      ctx.restore();
      return;
    }

    const ph = dog.walkPh || 0;
    const run = dog.state === 'chase';
    ctx.save();
    ctx.rotate(fa);
    const bodyY = -9;
    // legs
    for (const side of [-1, 1]){
      for (const front of [1, -1]){
        const off = (side > 0 ? 0 : Math.PI) + (front > 0 ? 0 : Math.PI * 0.5);
        const sw = Math.sin(ph + off) * (run ? 5.5 : 4);
        const hx = front * 7 + (side > 0 ? 2 : -2), hy = bodyY + (side > 0 ? 3 : -1);
        const foot = [hx + sw, 0];
        const knee = ik2(hx, hy, foot[0], foot[1], 6, 6, front * 0.9);
        limb(ctx, hx, hy, knee[0], knee[1], 2.6, 2, side > 0 ? '#8a6a4a' : '#7a5c40', 'rgba(40,32,24,0.6)');
        limb(ctx, knee[0], knee[1], foot[0], foot[1], 2, 1.7, side > 0 ? '#8a6a4a' : '#7a5c40', 'rgba(40,32,24,0.6)');
      }
    }
    // body
    ctx.beginPath(); ctx.ellipse(0, bodyY, 13, 7.5, 0, 0, TAU);
    ctx.fillStyle = '#9a7a5a'; ctx.fill();
    ctx.strokeStyle = 'rgba(50,40,30,0.7)'; ctx.lineWidth = 1.3; ctx.stroke();
    // white chest patch
    ctx.beginPath(); ctx.ellipse(8, bodyY + 2, 5, 4, 0, 0, TAU);
    ctx.fillStyle = '#e8e0d4'; ctx.fill();
    // tail wag
    const tw = Math.sin(t * (run ? 18 : 7)) * 0.5;
    ctx.strokeStyle = '#9a7a5a'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, bodyY - 1);
    ctx.quadraticCurveTo(-18, bodyY - 6 + tw * 6, -21, bodyY - 10 + tw * 8);
    ctx.stroke();
    // head
    ctx.beginPath(); ctx.ellipse(13, bodyY - 3, 7, 6, 0, 0, TAU);
    ctx.fillStyle = '#a8886a'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(18, bodyY - 1.5, 4.4, 3.4, 0, 0, TAU);
    ctx.fillStyle = '#b8987a'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(21.5, bodyY - 2, 1.7, 0, TAU); ctx.fillStyle = '#2e2620'; ctx.fill();
    // ears
    ctx.beginPath(); ctx.ellipse(11, bodyY - 8, 3.2, 4.4, -0.4, 0, TAU);
    ctx.fillStyle = '#7a5c40'; ctx.fill(); ctx.stroke();
    // eye
    eye(ctx, 14.5, bodyY - 4, 1.5, '#2e2620');
    ctx.restore();
    ctx.restore();
  },
};
