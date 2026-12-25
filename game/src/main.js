// Ember Vale — Lantern Roads: game state, loop, movement, combat,
// interactions, saving, screenshot staging and the built-in self-test.
import { WORLD, LANDMARKS, NPCS, QUESTS, BEACONS, CHECKPOINTS } from './config.js';
import { buildWorld, paintTerrain, biomeAt, inLake } from './world.js';
import { drawWorld, makeCamera } from './render.js';
import { drawHud, drawTitle } from './hud.js';
import { initInput, moveVector, sprinting, mouse } from './input.js';
import { objectiveFor, questComplete, questProgress, QUEST_DONE_TEXT } from './quests.js';
import { initAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function freshState() {
  const world = buildWorld();
  return {
    mode: 'title', t: 0, dayT: 0.30, night: 0, paused: false,
    terrain: paintTerrain(), props: world.props, pickups: world.pickups, wolves: world.wolves,
    npcs: NPCS.map(n => ({ ...n })),
    player: { x: 1500, y: 1460, dir: 1, heading: -Math.PI / 2, moving: false, hp: 5, stamina: 1, swing: 0, hurt: 0, stepT: 0 },
    horse: { x: 1585, y: 1465, dir: 1, mounted: false },
    boat: { x: 1780, y: 2090, dir: 1, mounted: false },
    questIdx: 0, questId: 'talk', questProgress: 0, checkpointIdx: 0,
    shards: 0, coins: 0, starfruit: 0, relics: 0,
    discovered: new Set(), beaconsLit: new Set(),
    flags: {}, objective: null, waypoint: null, moveTarget: null,
    dialogue: null, toast: null, prompt: null, showMap: false, showHelp: false,
    particles: [], floaters: [], festival: false, festivalBanner: 0,
    mouse, titleButtons: [], mapGeom: null, hasSave: !!localStorage.getItem('emberValeSave'),
  };
}
let s = freshState();
const cam = makeCamera(innerWidth, innerHeight);

function resize() {
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  cam.w = innerWidth; cam.h = innerHeight;
}
addEventListener('resize', resize); resize();

function toast(text, life = 3.2) { s.toast = { text, life }; }
function burst(x, y, color, n = 18, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random());
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 3 + Math.random() * 4, color, life: 0.9, maxLife: 0.9 });
  }
}
function floater(x, y, text, color = '#ffd166') { s.floaters.push({ x, y, text, color, life: 1.6 }); }

function save() {
  try {
    localStorage.setItem('emberValeSave', JSON.stringify({
      questIdx: s.questIdx, shards: s.shards, coins: s.coins, starfruit: s.starfruit, relics: s.relics,
      discovered: [...s.discovered], beaconsLit: [...s.beaconsLit], festival: s.festival,
      checkpointIdx: s.checkpointIdx, flags: s.flags,
      x: s.player.x, y: s.player.y,
      taken: s.pickups.filter(p => p.taken).map(p => p.id),
    }));
    s.hasSave = true;
  } catch (e) { /* private mode: play without saving */ }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem('emberValeSave') || 'null');
    if (!d) return;
    Object.assign(s, { questIdx: d.questIdx, shards: d.shards, coins: d.coins, starfruit: d.starfruit,
      relics: d.relics || 0, festival: d.festival, checkpointIdx: d.checkpointIdx || 0, flags: d.flags || {} });
    s.discovered = new Set(d.discovered); s.beaconsLit = new Set(d.beaconsLit);
    s.player.x = d.x; s.player.y = d.y;
    const taken = new Set(d.taken);
    s.pickups.forEach(p => { p.taken = taken.has(p.id); });
  } catch (e) { /* corrupted save: start fresh */ }
}

function startGame(newGame) {
  initAudio();
  if (newGame) { localStorage.removeItem('emberValeSave'); const keep = s.terrain; s = freshState(); s.terrain = keep; }
  else load();
  s.mode = 'play'; s.showHelp = false;
  toast(QUESTS[s.questIdx].title + ' — follow the gold route!', 4);
  sfx.quest();
}

