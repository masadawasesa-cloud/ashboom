// ASHBOOM — main: boot, fixed-ish loop, interaction glue, render pipeline, states.

import { CFG, PAL, clamp, dist, TAU, lerp } from './config.js';
import { Input } from './input.js';
import { Cam } from './camera.js';
import { proj, unproj } from './iso.js';
import { initTextures, TEX } from './textures.js';
import { World } from './world.js';
import { Time } from './daynight.js';
import { Lighting } from './lighting.js';
import { Particles } from './particles.js';
import { Player } from './player.js';
import { Boma } from './boma.js';
import { NPCs } from './npc.js';
import { Critters, tickSky } from './critters.js';
import { Enemies } from './enemies.js';
import { Surv, bindWorld } from './survival.js';
import { HUD } from './hud.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;

const G = {
  state: 'title',      // title | play | sleep | death | ending | stats
  sleepKind: null, sleepApplied: false,
  kills: 0, dist: 0, fish: 0, cherriesEaten: 0, quests: 0,
  bloom: 0,
};

/* ---------------- boot ---------------- */
function boot(){
  initTextures();
  World.init(1);
  bindWorld(World);
  NPCs.init(); NPCs._world = World;
  Critters.init();
  Enemies.reset();
  Boma.init(21.5, 76.5);
  Player.reset(24, 75);
  resize();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
}
function resize(){
  DPR = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.floor(W * DPR);
  canvas.height = Math.floor(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  Cam.w = W; Cam.h = H;
}
Input.init(canvas);

function freshRun(){
  Surv.reset();
  Surv.kills = 0; Surv.fish = 0; Surv.cherriesEaten = 0; Surv.dist = 0; Surv.quests = 0;
  Time.t = 180; Time.day = 1;
  World.init(1);
  NPCs.init(); NPCs._world = World;
  Critters.init();
  Enemies.reset();
  Boma.init(21.5, 76.5);
  Player.reset(24, 75);
  G.kills = 0; G.dist = 0; G.fish = 0; G.cherriesEaten = 0; G.quests = 0;
}
function continueRun(){
  freshRun();
  if (!Surv.load(World, Boma)){
    // no/invalid save — fresh state stands
  }
  Player.attach = null;
}

/* ---------------- update ---------------- */
function update(dt, t){
  HUD.update(dt);

  if (G.state === 'title'){
    Cam.leadX = 0; Cam.leadY = 0;
    Cam.zoom = Cam.tzoom = 0.94;
    Cam.cx = 24 + Math.cos(t * 0.08) * 4;
    Cam.cy = 74 + Math.sin(t * 0.06) * 2.5;
    const startRun = () => {
      if (Input.down('ShiftLeft') || Input.down('ShiftRight') || !Surv.hasSave()) freshRun();
      else continueRun();
      HUD.title = false; G.state = 'play';
    };
    if (Input.pressed('Enter') || Input.pressed('Space') ||
        Input.pressed('KeyW') || Input.pressed('KeyE')){
      startRun();
    }
    if (Input.pressed('KeyN')){ freshRun(); HUD.title = false; G.state = 'play'; }
    // click/tap also starts (touchpads & embedded previews)
    if (Input.clicked()){ startRun(); }
    return;
  }
  if (G.state === 'stats'){
    if (Input.pressed('Enter')){
      HUD.stats = null; HUD.title = true; G.state = 'title';
    }
    return;
  }
  if (HUD.paused){
    if (Input.pressed('Escape')) HUD.paused = false;
    return;
  }
  if (G.state === 'play' && Input.pressed('Escape')){ HUD.paused = true; return; }

  // fade sequences
  if (G.state === 'sleep' || G.state === 'death'){
    const dir = G.sleepApplied ? -1 : 1;
    HUD.fade = clamp(HUD.fade + dir * dt * 1.6, 0, 1);
    if (!G.sleepApplied && HUD.fade >= 1){
      G.sleepApplied = true;
      applySequence();
    }
    if (G.sleepApplied && HUD.fade <= 0){
      const toStats = HUD.stats && (G.sleepKind === 'seedloss' || G.sleepKind === 'death');
      G.state = toStats ? 'stats' : 'play';
      G.sleepKind = null; G.sleepApplied = false;
    }
    return;
  }
  if (G.state === 'ending'){
    G.bloom += dt;
    HUD.ending = { t: G.bloom };
    // world keeps breathing during the bloom
    NPCs.update(dt, Player, t);
    Critters.update(dt, Player, t);
    Particles.update(dt, view(), t);
    const [rx, ry] = [World.worldroot.x + 1.5, World.worldroot.y + 1.5];
    Cam.leadX = 0; Cam.leadY = 0;
    Cam.follow(rx, ry, dt);
    if (Math.random() < dt * 26){
      const [bx, by] = proj(
        World.worldroot.x + 1.5 + (Math.random() - 0.5) * 6,
        World.worldroot.y + 1.5 + (Math.random() - 0.5) * 6);
      Particles.hit(bx, by - Math.random() * 46, '#a8dc90');
    }
    if (G.bloom > 6){
      HUD.ending = null;
      HUD.stats = {
        days: Time.day, kills: Surv.kills ?? G.kills, fish: Surv.fish ?? G.fish,
        cherries: Surv.cherriesEaten ?? G.cherriesEaten,
        dist: Math.round(Surv.dist ?? G.dist), quests: Surv.quests ?? G.quests,
      };
      try { localStorage.removeItem(CFG.SAVE_KEY); } catch {}
      G.state = 'stats';
    }
    return;
  }

  /* ---- play ---- */
  const night = Time.isNight();
  const ev = Time.update(dt);
  if (ev === 'dawn'){
    for (const b of World.bushes) b.ready = true;
  }

  // aim
  const [mwx, mwy] = Cam.screenToWorld(Input.mx, Input.my);
  const aimAngle = Math.atan2(mwy - Player.y, mwx - Player.x);
  Player.update(dt, { aimAngle }, World);
  Boma.update(dt, World, Player, night);

  // deck/climb position lock
  if (Player.attach === 'platform'){
    const [wx, wy] = Boma.worldOf(Player.loc[0], Player.loc[1]);
    Player.x = wx; Player.y = wy;
  } else if (Player.attach === 'climb'){
    const [lx, ly] = Boma.ladderPos();
    Player.x = lx; Player.y = ly;
  }

  NPCs.update(dt, Player, t);
  Critters.update(dt, Player, t);
  const loot = Enemies.update(dt, Player, Boma, t);
  if (loot && loot.loot === 'meat'){
    Surv.rawMeat++;
    HUD.toast('Picked up raw meat.');
  }
  const hitW = Enemies.tryHitPlayerAttack(Player);
  if (hitW){
    Cam.shake(5, 0.14);
    if (hitW.state === 'dead'){ Surv.kills = (Surv.kills || 0) + 1; HUD.toast('Blighted defeated.'); }
  }

  // Boma fx events
  for (const f of Boma.fx){
    if (f.k === 'dust'){
      const [px, py] = proj(Boma.x, Boma.y);
      Particles.dust(px, py - 6, 10);
    } else if (f.k === 'lampOut'){
      HUD.toast('Boma’s lamp went out — refuel it!');
    }
  }
  Boma.fx.length = 0;

  // survival
  const sev = Surv.update(dt, night);
  Surv.dist = (Surv.dist || 0) + Math.hypot(Player.vx, Player.vy) * dt + Math.abs(Boma.speed) * dt;
  if (sev === 'collapse'){ startSeq('collapse'); }
  else if (sev === 'death'){ startSeq('death'); }
  else if (sev === 'seedloss'){ startSeq('seedloss'); }

  handleInteractionKeys();

  // ambience emitters
  ambience(dt, view());

  Particles.update(dt, view(), t);
  tickSky(t);

  // camera
  const target = Player.attach === 'ride' || Player.attach === 'platform' || Player.attach === 'climb'
    ? Boma : Player;
  // keep both Sorrel and Boma framed when on foot (the beast is always visible)
  let camX = target.x, camY = target.y;
  if (Player.attach === null && dist(Player.x, Player.y, Boma.x, Boma.y) < 16){
    camX = lerp(Player.x, Boma.x, 0.35);
    camY = lerp(Player.y, Boma.y, 0.35);
  }
  Cam.leadX = Math.cos(aimAngle) * 0.8;
  Cam.leadY = Math.sin(aimAngle) * 0.8;
  Cam.tzoom = Player.attach === 'ride' ? 0.85 : 0.94;
  Cam.follow(camX, camY, dt);

  computePrompt();
}

function view(){ return Cam.viewBounds(6); }

function startSeq(kind){
  G.state = kind === 'death' || kind === 'seedloss' ? 'death' : 'sleep';
  G.sleepKind = kind; G.sleepApplied = false; HUD.fade = 0;
  if (kind === 'collapse') HUD.toast('You collapse…');
}
function applySequence(){
  const k = G.sleepKind;
  if (k === 'sleep'){
    Time.sleepToDawn();
    for (const b of World.bushes) b.ready = true;
    Surv.afterSleep();
    Player.hp = Math.max(Player.hp, 40);
    Surv.save(World, Boma);
    HUD.toast(`Day ${Time.day} begins. Journey saved.`);
  } else if (k === 'collapse'){
    Time.sleepToDawn();
    for (const b of World.bushes) b.ready = true;
    Surv.seed = Math.max(0, Surv.seed - CFG.METERS.collapseSeed);
    Surv.fatigue = 55;
    // wake beside Boma or in the village
    if (dist(Player.x, Player.y, Boma.x, Boma.y) < 14){
      Player.attach = 'platform'; Player.loc = [-0.5, -0.2];
    } else {
      Player.reset(24, 74); Player.hp = Math.max(Player.hp, 45);
    }
  } else if (k === 'death'){
    Surv.seed = Math.max(0, Surv.seed - CFG.METERS.seedDeath);
    Surv.dead = false;
    Player.reset(24, 74);
    Player.hp = 100;
    Surv.fatigue = Math.min(Surv.fatigue, 60);
    if (Surv.seed <= 0){
      HUD.stats = {
        days: Time.day, kills: Surv.kills || 0, fish: Surv.fish || 0,
        cherries: Surv.cherriesEaten || 0, dist: Math.round(Surv.dist || 0),
        quests: Surv.quests || 0,
      };
      HUD.stats.gameOver = true;
    } else {
      HUD.toast('The ash spits you back at Lanternrest. Progress kept.');
    }
  } else if (k === 'seedloss'){
    HUD.stats = {
      days: Time.day, kills: Surv.kills || 0, fish: Surv.fish || 0,
      cherries: Surv.cherriesEaten || 0, dist: Math.round(Surv.dist || 0),
      quests: Surv.quests || 0,
    };
  }
}

/* ---------------- interactions ---------------- */
function near(x, y, r){ return dist(Player.x, Player.y, x, y) < r; }

function handleInteractionKeys(){
  const E = Input.pressed('KeyE');

  // quick eat
  if (Input.pressed('KeyF')){
    if (Surv.cherries + Surv.cookedMeat + Surv.cookedFish + Surv.rawMeat > 0) Surv.eatBest();
    else HUD.toast('Nothing edible on you.');
  }
  // Boma rests where it stands (only close by, dismounted)
  if (Input.pressed('KeyB') &&
      Player.attach === null &&
      dist(Player.x, Player.y, Boma.x, Boma.y) < 5){
    Boma.restToggle();
    return;
  }

  if (Player.attach === 'platform'){
    // ladder local distance
    const dl = Math.hypot(Player.loc[0] - 0.15, Player.loc[1] - 1.2 * Boma._flankSign());
    const db = Math.hypot(Player.loc[0] - (-0.5), Player.loc[1] - (-0.2));
    const ds = Math.hypot(Player.loc[0] - 0.72, Player.loc[1] - (-0.5));
    if (E && dl < 0.85){
      Player.attach = 'climb'; Player.climbUp = false; Player.climbT = 1;
      return;
    }
    if (E && db < 0.8){ startSeq('sleep'); return; }
    if (E && ds < 0.8){
      if (Surv.rawMeat > 0 || Surv.rawFish > 0){
        const used = Surv.rawMeat > 0 ? Surv.cook('meat') : Surv.cook('fish');
        if (used){ const [px, py] = proj(Boma.x, Boma.y); Particles.ember(px, py - 40, 4); }
      } else HUD.toast('Nothing raw to cook.');
      return;
    }
    return;
  }
  if (Player.attach === 'ride' || Player.attach === 'climb'){
    if (Input.pressed('KeyE') && Player.attach === 'ride'){
      // dismount to the side
      Player.attach = null;
      const [lx, ly] = Boma.worldOf(0, 1.5 * Boma._flankSign());
      Player.x = lx; Player.y = ly;
      if (World.blocked(Player.x, Player.y, Player.radius)){ Player.x = Boma.x; Player.y = Boma.y + 1.4; }
    }
    return;
  }

  // dismounted near Boma
  const dBoma = dist(Player.x, Player.y, Boma.x, Boma.y);
  if (dBoma < 2.1 && E){
    const [lfx, lfy] = Boma.ladderPos();
    const onFlank = dist(Player.x, Player.y, lfx, lfy) < 1.9;
    if (onFlank){
      if (Boma.postureTarget > 0){ Boma.setPosture(0); }
      Player.attach = 'climb'; Player.climbUp = true; Player.climbT = 0;
      return;
    }
    if (Boma.postureTarget >= 1.5) Boma.setPosture(0);
    Player.attach = 'ride';
    return;
  }

  // Worldroot plant — highest priority when close (critical path)
  if (near(World.worldroot.x + 1.5, World.worldroot.y + 1.5, 3.4)){
    if (E){ plantSeed(); return; }
  }

  // NPCs talk
  const npc = NPCs.nearestTalk(Player.x, Player.y, 1.9);
  if (npc && E){
    npc.talkT = 4;
    const line = npc.lines[(npc.lineIdx = (npc.lineIdx + 1) % npc.lines.length)];
    HUD.say(npc.name, line);
    return;
  }

  // bushes
  for (const b of World.bushes){
    if (b.ready && near(b.x + 0.5, b.y + 0.5, 1.3)){
      if (E){
        b.ready = false;
        Surv.cherries += 3;
        Surv.cherriesEaten = (Surv.cherriesEaten || 0);
        HUD.toast('Picked 3 cherries.');
      }
      return; // prompt handled elsewhere
    }
  }
  // well
  if (near(23.5, 71.5, 1.8)){
    if (E){
      if (Surv.thirst < 96){ Surv.drink(); }
      else HUD.toast('You are not thirsty.');
    }
    return;
  }
  // village campfire
  if (near(26.5, 74.5, 1.7)){
    if (E){
      if (Surv.rawMeat > 0 || Surv.rawFish > 0){
        const used = Surv.rawMeat > 0 ? Surv.cook('meat') : Surv.cook('fish');
        if (used){ const [px, py] = proj(26.5, 74.5); Particles.ember(px, py - 8, 5); }
      } else HUD.toast('Nothing raw to cook.');
    }
    return;
  }
  // inn sleep
  if (near(29.5, 67.5, 2.2)){
    if (E){ startSeq('sleep'); return; }
  }
}

function plantSeed(){
  G.state = 'ending';
  G.bloom = 0;
  Enemies.wolves.length = 0;
  Enemies.drops.length = 0;
  for (let i = 0; i < 40; i++){
    Particles.hit(proj(World.worldroot.x + 1.5, World.worldroot.y + 1.5)[0],
                  proj(World.worldroot.x + 1.5, World.worldroot.y + 1.5)[1], '#9fd68a');
  }
  Cam.shake(6, 0.5);
  Surv.save(World, Boma);
}

function computePrompt(){
  HUD.prompt = null;
  if (G.state !== 'play' || Player.attach === 'ride' || Player.attach === 'climb') {
    if (Player.attach === 'ride') HUD.prompt = { key: 'E', text: 'Dismount' };
    return;
  }
  if (Player.attach === 'platform'){
    const dl = Math.hypot(Player.loc[0] - 0.15, Player.loc[1] - 1.2 * Boma._flankSign());
    const db = Math.hypot(Player.loc[0] + 0.5, Player.loc[1] + 0.2);
    const ds = Math.hypot(Player.loc[0] - 0.72, Player.loc[1] + 0.5);
    if (dl < 0.85) HUD.prompt = { key: 'E', text: 'Climb down' };
    else if (db < 0.8) HUD.prompt = { key: 'E', text: 'Sleep in canopy · saves' };
    else if (ds < 0.8) HUD.prompt = { key: 'E', text: 'Cook at Boma’s stove' };
    else HUD.prompt = { key: 'E', text: 'Use ladder' };
    return;
  }
  const dB = dist(Player.x, Player.y, Boma.x, Boma.y);
  if (dB < 2.1){
    const [lfx, lfy] = Boma.ladderPos();
    if (dist(Player.x, Player.y, lfx, lfy) < 1.9)
      HUD.prompt = { key: 'E', text: 'Climb to Boma’s deck' };
    else HUD.prompt = { key: 'E', text: 'Mount Boma' };
    return;
  }
  const npc = NPCs.nearestTalk(Player.x, Player.y, 1.9);
  if (npc){ HUD.prompt = { key: 'E', text: `Talk to ${npc.name}` }; return; }
  for (const b of World.bushes){
    if (b.ready && near(b.x + 0.5, b.y + 0.5, 1.3)){
      HUD.prompt = { key: 'E', text: 'Pick cherries' }; return;
    }
  }
  if (near(23.5, 71.5, 1.8)){ HUD.prompt = { key: 'E', text: 'Drink & refill' }; return; }
  if (near(26.5, 74.5, 1.7)){
    HUD.prompt = Surv.rawMeat + Surv.rawFish > 0
      ? { key: 'E', text: 'Cook at the fire' } : { key: 'E', text: 'Warm your hands' };
    return;
  }
  if (near(29.5, 67.5, 2.2)){ HUD.prompt = { key: 'E', text: 'Sleep at the inn · saves' }; return; }
  if (near(World.worldroot.x + 1.5, World.worldroot.y + 1.5, 3.4)){
    HUD.prompt = { key: 'E', text: 'Plant the last seed' }; return;
  }
  if (Surv.hunger < 22 && (Surv.cherries || Surv.cookedMeat || Surv.cookedFish))
    HUD.prompt = { key: 'F', text: 'Eat something' };
  else if (Player.rollCD <= 0 && false) {}
}

/* ---------------- ambience ---------------- */
let ambT = 0;
function ambience(dt, vw){
  ambT += dt;
  const night = Time.isNight();
  const dusk = Time.phase() === 'dusk';
  // chimney smoke
  for (const b of World.buildings){
    if (b.smokeAt && Math.random() < dt * 1.4){
      Particles.smoke(b.smokeAt[0], b.smokeAt[1], 1);
    }
  }
  // forge embers
  if (Math.random() < dt * 4){
    const fl = World.lights.find(l => l.kind === 'forge');
    if (fl) Particles.ember(fl.ax, fl.ay + 8, 1);
  }
  // fireflies at dusk/night in view
  if ((night || dusk) && Math.random() < dt * 7){
    const x = vw.x0 + Math.random() * (vw.x1 - vw.x0);
    const y = vw.y0 + Math.random() * (vw.y1 - vw.y0);
    if (World.tile(x, y) === 1 || World.tile(x, y) === 0){
      const [px, py] = proj(x, y);
      Particles.firefly(px, py - 6 - Math.random() * 26);
    }
  }
}

/* ---------------- render ---------------- */
function drawSkyBg(t){
  const L = Time.light();
  const top = `rgb(${lerp(20, 150, L)},${lerp(24, 146, L)},${lerp(38, 138, L)})`;
  const bot = `rgb(${lerp(14, 120, L)},${lerp(16, 116, L)},${lerp(26, 108, L)})`;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawWorldBush(b, t){
  const [px, py] = proj(b.x, b.y);
  const sp = World._bushSp && World._bushSp[b.variant];
  const arr = null;
  // sprite comes from TEX via props? bushes are dynamic — draw cached here
  const sprite = bushSprites[b.variant];
  ctx.drawImage(sprite.c, px - sprite.anchor[0], py - sprite.anchor[1]);
  if (b.ready){
    const dots = [[-14, -22], [-4, -30], [8, -26], [16, -18], [2, -16]];
    for (let i = 0; i < dots.length; i++){
      const [dx, dy] = dots[i];
      ctx.beginPath(); ctx.arc(px + dx, py + dy, 3.4, 0, TAU);
      ctx.fillStyle = '#b0453a'; ctx.fill();
      ctx.beginPath(); ctx.arc(px + dx - 1, py + dy - 1, 1.2, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    }
  }
}
let bushSprites = [];

function drawPlayer(t){
  if (Player.attach === 'climb'){
    const [lx, ly] = Boma.ladderPos();
    const [px, py] = proj(lx, ly);
    const z = Player.climbT * (Boma.deckZ() + 18);
    ctx.save();
    ctx.translate(px, py - z - 2);
    Player._drawBody(ctx, t, 1, 'deck');
    ctx.restore();
    return;
  }
  Player.draw(ctx, t);
}

function render(t){
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawSkyBg(t);

  Cam.begin(ctx);
  const vw = view();
  World.drawGround(ctx, vw);

  const list = [];
  for (const s of World.getStatics(vw)) list.push(s);
  for (const b of World.bushes){
    if (b.x >= vw.x0 - 1 && b.x <= vw.x1 + 1 && b.y >= vw.y0 - 1 && b.y <= vw.y1 + 1)
      list.push({ d: b.x + b.y + 0.5, bush: b });
  }
  NPCs.collect(list, vw);
  Critters.collect(list, vw);
  Enemies.collect(list, vw);

  const bd = Boma.x + Boma.y;
  list.push({ d: bd, boma: 'back' });
  list.push({ d: bd + 0.001, boma: 'front' });

  if (Player.attach === 'platform' || Player.attach === 'climb')
    list.push({ d: Player.x + Player.y + 0.003, player: true });
  else if (Player.attach !== 'ride')
    list.push({ d: Player.x + Player.y + 0.1, player: true });

  list.sort((a, b) => a.d - b.d);
  for (const it of list){
    if (it.b || it.p) World.drawStatic(ctx, it, t);   // b=building, p=prop (trees/rocks/logs/tufts)
    else if (it.bush) drawWorldBush(it.bush, t);
    else if (it.npc || it.dog) NPCs.drawItem(ctx, it, t);
    else if (it.bird || it.crow || it.fish) Critters.drawItem(ctx, it, t);
    else if (it.wolf || it.drop) Enemies.drawItem(ctx, it, t);
    else if (it.boma === 'back') Boma.drawBack(ctx, t);
    else if (it.boma === 'front') Boma.drawFront(ctx, t);
    else if (it.player) drawPlayer(t);
  }

  Critters.drawSky(ctx, t);

  // world-space flames (before lighting overlay)
  const lightsWorld = buildLights(false);
  Particles.drawFlames(ctx, lightsWorld, t);
  Particles.draw(ctx, t);
  Cam.end(ctx);

  // screen-space lighting
  const darkness = Time.darkness();
  const lightsScreen = buildLights(true);
  Lighting.draw(ctx, lightsScreen, darkness, t, W, H);

  // bloom wash (ending)
  if (G.state === 'ending' || (HUD.ending)){
    drawBloom(t);
  }

  HUD.draw(ctx, W, H, { player: Player, surv: Surv, boma: Boma, world: World, view: vw });
}

function buildLights(screen){
  const out = [];
  const darkness = Time.darkness();
  for (const L of World.lights){
    if (L.mode === 'night' && darkness < 0.05) continue;
    out.push(screen ? toScreen(L) : L);
  }
  const bl = Boma.lanternLight();
  if (bl) out.push(screen ? toScreen(bl) : bl);
  const [px, py] = proj(Player.x, Player.y);
  const seed = { ax: px, ay: py - 22, r: 46, col: '255,217,138', mode: 'always', flicker: 0.1, kind: 'seed' };
  out.push(screen ? toScreen(seed) : seed);
  return out;
}
function toScreen(L){
  const [cx, cy] = proj(Cam.cx, Cam.cy);
  return { ...L,
    ax: (L.ax - cx) * Cam.zoom + W / 2,
    ay: (L.ay - cy) * Cam.zoom + H / 2,
    r: L.r * Cam.zoom };
}

function drawBloom(t){
  const [rx, ry] = proj(World.worldroot.x + 1.5, World.worldroot.y + 1.5);
  const scr = (() => {
    const [cx, cy] = proj(Cam.cx, Cam.cy);
    return [(rx - cx) * Cam.zoom + W / 2, (ry - cy) * Cam.zoom + H / 2];
  })();
  const p = clamp(G.bloom / 4.5, 0, 1);
  const R = p * Math.hypot(W, H) * 1.05;
  if (R < 4) return;
  ctx.save();
  // green veil outside the circle (color returns where the wave hasn't reached… invert: inside is clean)
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(scr[0], scr[1], R, 0, TAU, true);
  ctx.fillStyle = `rgba(46,52,44,${0.55 * clamp(p * 3, 0, 1)})`;
  ctx.fill();
  // glowing edge
  const eg = ctx.createRadialGradient(scr[0], scr[1], R * 0.72, scr[0], scr[1], R);
  eg.addColorStop(0, 'rgba(127,176,105,0)');
  eg.addColorStop(0.8, 'rgba(150,200,120,0.34)');
  eg.addColorStop(1, 'rgba(255,230,170,0.55)');
  ctx.fillStyle = eg;
  ctx.beginPath(); ctx.arc(scr[0], scr[1], R, 0, TAU); ctx.fill();
  // warm heart
  const hg = ctx.createRadialGradient(scr[0], scr[1], 0, scr[0], scr[1], 140 + p * 90);
  hg.addColorStop(0, `rgba(255,240,200,${0.5 * (1 - p * 0.5)})`);
  hg.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(scr[0], scr[1], 140 + p * 90, 0, TAU); ctx.fill();
  ctx.restore();
}

/* ---------------- loop ---------------- */
let last = performance.now();
function frame(now){
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  try {
    update(dt, t);
    render(t);
  } catch (err){
    console.error(err);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#200';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f88';
    ctx.font = '16px monospace';
    ctx.fillText(String(err), 20, 40);
  }
  Input.endFrame();
  requestAnimationFrame(frame);
}

// cache bush sprites once textures exist
initTextures();
bushSprites = [TEX.props.bush0(), TEX.props.bush1()];

// dev hook — deterministic staging for screenshot gates (test/gate-shots.mjs)
try { window.__ab = { Player, Boma, Time, World, Cam, HUD, Surv }; } catch {}

boot();
