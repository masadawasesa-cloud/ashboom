// ASHBOOM — HUD & screens: bars, seed vitality, objective, day dial, dialogue, title, pause, stats.

import { CFG, PAL, clamp, TAU } from './config.js';
import { Time } from './daynight.js';

export const HUD = {
  prompt: null,          // {key, text}
  dialogue: null,        // {name, line, t}
  toasts: [],
  fade: 0,               // 0..1 black overlay
  title: true,
  paused: false,
  ending: null,          // {t, phase}
  stats: null,

  toast(msg){ this.toasts.push({ msg, t: 3.4 }); if (this.toasts.length > 4) this.toasts.shift(); },
  say(name, line){ this.dialogue = { name, line, t: 5.5 }; },

  update(dt){
    if (this.dialogue){ this.dialogue.t -= dt; if (this.dialogue.t <= 0) this.dialogue = null; }
    for (let i = this.toasts.length - 1; i >= 0; i--){
      this.toasts[i].t -= dt;
      if (this.toasts[i].t <= 0) this.toasts.splice(i, 1);
    }
  },

  draw(ctx, w, h, G){
    const { player, surv, boma, view } = G;

    if (this.title){ this._title(ctx, w, h); return; }

    ctx.save();
    // ---------- top-left: vitals ----------
    const bars = [
      ['HP', player.hp, 100, PAL.hp],
      ['Food', surv.hunger, 100, PAL.hunger],
      ['Water', surv.thirst, 100, PAL.thirst],
      ['Rest', 100 - surv.fatigue, 100, PAL.fatigue],
    ];
    let y = 14;
    for (const [label, val, max, col] of bars){
      this._pill(ctx, 14, y, 150, 14, val / max, col, `${label} ${Math.ceil(val)}`);
      y += 19;
    }

    // ---------- top-center: seed vitality ----------
    const seedW = 210;
    const sx = w / 2 - seedW / 2;
    ctx.fillStyle = PAL.panel;
    ctx.beginPath(); ctx.roundRect(sx, 10, seedW, 24, 12); ctx.fill();
    // leaf icon
    ctx.save();
    ctx.translate(sx + 15, 22);
    ctx.rotate(-0.6);
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 3.6, 0, 0, TAU);
    ctx.fillStyle = surv.seed > 30 ? PAL.leaf : PAL.hp; ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,16,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.strokeStyle = 'rgba(20,30,16,0.5)'; ctx.stroke();
    ctx.restore();
    const barX = sx + 28, barW = seedW - 40;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.roundRect(barX, 17, barW, 10, 5); ctx.fill();
    ctx.fillStyle = surv.seed > 30 ? PAL.leaf : PAL.hp;
    ctx.beginPath(); ctx.roundRect(barX, 17, barW * clamp(surv.seed / 100, 0, 1), 10, 5); ctx.fill();
    ctx.fillStyle = PAL.text;
    ctx.font = '600 10px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`Seed Vitality ${Math.ceil(surv.seed)}`, w / 2, 44);

    // ---------- top-right: objective + day dial ----------
    this._objective(ctx, w, h, G);
    this._dial(ctx, w - 58, 98, 34, G);

    // ---------- bottom-left: inventory ----------
    this._inventory(ctx, 14, h - 66, surv, boma);

    // ---------- bottom-right: weapon + roll ----------
    this._weapon(ctx, w, h, player);

    // ---------- prompts ----------
    if (this.prompt && !this.dialogue){
      const tw = ctx.measureText(this.prompt.text).width;
      ctx.font = '600 13px system-ui';
      const tw2 = ctx.measureText(this.prompt.text).width;
      const pw = tw2 + 54;
      const px = w / 2 - pw / 2, py = h - 96;
      ctx.fillStyle = PAL.panel;
      ctx.beginPath(); ctx.roundRect(px, py, pw, 28, 8); ctx.fill();
      ctx.fillStyle = PAL.lamp;
      ctx.beginPath(); ctx.roundRect(px + 8, py + 5, 22, 18, 5); ctx.fill();
      ctx.fillStyle = '#241c12';
      ctx.font = '700 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(this.prompt.key, px + 19, py + 18);
      ctx.fillStyle = PAL.text; ctx.font = '600 13px system-ui'; ctx.textAlign = 'left';
      ctx.fillText(this.prompt.text, px + 38, py + 19);
    }

    // ---------- dialogue ----------
    if (this.dialogue) this._dialogue(ctx, w, h);

    // ---------- toasts ----------
    let ty = h - 150;
    ctx.textAlign = 'left';
    for (let i = this.toasts.length - 1; i >= 0; i--){
      const t = this.toasts[i];
      const a = clamp(t.t, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '600 13px system-ui';
      const tw = ctx.measureText(t.msg).width;
      ctx.fillStyle = PAL.panel;
      ctx.beginPath(); ctx.roundRect(14, ty, tw + 20, 24, 7); ctx.fill();
      ctx.fillStyle = PAL.text;
      ctx.fillText(t.msg, 24, ty + 16);
      ctx.globalAlpha = 1;
      ty -= 30;
    }

    // ---------- low-vitality vignettes ----------
    if (player.hurtT > 0 || player.hp < 30){
      const a = player.hurtT > 0 ? player.hurtT * 1.4 : 0.24 + Math.sin(performance.now() / 300) * 0.08;
      const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
      g.addColorStop(0, 'rgba(160,30,20,0)');
      g.addColorStop(1, `rgba(150,24,16,${clamp(a, 0, 0.6)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (surv.hunger <= 0 || surv.thirst <= 0){
      const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.34, w / 2, h / 2, h * 0.8);
      g.addColorStop(0, 'rgba(120,80,20,0)');
      g.addColorStop(1, 'rgba(140,90,20,0.3)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }

    if (this.paused) this._pause(ctx, w, h);
    if (this.ending) this._ending(ctx, w, h);
    if (this.stats) this._stats(ctx, w, h);

    // fade (sleep/death)
    if (this.fade > 0){
      ctx.fillStyle = `rgba(8,8,12,${clamp(this.fade, 0, 1)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  },

  _pill(ctx, x, y, w, h, frac, col, label){
    ctx.fillStyle = PAL.panel;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, (h - 4) / 2); ctx.fill();
    ctx.fillStyle = 'rgba(16,14,12,0.9)';
    ctx.font = '700 9.5px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 8, y + h - 4.4);
  },

  _objective(ctx, w, h, G){
    const { surv, player } = G;
    const goal = G.world.worldroot;
    const p = G.world.pathToGoal(player.x, player.y);
    const line = `Plant the last seed at the Worldroot`;
    const sub = `${p.path} paces · ${p.straight < 6 ? 'you are here' : 'east'}`;
    ctx.textAlign = 'right';
    ctx.font = '700 13px system-ui';
    const tw = Math.max(ctx.measureText(line).width, 130);
    ctx.fillStyle = PAL.panel;
    ctx.beginPath(); ctx.roundRect(w - tw - 26, 12, tw + 14, 40, 8); ctx.fill();
    ctx.fillStyle = PAL.seed;
    ctx.fillText(line, w - 19, 29);
    ctx.font = '500 11px system-ui';
    ctx.fillStyle = PAL.textDim;
    ctx.fillText(sub, w - 19, 45);
    ctx.textAlign = 'left';
  },

  _dial(ctx, cx, cy, r, G){
    const t = Time.t / CFG.CYCLE;
    ctx.save();
    ctx.fillStyle = PAL.panel;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    // arc
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, r - 6, -Math.PI / 2, -Math.PI / 2 + TAU); ctx.stroke();
    const night = Time.isNight();
    ctx.strokeStyle = night ? '#7d8fc0' : PAL.lamp;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, -Math.PI / 2, -Math.PI / 2 + TAU * t);
    ctx.stroke();
    // sun/moon
    const a = -Math.PI / 2 + TAU * t;
    const ix = cx + Math.cos(a) * (r - 12), iy = cy + Math.sin(a) * (r - 12);
    ctx.beginPath(); ctx.arc(ix, iy, 5, 0, TAU);
    ctx.fillStyle = night ? '#cdd6f0' : '#ffd98a'; ctx.fill();
    if (night){
      ctx.beginPath(); ctx.arc(ix + 2, iy - 1.4, 4.2, 0, TAU);
      ctx.fillStyle = '#2a2f45'; ctx.fill();
    }
    // center label
    ctx.fillStyle = PAL.text;
    ctx.font = '700 10px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`Day ${Time.day}`, cx, cy - 2);
    ctx.font = '600 8.5px system-ui';
    ctx.fillStyle = PAL.textDim;
    ctx.fillText(Time.label(), cx, cy + 10);
    // warning
    if (!night && Time.t > CFG.T_DUSK - 0 && Time.phase() === 'dusk'){
      ctx.fillStyle = PAL.hp;
      ctx.font = '700 9px system-ui';
      ctx.fillText(`Night in ${Math.ceil(Time.secsToNight())}s`, cx, cy + r + 12);
    } else if (night){
      ctx.fillStyle = '#9fb0e0';
      ctx.font = '700 9px system-ui';
      ctx.fillText(`Dawn in ${Math.ceil(Time.secsToDawn() / 60)}m`, cx, cy + r + 12);
    }
    ctx.restore();
  },

  _inventory(ctx, x, y, surv, boma){
    ctx.fillStyle = PAL.panel;
    ctx.beginPath(); ctx.roundRect(x, y, 208, 54, 9); ctx.fill();
    ctx.font = '600 11px system-ui'; ctx.textAlign = 'left';
    const items = [
      ['🍒', `${surv.cherries}`], ['🍖', `${surv.rawMeat + surv.cookedMeat}`],
      ['🐟', `${surv.rawFish + surv.cookedFish}`], ['🪙', `${surv.marks}`],
      ['🦴', `${surv.bones}`],
    ];
    let ix = x + 10;
    for (const [ic, n] of items){
      ctx.font = '14px system-ui';
      ctx.fillText(ic, ix, y + 24);
      ctx.font = '700 11px system-ui';
      ctx.fillStyle = PAL.text;
      ctx.fillText(n, ix + 17, y + 23);
      ix += 42;
    }
    // lamp oil
    ctx.font = '600 10px system-ui';
    ctx.fillStyle = PAL.textDim;
    ctx.fillText(`Boma lamp`, x + 10, y + 44);
    const frac = boma.oil / CFG.BOMA.oilMax;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(x + 84, y + 35, 112, 9, 4); ctx.fill();
    ctx.fillStyle = boma.lampOn && boma.oil > 0 ? PAL.lamp : '#666';
    ctx.beginPath(); ctx.roundRect(x + 84, y + 35, 112 * frac, 9, 4); ctx.fill();
    ctx.fillStyle = 'rgba(20,16,10,0.9)';
    ctx.font = '700 8px system-ui';
    ctx.fillText(`${Math.ceil(boma.oil)}/${CFG.BOMA.oilMax}`, x + 88, y + 43);
  },

  _weapon(ctx, w, h, player){
    ctx.fillStyle = PAL.panel;
    ctx.beginPath(); ctx.roundRect(w - 150, h - 56, 136, 42, 9); ctx.fill();
    ctx.font = '600 11px system-ui'; ctx.textAlign = 'left';
    ctx.fillStyle = PAL.text;
    ctx.fillText('Spear', w - 138, h - 38);
    // cooldown pip
    const frac = 1 - clamp(player.atkCD / CFG.PLAYER.spearCD, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(w - 138, h - 30, 74, 7, 3); ctx.fill();
    ctx.fillStyle = PAL.lamp;
    ctx.beginPath(); ctx.roundRect(w - 138, h - 30, 74 * frac, 7, 3); ctx.fill();
    const rollFrac = 1 - clamp(player.rollCD / CFG.PLAYER.rollCD, 0, 1);
    ctx.font = '700 9px system-ui';
    ctx.fillStyle = rollFrac >= 1 ? PAL.leaf : PAL.textDim;
    ctx.fillText(rollFrac >= 1 ? 'ROLL ready' : 'roll…', w - 56, h - 24);
  },

  _dialogue(ctx, w, h){
    const d = this.dialogue;
    const a = clamp(d.t * 2, 0, 1);
    ctx.globalAlpha = a;
    const bw = Math.min(560, w - 80), bx = w / 2 - bw / 2, by = h - 168;
    ctx.fillStyle = 'rgba(18,16,14,0.92)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 74, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,71,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 74, 12); ctx.stroke();
    ctx.fillStyle = PAL.lamp;
    ctx.font = '700 13px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(d.name, bx + 18, by + 24);
    ctx.fillStyle = PAL.text;
    ctx.font = '500 13.5px system-ui';
    this._wrap(ctx, d.line, bx + 18, by + 44, bw - 36, 17);
    ctx.globalAlpha = 1;
  },

  _wrap(ctx, text, x, y, maxW, lh){
    const words = text.split(' ');
    let line = '', yy = y;
    for (const wd of words){
      const test = line ? line + ' ' + wd : wd;
      if (ctx.measureText(test).width > maxW && line){
        ctx.fillText(line, x, yy); line = wd; yy += lh;
      } else line = test;
    }
    ctx.fillText(line, x, yy);
  },

  _title(ctx, w, h){
    // world already rendered behind; darken
    ctx.fillStyle = 'rgba(10,10,14,0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    // logo
    ctx.save();
    ctx.translate(w / 2, h * 0.34);
    ctx.font = '800 74px Georgia, serif';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText('ASHBOOM', 4, 6);
    ctx.fillStyle = '#e8ddc8';
    ctx.fillText('ASHBOOM', 0, 0);
    ctx.strokeStyle = 'rgba(255,179,71,0.85)'; ctx.lineWidth = 1.4;
    ctx.strokeText('ASHBOOM', 0, 0);
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillStyle = PAL.seed;
    ctx.fillText('— The Last Seed —', 0, 42);
    ctx.restore();

    ctx.font = '600 15px system-ui';
    ctx.fillStyle = PAL.text;
    const has = (() => { try { return !!localStorage.getItem(CFG.SAVE_KEY); } catch { return false; } })();
    const blink = Math.sin(performance.now() / 420) > -0.2;
    if (blink){
      ctx.fillStyle = PAL.lamp;
      ctx.fillText(has ? 'Press Enter (or click) — Continue' : 'Press Enter (or click) — Begin', w / 2, h * 0.6);
      if (has){
        ctx.fillStyle = PAL.textDim;
        ctx.font = '500 13px system-ui';
        ctx.fillText('N = New Journey', w / 2, h * 0.6 + 26);
      }
    }
    ctx.font = '500 12.5px system-ui';
    ctx.fillStyle = PAL.textDim;
    ctx.fillText('WASD move · Mouse aim · LMB spear · Space roll · E interact · B Boma rests · F eat · M map', w / 2, h - 44);
    ctx.fillText('Survive the night. Cross the fading wilds. Plant the world’s last seed.', w / 2, h - 24);
    ctx.textAlign = 'left';
  },

  _pause(ctx, w, h){
    ctx.fillStyle = 'rgba(8,8,12,0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = '800 34px Georgia, serif';
    ctx.fillStyle = PAL.text;
    ctx.fillText('Paused', w / 2, h * 0.34);
    ctx.font = '500 14px system-ui';
    ctx.fillStyle = PAL.textDim;
    const lines = [
      'WASD move · Mouse aim · LMB spear · Space roll',
      'E interact / mount / climb · B Boma rests · F eat · C cook at fire',
      'Esc resume · sleeping at the canopy or an inn saves your journey',
    ];
    lines.forEach((l, i) => ctx.fillText(l, w / 2, h * 0.44 + i * 24));
    ctx.fillStyle = PAL.lamp;
    ctx.font = '600 14px system-ui';
    ctx.fillText('Esc — resume', w / 2, h * 0.66);
    ctx.textAlign = 'left';
  },

  _ending(ctx, w, h){
    const e = this.ending;
    // bloom wash handled in main; here: caption
    ctx.textAlign = 'center';
    if (e.t > 2.5){
      ctx.font = 'italic 30px Georgia, serif';
      ctx.fillStyle = `rgba(255,240,210,${clamp((e.t - 2.5) / 1.5, 0, 1)})`;
      ctx.fillText('The world remembers.', w / 2, h * 0.44);
    }
    ctx.textAlign = 'left';
  },

  _stats(ctx, w, h){
    const s = this.stats;
    ctx.fillStyle = 'rgba(8,8,12,0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = '800 40px Georgia, serif';
    ctx.fillStyle = s.gameOver ? PAL.hp : PAL.seed;
    ctx.fillText(s.gameOver ? 'The seed crumbles…' : 'The seed is planted.',
                 w / 2, h * 0.26);
    ctx.font = '600 16px system-ui';
    ctx.fillStyle = PAL.text;
    const rows = [
      `Days survived — ${s.days}`,
      `Blighted defeated — ${s.kills}`,
      `Fish caught — ${s.fish}`,
      `Cherries eaten — ${s.cherries}`,
      `Distance travelled — ${s.dist} paces`,
      `Side quests — ${s.quests} / 3`,
    ];
    rows.forEach((r, i) => ctx.fillText(r, w / 2, h * 0.38 + i * 30));
    if (Math.sin(performance.now() / 400) > -0.3){
      ctx.fillStyle = PAL.lamp;
      ctx.font = '600 14px system-ui';
      ctx.fillText('Enter — return to title', w / 2, h * 0.78);
    }
    ctx.textAlign = 'left';
  },
};