function advanceQuestIfDone() {
  if (s.questIdx >= QUESTS.length - 1) return;
  if (!questComplete(s)) return;
  const doneId = QUESTS[s.questIdx].id;
  toast('✦ ' + (QUEST_DONE_TEXT[doneId] || 'Quest complete!'), 4.2);
  sfx.quest();
  burst(s.player.x, s.player.y - 60, '#ffd166', 34, 190);
  s.questIdx++;
  if (QUESTS[s.questIdx].id === 'free') { s.festival = true; s.festivalBanner = 6; }
  save();
}

function nearestInteractable() {
  const p = s.player;
  if (s.boat.mounted) return { kind: 'disembark', label: 'E — Step ashore from Skimmer' };
  if (s.horse.mounted) return { kind: 'dismount', label: 'E — Dismount Biscuit' };
  for (const n of s.npcs) if (Math.hypot(n.x - p.x, n.y - p.y) < 96) return { kind: 'npc', npc: n, label: 'E — Talk to ' + n.name.split(' the')[0] };
  if (Math.hypot(s.boat.x - p.x, s.boat.y - p.y) < 115) return { kind: 'board', label: 'E — Sail Skimmer the sailboat' };
  if (Math.hypot(s.horse.x - p.x, s.horse.y - p.y) < 100) return { kind: 'mount', label: 'E — Ride Biscuit the horse' };
  const harbor = LANDMARKS.find(l => l.id === 'harbor');
  if (QUESTS[s.questIdx].id === 'harbor' && Math.hypot(harbor.x - p.x, harbor.y - p.y) < 190)
    return { kind: 'bell', label: 'E — Ring the harbor bell' };
  for (const b of BEACONS) if (!s.beaconsLit.has(b.id) && Math.hypot(b.x - p.x, b.y - p.y) < 105)
    return { kind: 'beacon', beacon: b, label: 'E — Light the ' + b.name };
  const shrine = LANDMARKS.find(l => l.id === 'shrine');
  if (QUESTS[s.questIdx].id === 'shrine' && Math.hypot(shrine.x - p.x, shrine.y - p.y) < 170)
    return { kind: 'shrine', label: 'E — Offer the ember shards' };
  return null;
}

function interact() {
  if (s.dialogue) {
    s.dialogue.idx++; sfx.talk();
    if (s.dialogue.idx >= s.dialogue.lines.length) {
      if (s.dialogue.npcId === 'mira') s.flags.talkedToMira = true;
      s.dialogue = null; advanceQuestIfDone(); save();
    }
    return;
  }
  const it = nearestInteractable();
  if (!it) return;
  if (it.kind === 'npc') { s.dialogue = { name: it.npc.name, lines: it.npc.lines, idx: 0, npcId: it.npc.id }; sfx.talk(); }
  else if (it.kind === 'mount') { s.horse.mounted = true; sfx.neigh(); toast('🐴 Riding Biscuit — Shift to gallop!'); }
  else if (it.kind === 'dismount') { s.horse.mounted = false; s.horse.x = s.player.x + 56; s.horse.y = s.player.y + 8; }
  else if (it.kind === 'board') { s.boat.mounted = true; sfx.splash(); toast('⛵ Sailing Skimmer — Shift to catch the wind!'); }
  else if (it.kind === 'disembark') { s.boat.mounted = false; s.boat.x = s.player.x; s.boat.y = s.player.y; s.player.x += 46; }
  else if (it.kind === 'bell') {
    s.flags.harborBell = true; sfx.beacon();
    burst(s.player.x, s.player.y - 90, '#93c5fd', 52, 240);
    toast('🔔 The harbor bell rings across Moonlit Harbor!');
    advanceQuestIfDone(); save();
  }
  else if (it.kind === 'beacon') {
    s.beaconsLit.add(it.beacon.id); sfx.beacon();
    burst(it.beacon.x, it.beacon.y - 120, '#ffb84d', 42, 220);
    toast('🔥 ' + it.beacon.name + ' lit! (' + s.beaconsLit.size + '/3)');
    advanceQuestIfDone(); save();
  } else if (it.kind === 'shrine') {
    s.flags.shrineLit = true; s.shards = Math.max(0, s.shards - 5); sfx.beacon();
    burst(s.player.x, s.player.y - 80, '#ff7a45', 60, 260);
    advanceQuestIfDone(); save();
  }
}

