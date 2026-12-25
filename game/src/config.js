// ASHBOOM — global configuration: tuning constants (GDD §17-D), palette, RNG helpers.

export const PAL = {
  ash:'#8f8a7f', ashDark:'#7c776b', ashLight:'#9e988c',
  grass:'#9e987f', grassDark:'#8a836a',
  road:'#b6ab93', cobble:'#a29a87', cobbleDark:'#908876',
  dirt:'#958771', shore:'#a89d84',
  water:'#6f7d85', waterDeep:'#5d6a72', waterLight:'#82919a',
  stone:'#8a857c', stoneDark:'#6f6a62', stoneLight:'#a09a90',
  thatch:'#a89a7e', thatchDark:'#8f8268', thatchLight:'#bcb094',
  wood:'#7d6a55', woodDark:'#5f5040', woodLight:'#93806a',
  nightTint:'rgba(22,26,40,1)', duskTint:'rgba(255,150,70,1)',
  lamp:'#ffb347', lampHot:'#ffe3b0', forge:'#ff8c3a',
  seed:'#ffd98a', bloom:'#7fb069',
  ember:'#e05b3a', outline:'rgba(26,22,18,0.55)', outlineSoft:'rgba(26,22,18,0.3)',
  cloak:'#6b7163', cloakDark:'#565b4f', skin:'#e8c39a', skinDark:'#d1a87f',
  hair:'#6b4a33', boots:'#4d4238',
  text:'#ece7dd', textDim:'#b7b1a6', panel:'rgba(22,20,17,0.84)',
  hp:'#d05a4e', hunger:'#e0a24b', thirst:'#6fa8c9', fatigue:'#9a7fc0', leaf:'#8fbf6f',
  wolfFur:'#33343d', wolfDark:'#23242b', wolfLight:'#4a4b56', wolfEye:'#e8f2ff',
  mothWing:'#8a8177', mothEye:'#ffb347',
  crawlerShell:'#9a8f80', crawlerDark:'#6e645a',
};

// Visual discipline tokens (ART-BIBLE v2) — import these, never hardcode.
export const STYLE = {
  light: 'TL',              // light comes from top-left, everywhere
  shadow: [3, 2],           // contact-shadow offset (dx, dy) in px
  shadowA: 0.30,            // contact-shadow alpha
  lineDetail: 1,            // interior detail strokes
  lineSil: 2,               // silhouette strokes
};

export const CFG = {
  TILE_W:64, TILE_H:32,
  WORLD_W:192, WORLD_H:144,
  // 720 s cycle: dawn 0-60, day 60-480, dusk 480-540, night 540-720
  CYCLE:720, T_DAWN:0, T_DAY:60, T_DUSK:480, T_NIGHT:540,
  PLAYER:{ hp:100, speed:3.2, rollDist:1.4, rollIF:0.35, rollCD:0.9,
           spearDmg:25, spearRange:1.7, spearCD:0.45, radius:0.34, turnLerp:14 },
  BOMA:{ ride:6.0, lampR:4.5, oilNight:0.8/60, oilDay:0.2/60, oilMax:20,
         climbS:1.2, sitAfter:30, lieAfter:60, radius:0.95, followAt:9, followSpd:4.4 },
  METERS:{ hunger:4/60, thirst:5.5/60, fatigue:4/60, fatigueNight:2/60,
           starveHp:2/60, dehydrateHp:3/60, seedDawn:3, seedDeath:10, collapseSeed:5 },
  FOOD:{ cherry:{h:12,t:3,hp:2}, rawMeat:{h:15,f:8}, cookedMeat:{h:30,hp:8},
         rawFish:{h:10,f:6}, cookedFish:{h:25,hp:6} },
  SPAWN:{ wolfBase:2, wolfPerNight:1, wolfCap:6, wolfDmg:10, wolfHP:40, wolfSpd:4.2 },
  SAFE:{ villageR:15, roadLanternR:3.5 },
  SAVE_KEY:'ashboom.v1',
};

export function mulberry32(a){
  return function(){
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function hash2(x, y){
  let h = (x | 0) * 374761393 + (y | 0) * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
// smooth value noise for organic patches
export function vnoise(x, y){
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp  = (a, b, t) => a + (b - a) * t;
export const dist  = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const TAU = Math.PI * 2;
