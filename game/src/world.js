// ASHBOOM — world: terrain generation, village layout, props, lights, collision, route.

import { CFG, STYLE, hash2, vnoise, mulberry32, dist } from './config.js';
import { proj } from './iso.js';
import { TEX } from './textures.js';

export const T = { ASH:0, GRASS:1, COBBLE:2, ROAD:3, DIRT:4, SHORE:5, PLANK:6, WATER:7 };
const TK = ['ash','grass','cobble','road','dirt','shore','plank','water'];

export const World = {
  W: CFG.WORLD_W, H: CFG.WORLD_H,
  tiles: null, solid: null,
  buildings: [], props: [], bushes: [], lights: [], spawns: [], crows: [],
  village: { x:24, y:72, r:15 },
  worldroot: { x:170, y:72 },
  tower: { x:114, y:44 },
  lake: { x:92, y:110, rx:16, ry:10 },
  camp: { x:89, y:99 },
  road: [[2,77],[8,75],[14,73],[24,72],[34,70],[44,64],[54,56],[64,57],[74,63],
         [84,72],[94,80],[104,74],[112,52],[118,54],[130,61],[142,67],[154,70],[166,71],[172,72]],
  lamps: [[36,69],[58,55],[84,71],[104,73],[130,60],[154,69]],

  init(seed = 1){
    const { W, H } = this;
    this.tiles = new Uint8Array(W * H);
    this.solid = new Uint8Array(W * H);
    this.buildings = []; this.props = []; this.bushes = [];
    this.lights = []; this.spawns = []; this.crows = [];
    const rnd = mulberry32(seed * 7919 + 13);
    const idx = (x, y) => y * W + x;
    const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    this.inB = inB;

    // ---- base terrain ----
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      let t = T.ASH;
      const n = vnoise(x * 0.07, y * 0.07);
      if (n > 0.56) t = T.GRASS;
      // cherry briar zone
      if (x >= 40 && x <= 72 && y >= 30 && y <= 62) t = T.GRASS;
      this.tiles[idx(x, y)] = t;
    }

    // ---- lake ----
    const { lake } = this;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const nx = (x - lake.x) / lake.rx, ny = (y - lake.y) / lake.ry;
      const d = nx * nx + ny * ny;
      if (d < 0.82) this.tiles[idx(x, y)] = T.WATER;
      else if (d < 1.1) this.tiles[idx(x, y)] = T.SHORE;
    }

    // ---- road ----
    this._roadSegs = [];
    for (let i = 0; i < this.road.length - 1; i++) this._roadSegs.push(this.road[i]);
    const distRoad = (x, y) => {
      let best = 1e9;
      for (let i = 0; i < this.road.length - 1; i++){
        const [ax, ay] = this.road[i], [bx, by] = this.road[i + 1];
        const dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
        best = Math.min(best, dist(x, y, ax + dx * t, ay + dy * t));
      }
      return best;
    };
    this.distRoad = distRoad;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      if (this.tiles[idx(x, y)] !== T.WATER && distRoad(x, y) < 1.3) this.tiles[idx(x, y)] = T.ROAD;
    }

    // ---- village square ----
    const v = this.village;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      if (dist(x, y, v.x, v.y) < 7.5 && this.tiles[idx(x, y)] !== T.WATER)
        this.tiles[idx(x, y)] = T.COBBLE;
    }
    // fields
    for (let y = 81; y <= 86; y++) for (let x = 13; x <= 21; x++)
      if (inB(x, y) && this.tiles[idx(x, y)] !== T.ROAD) this.tiles[idx(x, y)] = T.DIRT;

    // ---- helpers ----
    const setT = (x, y, t) => { if (inB(x, y)) this.tiles[idx(x, y)] = t; };
    const solidRect = (x, y, w, h, s = 1) => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++)
        if (inB(xx, yy)) this.solid[idx(xx, yy)] = s;
    };
    const clearRect = (x, y, w, h, ground = T.ASH) => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++)
        if (inB(xx, yy)){ this.tiles[idx(xx, yy)] = ground; this.solid[idx(xx, yy)] = 0; }
    };

    // ---- buildings ----
    const B = (kind, tx, ty, fw, fh, front) => {
      clearRect(tx, ty, fw, fh, kind === 'stilt' ? T.PLANK : this.tiles[idx(tx, ty)]);
      if (kind !== 'worldroot' && kind !== 'tower') {
        // keep cobble under village houses
      }
      solidRect(tx, ty, fw, fh);
      const vi = kind === 'cottage' ? this.buildings.length % 4 : -1;
      if (vi >= 0) solidRect(vi % 2 === 0 ? tx + fw : tx - 1, ty + fh - 1, 1, 1); // annex footprint
      const tex = TEX.buildings[vi >= 0 ? 'cottage' + vi : kind];
      const b = { kind, tx, ty, fw, fh, tex, front, depth: tx + fw / 2 + ty + fh / 2 };
      // window lights (absolute projected px)
      if (tex.wins) for (const w of tex.wins){
        const [ax, ay] = proj(tx, ty);
        this.lights.push({ ax: ax - tex.offset[0] + w[0], ay: ay - tex.offset[1] + w[1],
                           r: 60, col: '255,190,110', mode: 'night', flicker: 0.06, kind: 'window' });
      }
      if (tex.smoke){
        const [ax, ay] = proj(tx, ty);
        b.smokeAt = [ax - tex.offset[0] + tex.smoke[0], ay - tex.offset[1] + tex.smoke[1]];
      }
      this.buildings.push(b);
      return b;
    };
    const inn      = B('inn',   26, 63, 5, 4, [29, 68]);
    const forge    = B('forge', 16, 64, 4, 3, [18, 68]);
    B('cottage', 13, 69, 3, 3, [15, 73]);   // A
    B('cottage', 15, 76, 3, 3, [16, 75]);   // B
    B('cottage', 26, 77, 3, 3, [27, 76]);   // C
    const stall    = B('stall', 29, 69, 3, 2, [30, 72]);
    B('hut', 124, 66, 3, 3, [125, 70]);     // hermit
    B('tower', 114, 44, 5, 5, [116, 50]);
    B('worldroot', 168, 71, 4, 3, [170, 75]);
    // stilt houses at camp
    const st1 = B('stilt', 86, 101, 3, 3, [88, 104]);
    const st2 = B('stilt', 93, 100, 3, 3, [94, 103]);
    st1.depth = 86 + 1.5 + 101 + 1.5; st2.depth = 93 + 1.5 + 100 + 1.5;

    // dock planks into the lake
    for (let y = 99; y <= 104; y++){ setT(89, y, T.PLANK); this.solid[idx(89, y)] = 0; }
    for (let y = 100; y <= 103; y++){ setT(90, y, T.PLANK); this.solid[idx(90, y)] = 0; }

    // ---- static lights (non-window) ----
    const L = (tx, ty, z, r, col, mode, flicker = 0.1, kind = 'lamp') => {
      const [ax, ay] = proj(tx, ty);
      this.lights.push({ ax, ay: ay - z, r: r * 32, col, mode, flicker, kind, tx, ty });
    };
    L(18, 68, 30, 4.6, '255,140,60', 'always', 0.22, 'forge');   // furnace
    L(26, 74, 10, 3.6, '255,150,70', 'always', 0.3, 'fire');     // village campfire
    L(89, 98, 8, 3.4, '255,150,70', 'always', 0.3, 'fire');      // camp fire
    L(30, 71, 26, 3.0, '255,180,100', 'night', 0.1, 'stall');
    L(170, 73, 24, 3.6, '255,217,138', 'always', 0.12, 'seed');  // Worldroot hollow
    for (const [lx, ly] of this.lamps){
      this.props.push({ kind: 'lamp', tx: lx, ty: ly, sp: TEX.props.lampOff(), depth: lx + ly + 0.5, lamp: true });
      this.solid[idx(lx, ly)] = 1;
      L(lx, ly, 58, 4.2, '255,179,71', 'night', 0.16, 'roadlamp');
    }

    // ---- props: trees, rocks, bushes, fences, clutter ----
    const reserved = (x, y) => {
      if (dist(x, y, v.x, v.y) < 11) return true;
      if (distRoad(x, y) < 2.4) return true;
      const nx = (x - lake.x) / (lake.rx + 3), ny = (y - lake.y) / (lake.ry + 3);
      if (nx * nx + ny * ny < 1.2) return true;
      if (dist(x, y, this.worldroot.x, this.worldroot.y) < 14) return true;
      if (dist(x, y, this.tower.x + 2, this.tower.y + 2) < 9) return true;
      if (dist(x, y, 89, 100) < 7) return true;                 // camp
      if (x >= 12 && x <= 22 && y >= 80 && y <= 87) return true; // fields
      if (x >= 122 && x <= 132 && y >= 64 && y <= 73) return true; // hermit garden
      if (this.buildings.some(b => x >= b.tx - 1 && x < b.tx + b.fw + 1 && y >= b.ty - 1 && y < b.ty + b.fh + 1)) return true;
      return false;
    };
    const addProp = (kind, tx, ty, extra = {}) => {
      if (!inB(tx, ty)) return;
      const vIdx = kind === 'tree' ? (tx * 3 + ty * 7) % 4
                 : kind === 'bush' ? (tx + ty) % 2
                 : kind === 'rock' ? (tx * 5 + ty) % 3 : 0;
      const name = kind === 'tree' ? 'tree' + vIdx
                 : kind === 'bush' ? 'bush' + vIdx
                 : kind === 'rock' ? 'rock' + vIdx : kind;
      const sp = TEX.props[name] ? TEX.props[name]() : null;
      if (!sp) return;
      this.props.push({ kind, tx, ty, sp, depth: tx + ty + 0.5, ...extra });
      if (extra.solid) this.solid[idx(tx, ty)] = 1;
    };

    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++){
      if (reserved(x, y)) continue;
      const dens = vnoise(x * 0.09 + 9, y * 0.09 + 3);
      const h = hash2(x * 13 + 1, y * 17 + 5);
      if (this.tiles[idx(x, y)] === T.WATER || this.tiles[idx(x, y)] === T.SHORE) continue;
      if (dens > 0.565 && h < 0.40){
        const kind = (x > 138 && hash2(x, y + 99) < 0.55) ? 'tree' : 'tree';
        addProp(kind, x, y, { solid: true });
        if (x > 138 && hash2(x, y) < 0.4) this.props[this.props.length - 1].petrified = true;
      } else if (dens > 0.64 && h > 0.885){
        addProp('rock', x, y, { solid: true });
      } else if (this.tiles[idx(x, y)] === T.GRASS && h < 0.014){
        this.bushes.push({ x, y, ready: false, variant: (x + y) % 2 });
      } else if (this.tiles[idx(x, y)] === T.GRASS && dens > 0.45 && h > 0.62 && h < 0.72){
        addProp('tuft' + ((x + y) % 2), x, y, {});
      } else if (this.tiles[idx(x, y)] !== T.WATER && dens > 0.5 && h > 0.955){
        addProp('log', x, y, {});
      } else if (this.tiles[idx(x, y)] !== T.WATER && h > 0.93 && h < 0.955 && distRoad(x, y) < 4.5){
        addProp(h > 0.945 ? 'rock' : 'tuft' + ((x + y) % 2), x, y, {});
      }
    }
    // petrified swap: east side uses pale trees
    for (const p of this.props){
      if (p.kind === 'tree' && p.tx > 138){
        const name = 'petrified' + ((p.tx * 3 + p.ty * 7) % 2);
        if (TEX.props[name]) p.sp = TEX.props[name]();
      }
    }
    // cherry briar bushes (dense, berry-ready at dawn)
    for (let y = 31; y < 62; y++) for (let x = 41; x < 72; x++){
      if (this.tiles[idx(x, y)] === T.GRASS && hash2(x * 3, y * 5) < 0.085 && !this.solid[idx(x, y)]){
        if (!this.bushes.some(b => b.x === x && b.y === y) &&
            !this.buildings.some(b => x >= b.tx && x < b.tx + b.fw && y >= b.ty && y < b.ty + b.fh))
          this.bushes.push({ x, y, ready: false, variant: (x + y) % 2 });
      }
    }
    // bushes near village
    for (const [bx, by] of [[19,61],[31,76],[36,66],[40,58],[12,64],[34,76]])
      this.bushes.push({ x: bx, y: by, ready: false, variant: (bx + by) % 2 });

    // Worldroot grove dressing — the goal must feel attended, not empty
    for (let y = 57; y <= 89; y++) for (let x = 153; x <= 187; x++){
      if (!inB(x, y) || this.solid[idx(x, y)]) continue;
      const t = this.tiles[idx(x, y)];
      if (t === T.WATER) continue;
      const dr = dist(x + 0.5, y + 0.5, this.worldroot.x + 1.5, this.worldroot.y + 1.5);
      if (dr < 4.5 || dr > 13.5) continue;
      const h = hash2(x * 7 + 3, y * 11 + 19);
      if (h < 0.045) addProp('rock', x, y, { solid: true });
      else if (h < 0.07) addProp('log', x, y, {});
      else if (h < 0.115) addProp('tuft' + ((x + y) % 2), x, y, {});
      else if (h < 0.135) addProp('petrified' + ((x + y) % 2), x, y, { solid: true, petrified: true });
    }

    // framing trees near the village
    for (const [tx, ty] of [[10,63],[11,81],[33,63],[36,77],[6,69],[7,79],[37,71],[9,58],[31,58]])
      addProp('tree', tx, ty, { solid: true });

    // reeds along the shore
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      if (this.tiles[idx(x, y)] !== T.SHORE) continue;
      if (hash2(x * 7, y * 11) < 0.4) addProp('reeds', x, y, {});
    }

    // fences around fields + village edge
    for (let x = 13; x <= 21; x++){ addProp('fenceX', x, 80, { solid: false }); }
    for (let y = 80; y <= 86; y++){ addProp('fenceY', 12, y, { solid: false }); }
    for (let x = 13; x <= 20; x++){ addProp('fenceX', x, 86, { solid: false }); }  // close the pen
    for (let y = 82; y <= 86; y++){ addProp('fenceY', 21, y, { solid: false }); }  // entry stays open top

    // village clutter
    addProp('well', 23, 71, { solid: true }); this.solid[idx(23, 71)] = 1;
    addProp('campfire', 26, 74, {});
    addProp('laundry', 21, 78, {});
    addProp('crates', 31, 72, {});
    addProp('barrel', 25, 62, {});
    addProp('barrel', 32, 66, {});
    // extra lived-in detail
    addProp('laundry', 33, 70, {});
    addProp('crates', 19, 75, {});
    addProp('crates', 32, 64, {});
    addProp('barrel', 14, 74, {});
    addProp('barrel', 29, 80, {});
    addProp('bush', 18, 62, {});
    addProp('bush', 34, 74, {});
    addProp('bush', 13, 77, {});
    addProp('bush', 30, 77, {});
    addProp('bush', 24, 64, {});
    addProp('rock', 16, 68, {});
    addProp('rock', 35, 69, {});
    // flower-ish pebbles + a reading of paths: small tufts along the square
    addProp('bush', 28, 71, {});
    addProp('bush', 20, 73, {});
    addProp('campfire', 89, 98, {});
    addProp('boat', 91, 105, {});
    addProp('crates', 85, 99, {});
    addProp('reeds', 84, 103, {}); addProp('reeds', 95, 106, {});
    // hermit clutter
    addProp('barrel', 127, 70, {}); addProp('crates', 123, 70, {});

    // ---- ruins (crow playgrounds) ----
    const ruins = [[60, 90], [100, 36], [140, 84]];
    for (const [rx, ry] of ruins){
      for (let i = 0; i < 7; i++){
        const a = (i / 7) * Math.PI * 2;
        const px = Math.round(rx + Math.cos(a) * 3), py = Math.round(ry + Math.sin(a) * 3);
        if (inB(px, py) && !this.solid[idx(px, py)]) addProp('rock', px, py, { solid: true });
      }
      this.crows.push({ x: rx, y: ry });
    }

    // ---- wolf spawn points (dark woods away from lamplight) ----
    for (let y = 4; y < H - 4; y += 2) for (let x = 4; x < W - 4; x += 2){
      if (this.solid[idx(x, y)]) continue;
      if (this.tiles[idx(x, y)] === T.WATER) continue;
      if (dist(x, y, v.x, v.y) < 26) continue;
      if (distRoad(x, y) < 3) continue;
      if (vnoise(x * 0.09 + 9, y * 0.09 + 3) < 0.55) continue;
      if (hash2(x * 5, y * 3) < 0.06) this.spawns.push({ x, y });
    }

    // berry regrow at start of day 1 handled by daynight
    for (const b of this.bushes) b.ready = hash2(b.x, b.y) > 0.35;
  },

  tile(x, y){
    if (!this.inB(x | 0, y | 0)) return T.ASH;
    return this.tiles[(y | 0) * this.W + (x | 0)];
  },
  isSolid(x, y){
    if (!this.inB(x | 0, y | 0)) return true;
    return this.solid[(y | 0) * this.W + (x | 0)] === 1;
  },
  /** circle vs world solids (tile-accurate) */
  blocked(x, y, r){
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r);
    const y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++)
      if (this.isSolid(tx, ty)) return true;
    return false;
  },
  /** axis-separated move with collision */
  move(e, nx, ny){
    const r = e.radius || 0.3;
    if (!this.blocked(nx, e.y, r)) e.x = nx;
    if (!this.blocked(e.x, ny, r)) e.y = ny;
    e.x = Math.max(1, Math.min(this.W - 2, e.x));
    e.y = Math.max(1, Math.min(this.H - 2, e.y));
  },
  onWater(x, y){ return this.tile(x, y) === T.WATER; },

  /** remaining path length (in "paces") from a point to the Worldroot along the road */
  pathToGoal(x, y){
    const pts = this.road;
    let bestD = 1e9, bestI = 0, bestT = 0, acc = 0, bestAcc = 0;
    for (let i = 0; i < pts.length - 1; i++){
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy);
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      const px = ax + dx * t, py = ay + dy * t;
      const d = dist(x, y, px, py);
      if (d < bestD){ bestD = d; bestI = i; bestT = t; bestAcc = acc; }
      acc += len;
    }
    const [ax, ay] = pts[bestI], [bx, by] = pts[bestI + 1];
    const segLen = Math.hypot(bx - ax, by - ay);
    const remain = (1 - bestT) * segLen;
    let total = remain;
    let run = 0;
    for (let i = bestI + 1; i < pts.length - 1; i++){
      total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    }
    return { path: Math.round(total * 1.4), straight: dist(x, y, this.worldroot.x, this.worldroot.y) };
  },

  /** night-safe test for spawns: village circle, road lanterns, fires (boma lamp passed in) */
  safeAt(x, y, bomaLamp){
    if (dist(x, y, this.village.x, this.village.y) < CFG.SAFE.villageR) return true;
    for (const [lx, ly] of this.lamps)
      if (dist(x, y, lx, ly) < CFG.SAFE.roadLanternR) return true;
    if (dist(x, y, 26, 74) < 3.4 || dist(x, y, 89, 98) < 3.4) return true;
    if (bomaLamp && bomaLamp.on && dist(x, y, bomaLamp.x, bomaLamp.y) < CFG.BOMA.lampR) return true;
    return false;
  },

  /** static renderables (props + buildings) inside the view, depth-sorted with entities by caller */
  getStatics(view){
    const out = [];
    const m = 3;
    const inV = (x, y) => x >= view.x0 - m && x <= view.x1 + m && y >= view.y0 - m && y <= view.y1 + m;
    for (const b of this.buildings){
      if (inV(b.tx, b.ty)) out.push({ d: b.depth, b });
    }
    for (const p of this.props){
      if (inV(p.tx, p.ty)) out.push({ d: p.depth, p });
    }
    return out;
  },
  drawStatic(ctx, item, t){
    if (item.b){
      const b = item.b;
      const [px, py] = proj(b.tx, b.ty);
      // ground contact shadow (STYLE: light top-left → shadow bottom-right)
      ctx.globalAlpha = STYLE.shadowA;
      ctx.fillStyle = '#26241e';
      ctx.beginPath();
      ctx.ellipse(px + (b.fw - b.fh) * 16 + STYLE.shadow[0] + 1,
                  py + (b.fw + b.fh) * 8 + STYLE.shadow[1] + 1,
                  (b.fw + b.fh) * 13, (b.fw + b.fh) * 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.drawImage(b.tex.c, px - b.tex.offset[0], py - b.tex.offset[1]);
      return;
    }
    const p = item.p;
    const [px, py] = proj(p.tx, p.ty);
    const a = p.sp.anchor;
    if (p.lamp){
      // swap day/night sprite
      const night = p.night;
      const sp = p.spNight || p.sp;
      ctx.drawImage(sp.c, px - sp.anchor[0], py - sp.anchor[1]);
      return;
    }
    // contact shadow (STYLE: top-left light → bottom-right shadow)
    const shR = p.kind === 'tree' || p.kind.startsWith('petrified') ? [15, 6.5]
              : p.kind === 'rock' ? [10, 5]
              : p.kind === 'log' ? [24, 8]
              : (p.kind === 'crates' || p.kind === 'barrel') ? [11, 5]
              : p.kind === 'bush' ? [13, 6] : null;
    if (shR){
      ctx.globalAlpha = STYLE.shadowA;
      ctx.fillStyle = '#26241e';
      ctx.beginPath();
      ctx.ellipse(px + STYLE.shadow[0], py + STYLE.shadow[1], shR[0], shR[1], 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // gentle wind sway on organic props
    if (p.kind === 'tree' || p.kind === 'laundry' || p.kind === 'reeds'){
      const sway = Math.sin(t * 0.8 + p.tx * 1.7 + p.ty) * (p.kind === 'tree' ? 0.014 : 0.03);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(sway);
      ctx.drawImage(p.sp.c, -a[0], -a[1]);
      ctx.restore();
    } else {
      ctx.drawImage(p.sp.c, px - a[0], py - a[1]);
    }
  },
  /** draw ground tiles for the view */
  drawGround(ctx, view){
    for (let y = view.y0; y <= view.y1; y++){
      for (let x = view.x0; x <= view.x1; x++){
        const t = this.tiles[y * this.W + x];
        const arr = TEX.tiles[TK[t]];
        // smooth-noise patches (0.72) + hash jitter (0.28) — organic, never checkerboard
        const patch = vnoise(x * 0.13 + 5, y * 0.13 + 9);
        const jit = hash2(x * 5 + 1, y * 3 + 7);
        const v = Math.min(arr.length - 1, ((patch * 0.72 + jit * 0.28) * arr.length) | 0);
        const [px, py] = proj(x, y);
        const S = 1.05;   // slight overlap hides antialias seams between tiles
        ctx.drawImage(arr[v], px - 32 * S, py - 16 * S, 64 * S, 32 * S);
      }
    }
  },
};