function swing() {
  if (s.player.swing > 0.12) return;
  s.player.swing = 0.32; sfx.swing();
  for (const w of s.wolves) {
    if (w.hp <= 0) continue;
    const d = Math.hypot(w.x - s.player.x, w.y - s.player.y);
    if (d < 118) {
      w.hp--; w.flash = 0.25; sfx.hit();
      const a = Math.atan2(w.y - s.player.y, w.x - s.player.x);
      w.x += Math.cos(a) * 64; w.y += Math.sin(a) * 64;
      burst(w.x, w.y - 34, '#ffd166', 12, 140);
      if (w.hp <= 0) { s.coins += 3; floater(w.x, w.y - 70, '+3 coins'); burst(w.x, w.y - 30, '#bcd6f2', 26, 170); save(); }
    }
  }
}

function onKey(code) {
  initAudio();
  if (s.mode === 'title') {
    if (code === 'Enter' || code === 'Space') startGame(false);
    if (code === 'KeyH') s.showHelp = !s.showHelp;
    return;
  }
  if (code === 'KeyM') s.showMap = !s.showMap;
  else if (code === 'Escape') { s.showMap = false; s.showHelp = false; s.waypoint = null; }
  else if (code === 'KeyH') s.showHelp = !s.showHelp;
  else if (code === 'KeyP') { s.paused = !s.paused; toast(s.paused ? '⏸ Paused — P to resume' : '▶ Resumed', 1.6); }
  else if (code === 'KeyN') toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on', 1.6);
  else if (code === 'KeyE' && !s.showMap) interact();
  else if ((code === 'Space' || code === 'KeyJ') && !s.showMap) { if (s.dialogue) interact(); else swing(); }
}
initInput(canvas, onKey);

