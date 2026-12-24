// ASHBOOM — day/night cycle: 720 s loop (dawn 60, day 420, dusk 60, night 180).

import { CFG, lerp } from './config.js';

export const Time = {
  t: 180,          // start mid-morning of day 1
  day: 1,

  update(dt){
    this.t += dt;
    if (this.t >= CFG.CYCLE){
      this.t -= CFG.CYCLE;
      this.day++;
      return 'dawn';   // caller regrows berries, resets spawns
    }
    return null;
  },
  phase(){
    const t = this.t;
    if (t < CFG.T_DAWN + 60) return 'dawn';
    if (t < CFG.T_DUSK) return 'day';
    if (t < CFG.T_NIGHT) return 'dusk';
    return 'night';
  },
  isNight(){ return this.t >= CFG.T_NIGHT || this.t < CFG.T_DAWN + 60; },
  isDay(){ return this.t >= CFG.T_DAY && this.t < CFG.T_DUSK; },

  /** ambient brightness: 1 = full day, 0.22 = deep night */
  light(){
    const t = this.t;
    if (t >= CFG.T_DAY && t < CFG.T_DUSK) return 1;
    if (t >= CFG.T_DUSK && t < CFG.T_NIGHT)
      return lerp(1, 0.22, (t - CFG.T_DUSK) / (CFG.T_NIGHT - CFG.T_DUSK));
    if (t >= CFG.T_NIGHT) return 0.22;
    return lerp(0.22, 1, t / (CFG.T_DAWN + 60));
  },
  darkness(){ return 1 - this.light(); },

  /** seconds until the named phase boundary */
  secsToNight(){
    if (this.isNight()) return 0;
    if (this.t < CFG.T_DUSK) return CFG.T_DUSK - this.t;
    return CFG.T_NIGHT - this.t;
  },
  secsToDawn(){
    if (!this.isNight()) return 0;
    return CFG.CYCLE - this.t;
  },
  label(){
    return { dawn:'Dawn', day:'Day', dusk:'Dusk', night:'Night' }[this.phase()];
  },
  clockStr(){
    const s = Math.floor(this.t % 60), m = Math.floor(this.t / 60) % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  },
  /** jump to the next dawn (sleep) — returns true if a new day began */
  sleepToDawn(){
    const wasNight = this.isNight();
    if (this.t < CFG.T_NIGHT) this.t = CFG.CYCLE;      // day/dusk -> end of cycle -> dawn
    else this.t = CFG.CYCLE;                            // night -> dawn
    // trigger update normalization
    this.t -= CFG.CYCLE; this.t = 0; this.day++;
    return true;
  },
};
