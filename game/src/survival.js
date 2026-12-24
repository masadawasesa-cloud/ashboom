// ASHBOOM — survival meters, inventory counters, collapse/death, save & load.

import { CFG, clamp } from './config.js';
import { Time } from './daynight.js';
import { Player } from './player.js';

export const Surv = {
  hunger: 84, thirst: 80, fatigue: 46, seed: 100,
  marks: 12, cherries: 3, rawMeat: 0, cookedMeat: 0,
  rawFish: 0, cookedFish: 0, bones: 0,
  events: [],           // {msg} toasts
  dead: false, collapseNext: false,

  reset(){
    this.hunger = 84; this.thirst = 80; this.fatigue = 46; this.seed = 100;
    this.marks = 12; this.cherries = 3; this.rawMeat = 0; this.cookedMeat = 0;
    this.rawFish = 0; this.cookedFish = 0; this.bones = 0;
    this.events = []; this.dead = false;
  },
  toast(msg){ this.events.push({ msg, t: 4 }); },

  update(dt, night){
    const M = CFG.METERS;
    this.hunger = clamp(this.hunger - M.hunger * dt, 0, 100);
    this.thirst = clamp(this.thirst - M.thirst * dt, 0, 100);
    this.fatigue = clamp(this.fatigue + (M.fatigue + (night ? M.fatigueNight : 0)) * dt, 0, 100);

    let dmg = 0;
    if (this.hunger <= 0) dmg += M.starveHp * dt;
    if (this.thirst <= 0) dmg += M.dehydrateHp * dt;
    if (dmg > 0) Player.hp = Math.max(0, Player.hp - dmg);

    // events cleanup
    for (let i = this.events.length - 1; i >= 0; i--){
      this.events[i].t -= dt;
      if (this.events[i].t <= 0) this.events.splice(i, 1);
    }

    if (this.fatigue >= 100 && !this.collapseNext){
      this.collapseNext = true;
      this.toast('You collapse from exhaustion…');
      return 'collapse';
    }
    if (this.fatigue < 95) this.collapseNext = false;
    if (Player.hp <= 0 && !this.dead){
      this.dead = true;
      return 'death';
    }
    if (this.seed <= 0 && !this.dead){
      this.dead = true;
      return 'seedloss';
    }
    return null;
  },

  eat(cherry = false){
    const F = CFG.FOOD;
    if (cherry){
      if (this.cherries <= 0){ this.toast('No cherries left.'); return false; }
      this.cherries--;
      this.hunger = clamp(this.hunger + F.cherry.h, 0, 100);
      this.thirst = clamp(this.thirst + F.cherry.t, 0, 100);
      Player.hp = clamp(Player.hp + F.cherry.hp, 0, 100);
      this.toast('Ate a cherry. +hunger');
      return true;
    }
    return false;
  },
  eatBest(){
    if (this.cookedMeat > 0){
      this.cookedMeat--;
      this.hunger = clamp(this.hunger + CFG.FOOD.cookedMeat.h, 0, 100);
      Player.hp = clamp(Player.hp + CFG.FOOD.cookedMeat.hp, 0, 100);
      this.toast('Ate cooked meat.'); return true;
    }
    if (this.cookedFish > 0){
      this.cookedFish--;
      this.hunger = clamp(this.hunger + CFG.FOOD.cookedFish.h, 0, 100);
      Player.hp = clamp(Player.hp + CFG.FOOD.cookedFish.hp, 0, 100);
      this.toast('Ate cooked fish.'); return true;
    }
    if (this.rawMeat > 0){
      this.rawMeat--;
      this.hunger = clamp(this.hunger + CFG.FOOD.rawMeat.h, 0, 100);
      this.fatigue = clamp(this.fatigue + CFG.FOOD.rawMeat.f, 0, 100);
      this.toast('Raw meat… not great.'); return true;
    }
    if (this.cherries > 0) return this.eat(true);
    this.toast('Nothing edible.');
    return false;
  },
  drink(){
    this.thirst = clamp(this.thirst + 40, 0, 100);
    this.toast('Drank fresh water.');
  },
  cook(rawKind){
    if (rawKind === 'meat' && this.rawMeat > 0){ this.rawMeat--; this.cookedMeat++; this.toast('Cooked meat.'); return true; }
    if (rawKind === 'fish' && this.rawFish > 0){ this.rawFish--; this.cookedFish++; this.toast('Cooked fish.'); return true; }
    this.toast('Nothing raw to cook.');
    return false;
  },

  afterSleep(){
    this.fatigue = 18;              // rested — but not instantly collapsing again
    this.hunger = clamp(this.hunger - 8, 0, 100);
    this.thirst = clamp(this.thirst - 10, 0, 100);
    Player.hp = clamp(Player.hp + 30, 0, 100);
  },

  save(world, boma){
    try {
      const data = {
        v: 1, t: Time.t, day: Time.day,
        px: Player.x, py: Player.y, hp: Player.hp,
        bx: boma.x, by: boma.y, bh: boma.heading, oil: boma.oil,
        s: { h: this.hunger, th: this.thirst, f: this.fatigue, sd: this.seed,
             m: this.marks, c: this.cherries, rm: this.rawMeat, cm: this.cookedMeat,
             rf: this.rawFish, cf: this.cookedFish, bn: this.bones },
        berries: world.bushes.map(b => b.ready ? 1 : 0),
      };
      localStorage.setItem(CFG.SAVE_KEY, JSON.stringify(data));
      return true;
    } catch { return false; }
  },
  load(world, boma){
    try {
      const raw = localStorage.getItem(CFG.SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (d.v !== 1) return false;
      Time.t = d.t; Time.day = d.day;
      Player.x = d.px; Player.y = d.py; Player.hp = d.hp;
      boma.x = d.bx; boma.y = d.by; boma.heading = d.bh; boma.oil = d.oil;
      Object.assign(this, {
        hunger: d.s.h, thirst: d.s.th, fatigue: d.s.f, seed: d.s.sd,
        marks: d.s.m, cherries: d.s.c, rawMeat: d.s.rm, cookedMeat: d.s.cm,
        rawFish: d.s.rf, cookedFish: d.s.cf, bones: d.s.bn,
      });
      if (d.berries && d.berries.length === world.bushes.length)
        world.bushes.forEach((b, i) => b.ready = !!d.berries[i]);
      this.dead = false;
      return true;
    } catch { return false; }
  },
  hasSave(){
    try { return !!localStorage.getItem(CFG.SAVE_KEY); } catch { return false; }
  },
  regrowBerries(){
    for (const b of worldBushes()) b.ready = true;
  },
};

let _worldRef = null;
export function bindWorld(w){ _worldRef = w; Surv.regrow = () => { for (const b of w.bushes) b.ready = true; }; }
function worldBushes(){ return _worldRef ? _worldRef.bushes : []; }