function handleClick() {
  if (!mouse.clicked) return;
  const { x, y } = mouse.clicked; mouse.clicked = null;
  initAudio();
  if (s.mode === 'title') {
    const b = s.titleButtons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (b?.id === 'play') startGame(false);
    else if (b?.id === 'new') startGame(true);
    else if (b?.id === 'help') s.showHelp = !s.showHelp;
    return;
  }
  if (s.showHelp) { s.showHelp = false; return; }
  if (s.showMap && s.mapGeom) {
    const { x0, y0, mw, mh } = s.mapGeom;
    const wx = (x - x0) / mw * WORLD.w, wy = (y - y0) / mh * WORLD.h;
    const near = LANDMARKS.map(l => ({ l, d: Math.hypot(l.x - wx, l.y - wy) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 260) {
      s.waypoint = { x: near.l.x, y: near.l.y, label: near.l.name };
      toast('◆ Waypoint set: ' + near.l.name + ' (Esc clears)');
    }
    s.showMap = false;
    return;
  }
  if (s.dialogue) { interact(); return; }
  const wolfNear = s.wolves.some(w => w.hp > 0 && Math.hypot(w.x - s.player.x, w.y - s.player.y) < 125);
  if (wolfNear) { swing(); return; }
  s.moveTarget = { x: cam.x + (x - cam.w / 2) / cam.zoom, y: cam.y + (y - cam.h / 2) / cam.zoom };
}

function update(dt) {
  s.t += dt;
  if (shot) return; // screenshot staging: pose holds, only animation time runs
  if (s.toast) s.toast.life -= dt;
  if (s.festivalBanner > 0) s.festivalBanner -= dt;
  s.dayT = (s.dayT + dt / 300) % 1;
  const sun = Math.sin(s.dayT * Math.PI * 2);
  s.night = Math.max(0, Math.min(1, (-sun - 0.04) / 0.72));
  for (const p of s.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; }
  s.particles = s.particles.filter(p => p.life > 0);
  for (const f of s.floaters) { f.life -= dt; f.y -= 42 * dt; }
  s.floaters = s.floaters.filter(f => f.life > 0);

  if (s.mode === 'title') {
    cam.x = 1500 + Math.sin(s.t * 0.07) * 260;
    cam.y = 1360 + Math.cos(s.t * 0.05) * 130;
    cam.zoom += (0.86 - cam.zoom) * dt;
    s.player.x = 1500; s.player.y = 1460; s.horse.mounted = true; s.horse.dir = 1; s.player.dir = 1;
    s.objective = { x: 2050, y: 980 };
    return;
  }
  if (s.paused || s.showMap || s.showHelp) return;

  const p = s.player;
  p.swing = Math.max(0, p.swing - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  let mv = moveVector();
  if ((mv.x || mv.y)) s.moveTarget = null;
  else if (s.moveTarget) {
    const dx = s.moveTarget.x - p.x, dy = s.moveTarget.y - p.y, d = Math.hypot(dx, dy);
    if (d < 18) s.moveTarget = null; else mv = { x: dx / d, y: dy / d };
  }
  p.moving = !!(mv.x || mv.y) && !s.dialogue;
  if (p.moving) {
    p.heading = Math.atan2(mv.y, mv.x);
    if (mv.x) p.dir = mv.x > 0 ? 1 : -1;
    const onBridge = Math.abs(p.y - 1760) < 52 && p.x > 1600 && p.x < 2200;
    const swimming = inLake(p.x, p.y) && !onBridge && !s.horse.mounted && !s.boat.mounted;
    const wantSprint = sprinting() && p.stamina > 0.02;
    let speed = s.boat.mounted ? (wantSprint ? 640 : 440)
      : s.horse.mounted ? (wantSprint ? 560 : 350) : (wantSprint ? 330 : 215);
    if (swimming) speed *= 0.45;
    if (s.boat.mounted && biomeAt(p.x, p.y) !== 'water') speed *= 0.35; // hull drags ashore
    if (biomeAt(p.x, p.y) === 'desert' && !s.horse.mounted && !s.boat.mounted) speed *= 0.85;
    p.x += mv.x * speed * dt; p.y += mv.y * speed * dt;
    p.stamina = Math.max(0, Math.min(1, p.stamina + (wantSprint ? -dt * (s.horse.mounted ? 0.10 : 0.24) : dt * 0.14)));
    p.stepT -= dt * (wantSprint ? 1.7 : 1);
    if (p.stepT <= 0) { p.stepT = 0.34; swimming || s.boat.mounted ? sfx.splash() : s.horse.mounted ? sfx.gallop() : sfx.step(); }
    if ((swimming || s.boat.mounted) && Math.random() < 0.45) burst(p.x, p.y + 18, '#bfe8ff', 3, 70);
  } else {
    p.stamina = Math.min(1, p.stamina + dt * 0.22);
  }
  p.x = Math.max(50, Math.min(WORLD.w - 50, p.x));
  p.y = Math.max(50, Math.min(WORLD.h - 50, p.y));
  // Soft collision with chunky props so trees feel solid.
  for (const prop of s.props) {
    if (!['oak', 'pine', 'snowPine', 'peak', 'cactus'].includes(prop.kind)) continue;
    const dx = p.x - prop.x, dy = p.y - prop.y, d = Math.hypot(dx, dy), r = 20 * prop.s;
    if (d > 0 && d < r) { p.x = prop.x + dx / d * r; p.y = prop.y + dy / d * r; }
  }
  if (s.horse.mounted) { s.horse.x = p.x; s.horse.y = p.y; s.horse.dir = p.dir; }
  if (s.boat.mounted) { s.boat.x = p.x; s.boat.y = p.y; s.boat.dir = p.dir; }

  // Camera follows with look-ahead; wheel zooms.
  if (mouse.wheel) { cam.zoom = Math.max(0.55, Math.min(1.5, cam.zoom - mouse.wheel * 0.09)); mouse.wheel = 0; }
  const lookX = p.x + Math.cos(p.heading) * (p.moving ? 90 : 0);
  const lookY = p.y + Math.sin(p.heading) * (p.moving ? 60 : 0);
  cam.x += (lookX - cam.x) * Math.min(1, dt * 4.5);
  cam.y += (lookY - cam.y) * Math.min(1, dt * 4.5);

  // Pickups.
  for (const pk of s.pickups) {
    if (pk.taken || Math.hypot(pk.x - p.x, pk.y - p.y) > 52) continue;
    pk.taken = true;
    if (pk.kind === 'shard') { s.shards++; sfx.pickup(); floater(pk.x, pk.y - 60, '◆ Ember shard ' + s.shards + '/5'); burst(pk.x, pk.y - 24, '#ff9a5c', 20, 150); }
    else if (pk.kind === 'starfruit') { s.starfruit++; p.hp = Math.min(5, p.hp + 1); sfx.pickup(); floater(pk.x, pk.y - 60, '★ Starfruit ' + s.starfruit + '/12', '#ffe97a'); }
    else if (pk.kind === 'relic') {
      s.relics++; s.coins += 5; sfx.beacon();
      toast('💎 Relic recovered: ' + pk.name + '  (' + s.relics + '/24)  +5 coins', 3.6);
      floater(pk.x, pk.y - 66, '💎 ' + pk.name, '#c4b5fd');
      burst(pk.x, pk.y - 30, '#a78bfa', 30, 190);
      if (s.relics === 24) toast('👑 ALL 24 RELICS! You are the Vale Completionist!', 6);
    }
    else { s.coins++; sfx.coin(); floater(pk.x, pk.y - 54, '+1 coin'); }
    advanceQuestIfDone(); save();
  }
  // Landmark discovery.
  for (const l of LANDMARKS) {
    if (!s.discovered.has(l.id) && Math.hypot(l.x - p.x, l.y - p.y) < 230) {
      s.discovered.add(l.id); sfx.discover();
      toast('✦ Discovered: ' + l.name + '  (' + s.discovered.size + '/14)');
      if (s.discovered.size === 14) toast('🗺 All 14 landmarks discovered!', 5);
      burst(p.x, p.y - 70, '#7ee08a', 24, 170); save();
    }
  }
  // Race checkpoints and festival return.
  if (QUESTS[s.questIdx].id === 'race') {
    const c = CHECKPOINTS[s.checkpointIdx];
    if (c && Math.hypot(c.x - p.x, c.y - p.y) < 86) {
      s.checkpointIdx++; sfx.pickup();
      toast('🏁 Checkpoint ' + s.checkpointIdx + '/4!');
      burst(c.x, c.y - 40, '#7ee08a', 26, 180);
      advanceQuestIfDone(); save();
    }
  }
  if (QUESTS[s.questIdx].id === 'return') {
    const v = LANDMARKS[0];
    if (Math.hypot(v.x - p.x, v.y - p.y) < 240) {
      s.flags.festival = true;
      for (let i = 0; i < 5; i++) burst(v.x + (Math.random() - 0.5) * 420, v.y - 120 - Math.random() * 120,
        ['#ffb84d', '#ff8fab', '#7ee08a', '#7fd4ff', '#ffd166'][i], 36, 240);
      advanceQuestIfDone(); save();
    }
  }
  // Wolves prowl, chase and bite; the lantern swing drives them off.
  for (const w of s.wolves) {
    if (w.hp <= 0) continue;
    w.flash = Math.max(0, w.flash - dt); w.t -= dt;
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    if (d < 350 && !s.dialogue) {
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      const sp = d > 64 ? 168 : 0;
      w.vx = Math.cos(a) * sp; w.vy = Math.sin(a) * sp;
      if (d < 62 && w.t <= 0) {
        w.t = 1.15; p.hp -= 0.5; p.hurt = 0.4; sfx.hurt();
        floater(p.x, p.y - 110, '🐺 Ouch!', '#ff8fab');
        if (p.hp <= 0) {
          p.hp = 5; p.x = 1500; p.y = 1460; s.horse.mounted = false;
          s.horse.x = 1585; s.horse.y = 1465;
          toast('🌅 You wake in Lantern Village, lantern still lit.');
        }
      }
    } else {
      if (w.t <= 0) { w.t = 2 + Math.random() * 2; const a = Math.random() * Math.PI * 2; w.vx = Math.cos(a) * 42; w.vy = Math.sin(a) * 42; }
      if (Math.hypot(w.x - w.homeX, w.y - w.homeY) > 260) {
        const a = Math.atan2(w.homeY - w.y, w.homeX - w.x);
        w.vx = Math.cos(a) * 70; w.vy = Math.sin(a) * 70;
      }
    }
    w.x += w.vx * dt; w.y += w.vy * dt;
  }

  s.questId = QUESTS[s.questIdx].id;
  s.questProgress = questProgress(s);
  s.objective = objectiveFor(s);
  if (s.waypoint && Math.hypot(s.waypoint.x - p.x, s.waypoint.y - p.y) < 120) s.waypoint = null;
  const it = s.dialogue ? null : nearestInteractable();
  s.prompt = it ? it.label : null;
  if (s.festival && Math.random() < dt * 2.2)
    burst(p.x + (Math.random() - 0.5) * 700, p.y - 180 - Math.random() * 160, '#ffd166', 14, 130);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  handleClick();
  update(dt);
  drawWorld(g, s, cam);
  if (s.mode === 'title') { drawTitle(g, s, cam); if (s.showHelp) drawHud(g, { ...s, showMap: false, dialogue: null, prompt: null, toast: null }, cam); }
  else drawHud(g, s, cam);
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=cover|map|night|harbor poses a real scene.
function stageShot(name) {
  s.mode = 'play'; s.hasSave = false;
  const place = (x, y, heading, mounted) => {
    s.player.x = x; s.player.y = y; s.player.heading = heading;
    s.player.dir = Math.cos(heading) >= 0 ? 1 : -1;
    s.horse.mounted = mounted; s.horse.x = x + 70; s.horse.y = y; s.horse.dir = s.player.dir;
    cam.x = x; cam.y = y - 30;
  };
  if (name === 'cover') {
    s.questIdx = 5; s.shards = 2; s.coins = 27; s.starfruit = 4; s.relics = 6; s.dayT = 0.32;
    s.beaconsLit = new Set(['b1', 'b2', 'b3']);
    s.discovered = new Set(['village', 'windmill', 'elder', 'shrine', 'bridge', 'aurora', 'hollow']);
    place(1480, 1435, -0.4, true); cam.zoom = 0.92; s.prompt = 'E — Dismount Biscuit · M — Map';
    toast('💎 Relic recovered: Village Bell  (6/24)', 99);
  } else if (name === 'map') {
    s.questIdx = 5; s.shards = 2; s.coins = 32; s.starfruit = 5; s.relics = 7; s.dayT = 0.30;
    s.discovered = new Set(['village', 'windmill', 'elder', 'bridge', 'lighthouse', 'aurora', 'hollow', 'harbor', 'falls']);
    place(1500, 1445, 0, true); s.showMap = true; cam.zoom = 0.94;
  } else if (name === 'night') {
    s.questIdx = 4; s.beaconsLit = new Set(['b1', 'b2']); s.coins = 18; s.starfruit = 6; s.relics = 3; s.dayT = 0.78;
    s.discovered = new Set(['village', 'windmill', 'shrine', 'observatory', 'lighthouse', 'bridge', 'aurora']);
    s.flags.shrineLit = true;
    place(1965, 1175, -0.6, false); cam.zoom = 0.9; s.prompt = 'E — Talk · Space — Swing lantern';
    s.horse.x = 1875; s.horse.y = 1195; s.horse.dir = 1;
    toast('🔥 Observatory Beacon lit! (2/3)', 99);
  } else if (name === 'harbor') {
    s.questIdx = 6; s.beaconsLit = new Set(['b1', 'b2', 'b3']); s.coins = 44; s.starfruit = 8; s.relics = 9; s.dayT = 0.38;
    s.discovered = new Set(['village', 'windmill', 'shrine', 'caravan', 'cave', 'ruins', 'bridge', 'harbor', 'falls', 'hollow']);
    place(1760, 2010, -0.25, false); cam.zoom = 0.95;
    s.boat.mounted = true; s.boat.x = 1760; s.boat.y = 2010; s.boat.dir = 1;
    s.horse.x = 1650; s.horse.y = 2180; s.horse.dir = 1;
    s.prompt = '⛵ Sailing Skimmer · Shift — Catch the wind';
    toast('⚓ Moonlit Harbor ahead — ring the harbor bell!', 99);
  }
  s.questId = QUESTS[s.questIdx].id;
  s.questProgress = questProgress(s);
  s.objective = objectiveFor(s);
  s.night = Math.max(0, Math.min(1, (-Math.sin(s.dayT * Math.PI * 2) - 0.04) / 0.72));
}
if (shot) stageShot(shot);

// Built-in self-test (?selftest=1): exercises quests, biomes and objectives.
if (params.has('selftest')) {
  const checks = [];
  const ok = (name, cond) => checks.push({ name, pass: !!cond });
  ok('world has 14 landmarks', LANDMARKS.length === 14);
  ok('lake is water', biomeAt(1900, 1900) === 'water');
  ok('north is snow', biomeAt(2000, 200) === 'snow');
  ok('east is desert', biomeAt(3200, 1300) === 'desert');
  ok('west is forest', biomeAt(500, 1300) === 'forest');
  ok('southwest is marsh', biomeAt(700, 2300) === 'marsh');
  ok('north meadow is autumn', biomeAt(1300, 620) === 'autumn');
  ok('eight main quests plus free roam', QUESTS.length === 9);
  ok('six villagers to talk to', NPCS.length === 6);
  const t = freshState(); t.terrain = s.terrain;
  ok('talk quest needs Mira', !questComplete(t));
  t.flags.talkedToMira = true; ok('talk quest completes', questComplete(t));
  t.questIdx = 1; t.shards = 5; ok('shard quest completes at 5', questComplete(t));
  t.questIdx = 4; t.beaconsLit = new Set(['b1', 'b2', 'b3']);
  ok('beacon quest completes at 3', questComplete(t));
  t.questIdx = 2; ok('objective points at shrine', objectiveFor(t).label === 'Ember Shrine');
  t.questIdx = 5; t.relics = 8; ok('relic quest completes at 8', questComplete(t));
  t.questIdx = 6; t.flags.harborBell = true; ok('harbor quest completes at the bell', questComplete(t));
  ok('pickups include 12 starfruit', t.pickups.filter(p => p.kind === 'starfruit').length === 12);
  ok('pickups include 24 named relics', t.pickups.filter(p => p.kind === 'relic' && p.name).length === 24);
  ok('sailboat Skimmer waits at the dock', t.boat && !t.boat.mounted);
  ok('wolves spawned', t.wolves.length === 6);
  const pass = checks.every(c => c.pass);
  window.__emberSelftest = { pass, checks };
  document.title = 'Ember Vale selftest ' + (pass ? 'PASS' : 'FAIL') + ' ' + checks.filter(c => c.pass).length + '/' + checks.length;
  console.log('[ember-vale selftest]', pass ? 'PASS' : 'FAIL', checks);
}
window.__ember = { get state() { return s; }, cam, startGame, stageShot };
requestAnimationFrame(frame);
