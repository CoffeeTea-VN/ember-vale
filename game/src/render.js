// Ember Vale rendering: painterly top-down world with tall landmarks,
// soft shadows, animated water, day/night light and a golden route line.
import { WORLD, LANDMARKS, BEACONS, CHECKPOINTS } from './config.js';

export function makeCamera(w, h) { return { x: 1500, y: 1380, zoom: 1, w, h }; }
export function toScreen(cam, x, y) {
  return [(x - cam.x) * cam.zoom + cam.w / 2, (y - cam.y) * cam.zoom + cam.h / 2];
}
function visible(cam, x, y, m = 160) {
  const [sx, sy] = toScreen(cam, x, y);
  return sx > -m && sy > -m && sx < cam.w + m && sy < cam.h + m;
}
function shadow(g, x, y, rx, ry) {
  g.fillStyle = 'rgba(30,50,30,.28)';
  g.beginPath(); g.ellipse(x + rx * 0.35, y, rx, ry, 0, 0, 7); g.fill();
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function drawWorld(g, s, cam) {
  const z = cam.zoom;
  g.fillStyle = '#79c25f'; g.fillRect(0, 0, cam.w, cam.h);
  // Terrain crop (painted at half scale in world.js).
  const sx = (cam.x - cam.w / 2 / z) * 0.5, sy = (cam.y - cam.h / 2 / z) * 0.5;
  g.imageSmoothingEnabled = true;
  g.drawImage(s.terrain, sx, sy, cam.w / z * 0.5, cam.h / z * 0.5, 0, 0, cam.w, cam.h);
  drawWaterSparkle(g, s, cam);
  drawRoute(g, s, cam);

  // Everything with height draws back-to-front by its ground line.
  const drawables = [];
  for (const p of s.props) if (visible(cam, p.x, p.y)) drawables.push({ y: p.y, fn: () => drawProp(g, s, cam, p) });
  for (const l of LANDMARKS) if (visible(cam, l.x, l.y, 420)) drawables.push({ y: l.y + 40, fn: () => drawLandmark(g, s, cam, l) });
  for (const b of BEACONS) drawables.push({ y: b.y, fn: () => drawBeacon(g, s, cam, b) });
  if (s.questId === 'race') CHECKPOINTS.forEach((c, i) => drawables.push({ y: c.y, fn: () => drawCheckpoint(g, s, cam, c, i) }));
  for (const n of s.npcs) if (visible(cam, n.x, n.y)) drawables.push({ y: n.y, fn: () => drawPerson(g, cam, n.x, n.y, n.color, n.hat, 1, s.t, n.name) });
  for (const w of s.wolves) if (w.hp > 0 && visible(cam, w.x, w.y)) drawables.push({ y: w.y, fn: () => drawWolf(g, s, cam, w) });
  if (!s.horse.mounted) drawables.push({ y: s.horse.y, fn: () => drawHorse(g, s, cam, s.horse.x, s.horse.y, s.horse.dir, false) });
  if (!s.boat.mounted) drawables.push({ y: s.boat.y, fn: () => drawBoat(g, s, cam, s.boat.x, s.boat.y, s.boat.dir, false) });
  drawables.push({ y: s.player.y + 1, fn: () => drawPlayer(g, s, cam) });
  drawables.sort((a, b) => a.y - b.y).forEach(d => d.fn());

  drawPickups(g, s, cam);
  drawParticles(g, s, cam);
  drawCloudShadows(g, s, cam);
  drawLight(g, s, cam);
  drawObjectiveMarker(g, s, cam);
}

function drawWaterSparkle(g, s, cam) {
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = 1500 + ((i * 173) % 800), y = 1680 + ((i * 97) % 420);
    if (!visible(cam, x, y)) continue;
    const [sx, sy] = toScreen(cam, x + Math.sin(s.t * 1.3 + i) * 14, y);
    g.beginPath(); g.arc(sx, sy, (10 + (i % 4) * 5) * cam.zoom, 0.2, 2.4); g.stroke();
  }
}

function drawRoute(g, s, cam) {
  if (!s.objective) return;
  const [x1, y1] = toScreen(cam, s.player.x, s.player.y);
  const [x2, y2] = toScreen(cam, s.objective.x, s.objective.y);
  g.save();
  g.strokeStyle = 'rgba(255,184,77,.9)'; g.lineWidth = 4; g.setLineDash([14, 12]);
  g.lineDashOffset = -s.t * 46;
  g.beginPath(); g.moveTo(x1, y1);
  g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - 40, x2, y2); g.stroke();
  g.restore();
}

function drawProp(g, s, cam, p) {
  const [x, y] = toScreen(cam, p.x, p.y), z = cam.zoom * p.s;
  if (p.kind === 'pine' || p.kind === 'snowPine') {
    shadow(g, x, y, 30 * z, 9 * z);
    g.fillStyle = '#6b4a2b'; g.fillRect(x - 4 * z, y - 26 * z, 8 * z, 26 * z);
    const cols = p.kind === 'snowPine' ? ['#2e6b4f', '#3a8563', '#eaf7ff'] : ['#256b3a', '#2f8a49', '#45a85c'];
    cols.forEach((c, i) => {
      g.fillStyle = c; g.beginPath();
      const w = (44 - i * 11) * z, top = y - (52 + i * 30) * z;
      g.moveTo(x - w, y - 18 * z - i * 26 * z); g.lineTo(x, top); g.lineTo(x + w, y - 18 * z - i * 26 * z);
      g.closePath(); g.fill();
    });
  } else if (p.kind === 'oak') {
    shadow(g, x, y, 42 * z, 12 * z);
    g.fillStyle = '#7a5230'; g.fillRect(x - 6 * z, y - 40 * z, 12 * z, 42 * z);
    const sway = Math.sin(s.t * 1.1 + p.x) * 2 * z;
    [['#2f8a49', 0, -78, 46], ['#45a85c', -30, -58, 34], ['#5cb96b', 30, -60, 36], ['#79c96f', 0, -100, 34]]
      .forEach(([c, dx, dy, r]) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * z + sway, y + dy * z, r * z, 0, 7); g.fill(); });
    g.fillStyle = '#ffb84d';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.sin(i * 2.4 + p.y) * 34 * z, y - (60 + (i % 3) * 22) * z, 4 * z, 0, 7); g.fill(); }
  } else if (p.kind === 'cactus') {
    shadow(g, x, y, 20 * z, 7 * z);
    g.fillStyle = '#3d9970';
    roundRect(g, x - 9 * z, y - 74 * z, 18 * z, 76 * z, 9 * z); g.fill();
    roundRect(g, x - 30 * z, y - 56 * z, 12 * z, 34 * z, 6 * z); g.fill();
    roundRect(g, x + 18 * z, y - 66 * z, 12 * z, 40 * z, 6 * z); g.fill();
    g.fillStyle = '#ff8fab'; g.beginPath(); g.arc(x, y - 78 * z, 6 * z, 0, 7); g.fill();
  } else if (p.kind === 'peak' || p.kind === 'rock' || p.kind === 'duneRock') {
    const h = (p.kind === 'peak' ? 120 : 44) * z, w = (p.kind === 'peak' ? 78 : 40) * z;
    shadow(g, x, y, w * 0.8, 10 * z);
    g.fillStyle = p.kind === 'duneRock' ? '#c99e63' : '#8d99ae';
    g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.25, y - h * 0.65); g.lineTo(x, y - h);
    g.lineTo(x + w * 0.55, y - h * 0.45); g.lineTo(x + w, y); g.closePath(); g.fill();
    g.fillStyle = p.kind === 'peak' ? '#ffffff' : 'rgba(255,255,255,.35)';
    g.beginPath(); g.moveTo(x - w * 0.28, y - h * 0.72); g.lineTo(x, y - h); g.lineTo(x + w * 0.3, y - h * 0.68);
    g.lineTo(x + w * 0.08, y - h * 0.6); g.lineTo(x - w * 0.1, y - h * 0.66); g.closePath(); g.fill();
  } else if (p.kind === 'autumnOak') {
    shadow(g, x, y, 42 * z, 12 * z);
    g.fillStyle = '#6b4630'; g.fillRect(x - 6 * z, y - 40 * z, 12 * z, 42 * z);
    const sway = Math.sin(s.t * 1.2 + p.x) * 2 * z;
    [['#c2571b', 0, -78, 46], ['#e07b2a', -30, -58, 34], ['#eda13c', 30, -60, 36], ['#b84a39', 0, -100, 34]]
      .forEach(([c, dx, dy, r]) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * z + sway, y + dy * z, r * z, 0, 7); g.fill(); });
    g.fillStyle = 'rgba(224,123,42,.8)';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + Math.sin(s.t + i * 2.1 + p.y) * 40 * z, y - (30 + (i * 17 + s.t * 9) % 60) * z, 4 * z, 0, 7); g.fill(); }
  } else if (p.kind === 'reed') {
    g.strokeStyle = '#3f7d4e'; g.lineWidth = 4 * z; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(x + i * 9 * z, y);
      g.quadraticCurveTo(x + i * 11 * z, y - 34 * z, x + (i * 13 + Math.sin(s.t * 1.6 + p.x + i) * 5) * z, y - 58 * z); g.stroke();
    }
    g.fillStyle = '#8a6b42'; g.beginPath(); g.ellipse(x, y - 52 * z, 5 * z, 12 * z, 0, 0, 7); g.fill();
  } else if (p.kind === 'mushroom') {
    shadow(g, x, y, 26 * z, 8 * z);
    g.fillStyle = '#f3e5c8'; roundRect(g, x - 8 * z, y - 34 * z, 16 * z, 34 * z, 7 * z); g.fill();
    g.fillStyle = '#7c5cbf'; g.beginPath(); g.ellipse(x, y - 36 * z, 34 * z, 20 * z, 0, Math.PI, 0); g.fill();
    g.fillStyle = 'rgba(190,242,100,.85)';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.sin(i * 2.6 + p.y) * 20 * z, y - (42 + (i % 3) * 7) * z, 3.4 * z, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(190,242,100,.16)'; g.beginPath(); g.arc(x, y - 40 * z, 42 * z, 0, 7); g.fill();
  } else if (p.kind === 'flowers') {
    const cols = ['#ff8fab', '#ffd166', '#ffffff', '#c77dff'];
    for (let i = 0; i < 9; i++) {
      g.fillStyle = cols[(i + Math.floor(p.hue * 4)) % 4];
      g.beginPath(); g.arc(x + Math.sin(i * 2.7 + p.x) * 30 * z, y + Math.cos(i * 3.1) * 12 * z, 4.5 * z, 0, 7); g.fill();
    }
  }
}

function house(g, cam, x, y, w, h, wall, roof) {
  const [sx, sy] = toScreen(cam, x, y), z = cam.zoom;
  shadow(g, sx, sy, w * 0.62 * z, 14 * z);
  g.fillStyle = wall; g.fillRect(sx - w / 2 * z, sy - h * z, w * z, h * z);
  g.fillStyle = roof; g.beginPath();
  g.moveTo(sx - (w / 2 + 16) * z, sy - h * z); g.lineTo(sx, sy - (h + w * 0.52) * z);
  g.lineTo(sx + (w / 2 + 16) * z, sy - h * z); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath();
  g.moveTo(sx, sy - (h + w * 0.52) * z); g.lineTo(sx + (w / 2 + 16) * z, sy - h * z); g.lineTo(sx, sy - h * z);
  g.closePath(); g.fill();
  g.fillStyle = '#5b3a24'; roundRect(g, sx - 13 * z, sy - 44 * z, 26 * z, 44 * z, 10 * z); g.fill();
  g.fillStyle = '#ffe9a8';
  g.fillRect(sx - (w / 2 - 14) * z, sy - (h - 18) * z, 20 * z, 20 * z);
  g.fillRect(sx + (w / 2 - 34) * z, sy - (h - 18) * z, 20 * z, 20 * z);
}

function drawLandmark(g, s, cam, l) {
  const [x, y] = toScreen(cam, l.x, l.y), z = cam.zoom;
  if (l.id === 'village') {
    house(g, cam, l.x - 190, l.y - 40, 130, 92, '#fff1d6', '#b84a39');
    house(g, cam, l.x + 185, l.y - 60, 120, 86, '#ffe3c2', '#2a7f8f');
    house(g, cam, l.x - 150, l.y + 120, 112, 80, '#f7e8ff', '#7b4b94');
    house(g, cam, l.x + 165, l.y + 115, 126, 88, '#e8f6df', '#3f8f4f');
    house(g, cam, l.x, l.y - 150, 150, 104, '#fff6df', '#d97742');
    // Festival lantern strings across the plaza.
    for (let row = 0; row < 3; row++) {
      const y0 = y - (120 - row * 62) * z;
      g.strokeStyle = 'rgba(60,40,20,.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 250 * z, y0); g.quadraticCurveTo(x, y0 + 46 * z, x + 250 * z, y0); g.stroke();
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, lx = x + (-250 + 500 * t) * z, ly = y0 + Math.sin(t * Math.PI) * 40 * z;
        const lit = true;
        g.fillStyle = lit ? ['#ffb84d', '#ff7a45', '#ffd166', '#ff8fab'][i % 4] : '#cbb9a0';
        g.beginPath(); g.ellipse(lx, ly + 12 * z, 9 * z, 12 * z, 0, 0, 7); g.fill();
        if (lit) { g.fillStyle = 'rgba(255,190,90,.18)'; g.beginPath(); g.arc(lx, ly + 12 * z, 17 * z, 0, 7); g.fill(); }
      }
    }
  } else if (l.id === 'windmill') {
    shadow(g, x, y + 30 * z, 70 * z, 16 * z);
    g.fillStyle = '#f3e5c8'; g.beginPath();
    g.moveTo(x - 52 * z, y + 34 * z); g.lineTo(x - 30 * z, y - 170 * z); g.lineTo(x + 30 * z, y - 170 * z);
    g.lineTo(x + 52 * z, y + 34 * z); g.closePath(); g.fill();
    g.fillStyle = '#b84a39'; g.beginPath();
    g.moveTo(x - 44 * z, y - 168 * z); g.lineTo(x, y - 222 * z); g.lineTo(x + 44 * z, y - 168 * z); g.closePath(); g.fill();
    const a = s.t * 0.7;
    g.fillStyle = '#fff6df'; g.strokeStyle = '#8a6b42'; g.lineWidth = 3 * z;
    for (let i = 0; i < 4; i++) {
      const ang = a + i * Math.PI / 2, ex = x + Math.cos(ang) * 118 * z, ey = y - 168 * z + Math.sin(ang) * 118 * z;
      g.beginPath(); g.moveTo(x, y - 168 * z); g.lineTo(ex, ey); g.stroke();
      g.save(); g.translate(ex, ey); g.rotate(ang + 0.5);
      g.fillRect(-10 * z, -34 * z, 20 * z, 62 * z); g.restore();
    }
    g.fillStyle = '#5b3a24'; g.beginPath(); g.arc(x, y - 168 * z, 13 * z, 0, 7); g.fill();
  } else if (l.id === 'shrine') {
    for (const dx of [-90, 90]) {
      g.fillStyle = '#a63d2a'; g.fillRect(x + (dx - 12) * z, y - 150 * z, 24 * z, 190 * z);
    }
    g.fillStyle = '#c94f30'; roundRect(g, x - 150 * z, y - 188 * z, 300 * z, 30 * z, 12 * z); g.fill();
    roundRect(g, x - 118 * z, y - 132 * z, 236 * z, 20 * z, 9 * z); g.fill();
    const flame = 1 + Math.sin(s.t * 6) * 0.12;
    g.fillStyle = 'rgba(255,150,60,.30)'; g.beginPath(); g.arc(x, y - 40 * z, 74 * z * flame, 0, 7); g.fill();
    g.fillStyle = '#ff7a45'; g.beginPath(); g.ellipse(x, y - 42 * z, 30 * z, 52 * z * flame, 0, 0, 7); g.fill();
    g.fillStyle = '#ffd166'; g.beginPath(); g.ellipse(x, y - 30 * z, 16 * z, 32 * z * flame, 0, 0, 7); g.fill();
    g.fillStyle = '#6b4a2b'; g.fillRect(x - 52 * z, y + 8 * z, 104 * z, 18 * z);
  } else if (l.id === 'elder') {
    shadow(g, x, y + 20 * z, 130 * z, 26 * z);
    g.fillStyle = '#5d4028'; g.beginPath();
    g.moveTo(x - 34 * z, y + 24 * z); g.quadraticCurveTo(x - 18 * z, y - 130 * z, x - 70 * z, y - 190 * z);
    g.lineTo(x - 30 * z, y - 200 * z); g.quadraticCurveTo(x, y - 140 * z, x + 34 * z, y - 205 * z);
    g.lineTo(x + 72 * z, y - 190 * z); g.quadraticCurveTo(x + 22 * z, y - 120 * z, x + 36 * z, y + 24 * z);
    g.closePath(); g.fill();
    [['#256b3a', 0, -250, 118], ['#2f8a49', -95, -205, 84], ['#45a85c', 95, -208, 88], ['#5cb96b', 0, -310, 82]]
      .forEach(([c, dx, dy, r]) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * z, y + dy * z, r * z, 0, 7); g.fill(); });
    g.fillStyle = '#ffd166';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(x + Math.sin(i * 2.9) * 105 * z, y - (215 + (i % 4) * 34) * z, 6 * z, 0, 7); g.fill(); }
  } else if (l.id === 'lighthouse') {
    shadow(g, x, y + 26 * z, 60 * z, 14 * z);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#e63946' : '#fff6df';
      const w1 = (58 - i * 6) * z, w2 = (52 - i * 6) * z, y1 = y + 26 * z - i * 52 * z;
      g.beginPath(); g.moveTo(x - w1, y1); g.lineTo(x - w2, y1 - 52 * z); g.lineTo(x + w2, y1 - 52 * z);
      g.lineTo(x + w1, y1); g.closePath(); g.fill();
    }
    g.fillStyle = '#ffd166'; g.fillRect(x - 24 * z, y - 268 * z, 48 * z, 36 * z);
    g.fillStyle = '#1d3557'; g.beginPath();
    g.moveTo(x - 36 * z, y - 268 * z); g.lineTo(x, y - 306 * z); g.lineTo(x + 36 * z, y - 268 * z); g.closePath(); g.fill();
    if (s.night > 0.25) {
      const a = Math.sin(s.t * 0.5) * 0.7;
      g.fillStyle = 'rgba(255,230,150,.30)'; g.beginPath();
      g.moveTo(x, y - 250 * z);
      g.lineTo(x + Math.cos(a) * 430 * z, y - 250 * z + Math.sin(a) * 150 * z - 60 * z);
      g.lineTo(x + Math.cos(a) * 430 * z, y - 250 * z + Math.sin(a) * 150 * z + 60 * z);
      g.closePath(); g.fill();
    }
  } else if (l.id === 'bridge') {
    g.fillStyle = '#8a6b42'; roundRect(g, x - 270 * z, y - 34 * z, 540 * z, 68 * z, 18 * z); g.fill();
    g.fillStyle = '#c99e63';
    for (let i = 0; i < 12; i++) g.fillRect(x + (-252 + i * 44) * z, y - 30 * z, 34 * z, 60 * z);
    g.strokeStyle = '#6b4a2b'; g.lineWidth = 7 * z;
    g.beginPath(); g.moveTo(x - 270 * z, y - 44 * z); g.quadraticCurveTo(x, y - 92 * z, x + 270 * z, y - 44 * z); g.stroke();
    g.beginPath(); g.moveTo(x - 270 * z, y + 44 * z); g.quadraticCurveTo(x, y + 86 * z, x + 270 * z, y + 44 * z); g.stroke();
  } else if (l.id === 'ruins') {
    for (const [dx, h, tilt] of [[-150, 150, -0.06], [-70, 210, 0.03], [20, 120, 0.1], [105, 185, -0.04], [180, 90, 0.14]]) {
      g.save(); g.translate(x + dx * z, y + 30 * z); g.rotate(tilt);
      g.fillStyle = '#cfc4ae'; g.fillRect(-24 * z, -h * z, 48 * z, h * z);
      g.fillStyle = '#e6dcc4'; g.fillRect(-32 * z, -h * z - 16 * z, 64 * z, 18 * z);
      g.fillStyle = 'rgba(90,80,60,.35)';
      for (let i = 1; i < 4; i++) g.fillRect(-24 * z, -h * z + i * h / 4 * z, 48 * z, 4 * z);
      g.restore();
    }
    g.fillStyle = '#7ee08a';
    for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(x + Math.sin(i * 3.7) * 170 * z, y - (40 + (i % 5) * 36) * z, 12 * z, 0, 7); g.fill(); }
  } else if (l.id === 'observatory') {
    house(g, cam, l.x, l.y + 10, 150, 92, '#e8ecf7', '#3a2e5c');
    g.fillStyle = '#cfd8f2'; g.beginPath(); g.arc(x, y - 120 * z, 66 * z, Math.PI, 0); g.fill();
    g.save(); g.translate(x + 26 * z, y - 138 * z); g.rotate(-0.7);
    g.fillStyle = '#ffd166'; roundRect(g, -14 * z, -118 * z, 28 * z, 128 * z, 10 * z); g.fill();
    g.fillStyle = '#1d3557'; g.fillRect(-18 * z, -128 * z, 36 * z, 20 * z); g.restore();
  } else if (l.id === 'caravan') {
    for (const [dx, dy, c] of [[-160, 30, '#f4a261'], [0, -30, '#e76f51'], [165, 36, '#f2cc8f']]) {
      const [tx, ty] = toScreen(cam, l.x + dx, l.y + dy);
      shadow(g, tx, ty + 30 * z, 92 * z, 16 * z);
      g.fillStyle = c; g.beginPath();
      g.moveTo(tx - 96 * z, ty + 32 * z); g.quadraticCurveTo(tx, ty - 128 * z, tx + 96 * z, ty + 32 * z);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath();
      g.moveTo(tx, ty - 104 * z); g.quadraticCurveTo(tx + 50 * z, ty - 40 * z, tx + 96 * z, ty + 32 * z);
      g.lineTo(tx + 30 * z, ty + 32 * z); g.quadraticCurveTo(tx + 22 * z, ty - 50 * z, tx, ty - 104 * z); g.fill();
      g.fillStyle = '#5b3a24'; g.beginPath();
      g.moveTo(tx - 24 * z, ty + 32 * z); g.quadraticCurveTo(tx, ty - 44 * z, tx + 24 * z, ty + 32 * z); g.closePath(); g.fill();
    }
  } else if (l.id === 'cave') {
    shadow(g, x, y + 30 * z, 150 * z, 24 * z);
    g.fillStyle = '#6d7a94'; g.beginPath();
    g.moveTo(x - 180 * z, y + 34 * z); g.lineTo(x - 90 * z, y - 170 * z); g.lineTo(x + 10 * z, y - 235 * z);
    g.lineTo(x + 120 * z, y - 150 * z); g.lineTo(x + 185 * z, y + 34 * z); g.closePath(); g.fill();
    g.fillStyle = '#141a2a'; g.beginPath();
    g.moveTo(x - 62 * z, y + 34 * z); g.quadraticCurveTo(x, y - 130 * z, x + 62 * z, y + 34 * z); g.closePath(); g.fill();
    for (const [dx, dy, h] of [[-120, 10, 92], [118, 16, 76], [-86, 30, 52], [88, 34, 46]]) {
      g.fillStyle = '#9be7ff'; g.beginPath();
      g.moveTo(x + (dx - 17) * z, y + dy * z); g.lineTo(x + dx * z, y + (dy - h) * z);
      g.lineTo(x + (dx + 17) * z, y + dy * z); g.closePath(); g.fill();
      g.fillStyle = 'rgba(155,231,255,.3)'; g.beginPath(); g.arc(x + dx * z, y + (dy - h / 2) * z, 34 * z, 0, 7); g.fill();
    }
  } else if (l.id === 'aurora') {
    shadow(g, x, y + 30 * z, 150 * z, 22 * z);
    g.fillStyle = '#7d8aa5'; g.beginPath();
    g.moveTo(x - 175 * z, y + 34 * z); g.lineTo(x - 60 * z, y - 190 * z); g.lineTo(x, y - 300 * z);
    g.lineTo(x + 80 * z, y - 170 * z); g.lineTo(x + 180 * z, y + 34 * z); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath();
    g.moveTo(x - 52 * z, y - 222 * z); g.lineTo(x, y - 300 * z); g.lineTo(x + 56 * z, y - 216 * z);
    g.lineTo(x + 18 * z, y - 196 * z); g.lineTo(x - 16 * z, y - 208 * z); g.closePath(); g.fill();
    // Aurora ribbons ripple over the peak, day or night.
    for (let band = 0; band < 3; band++) {
      g.strokeStyle = ['rgba(94,234,212,.55)', 'rgba(167,139,250,.45)', 'rgba(190,242,100,.4)'][band];
      g.lineWidth = (16 - band * 4) * z; g.lineCap = 'round'; g.beginPath();
      for (let i = 0; i <= 20; i++) {
        const px = x + (-260 + i * 26) * z;
        const py = y - (330 + band * 34 + Math.sin(s.t * 0.9 + i * 0.55 + band) * 22) * z;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.stroke();
    }
  } else if (l.id === 'hollow') {
    shadow(g, x, y + 24 * z, 140 * z, 22 * z);
    for (const [dx, h, c] of [[-130, 120, '#7c5cbf'], [-40, 180, '#9d6bd8'], [60, 140, '#5ea8a0'], [145, 96, '#7c5cbf']]) {
      g.fillStyle = '#f3e5c8'; roundRect(g, x + (dx - 17) * z, y + 24 * z - h * z, 34 * z, h * z, 14 * z); g.fill();
      g.fillStyle = c; g.beginPath(); g.ellipse(x + dx * z, y + 24 * z - h * z, (h * 0.52) * z, (h * 0.3) * z, 0, Math.PI, 0); g.fill();
      g.fillStyle = 'rgba(190,242,100,.9)';
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + (dx + Math.sin(i * 2.8 + dx) * h * 0.32) * z, y + (6 - h + (i % 3) * 12) * z, 4.5 * z, 0, 7); g.fill(); }
    }
    for (let i = 0; i < 22; i++) {
      const fx = x + Math.sin(i * 3.1 + s.t * 0.8) * 190 * z, fy = y - (40 + (i * 37) % 170 + Math.sin(s.t * 2 + i) * 12) * z;
      g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.t * 2.4 + i * 1.7));
      g.fillStyle = '#e9ffb0'; g.beginPath(); g.arc(fx, fy, 3.6 * z, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  } else if (l.id === 'harbor') {
    house(g, cam, l.x - 175, l.y - 30, 118, 84, '#e0f2fe', '#164e63');
    house(g, cam, l.x + 180, l.y - 46, 112, 80, '#fff1d6', '#b84a39');
    // Timber dock reaching south, moored boats bobbing beside it.
    g.fillStyle = '#8a6b42'; g.fillRect(x - 26 * z, y + 30 * z, 52 * z, 190 * z);
    g.fillStyle = '#c99e63';
    for (let i = 0; i < 6; i++) g.fillRect(x - 26 * z, y + (42 + i * 30) * z, 52 * z, 8 * z);
    drawBoat(g, s, cam, l.x - 130, l.y + 150, 1, false);
    drawBoat(g, s, cam, l.x + 140, l.y + 185, -1, false);
    // The harbor bell tower.
    g.fillStyle = '#a8b6c8'; g.fillRect(x - 26 * z, y - 190 * z, 52 * z, 220 * z);
    g.fillStyle = '#164e63'; g.beginPath();
    g.moveTo(x - 44 * z, y - 190 * z); g.lineTo(x, y - 252 * z); g.lineTo(x + 44 * z, y - 190 * z); g.closePath(); g.fill();
    const sway = Math.sin(s.t * 1.8) * 0.16;
    g.save(); g.translate(x, y - 178 * z); g.rotate(sway);
    g.fillStyle = '#ffd166'; g.beginPath();
    g.moveTo(-22 * z, 34 * z); g.quadraticCurveTo(-20 * z, -16 * z, 0, -22 * z);
    g.quadraticCurveTo(20 * z, -16 * z, 22 * z, 34 * z); g.closePath(); g.fill();
    g.fillStyle = '#b8860b'; g.beginPath(); g.arc(0, 42 * z, 8 * z, 0, 7); g.fill(); g.restore();
  } else if (l.id === 'falls') {
    shadow(g, x, y + 34 * z, 150 * z, 22 * z);
    g.fillStyle = '#7d8aa5'; g.beginPath();
    g.moveTo(x - 180 * z, y + 38 * z); g.lineTo(x - 120 * z, y - 210 * z); g.lineTo(x + 130 * z, y - 210 * z);
    g.lineTo(x + 185 * z, y + 38 * z); g.closePath(); g.fill();
    g.fillStyle = '#5ea86b'; g.fillRect(x - 128 * z, y - 228 * z, 266 * z, 24 * z);
    // Three falling sheets with moving foam streaks.
    for (const [dx, w] of [[-58, 44], [0, 58], [60, 40]]) {
      const grad = g.createLinearGradient(0, y - 210 * z, 0, y + 40 * z);
      grad.addColorStop(0, 'rgba(186,240,255,.95)'); grad.addColorStop(1, 'rgba(63,167,214,.9)');
      g.fillStyle = grad; g.fillRect(x + (dx - w / 2) * z, y - 208 * z, w * z, 246 * z);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3 * z;
      for (let i = 0; i < 4; i++) {
        const fy = y - 200 * z + ((s.t * 260 + i * 64 + dx) % 240) * z;
        g.beginPath(); g.moveTo(x + (dx - w / 3 + i * w / 5) * z, fy); g.lineTo(x + (dx - w / 3 + i * w / 5) * z, fy + 30 * z); g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath(); g.ellipse(x, y + 44 * z, 130 * z, 26 * z, 0, 0, 7); g.fill();
    // Rainbow in the spray.
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = ['rgba(255,107,107,.5)', 'rgba(255,209,102,.5)', 'rgba(126,224,138,.5)', 'rgba(125,211,252,.5)'][i];
      g.lineWidth = 7 * z; g.beginPath(); g.arc(x, y + 40 * z, (150 - i * 12) * z, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    }
  }
  // Name plate so landmarks read at a glance, even shrunk.
  g.font = `700 ${Math.max(13, 17 * z)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  const label = `${l.icon} ${l.name}`;
  const w = g.measureText(label).width + 22;
  g.fillStyle = 'rgba(29,36,51,.72)'; roundRect(g, x - w / 2, y + 52 * z, w, 28, 14); g.fill();
  g.fillStyle = '#fff6df'; g.fillText(label, x, y + 52 * z + 20);
}

function drawBeacon(g, s, cam, b) {
  const [x, y] = toScreen(cam, b.x, b.y), z = cam.zoom, lit = s.beaconsLit.has(b.id);
  g.fillStyle = '#8d99ae'; g.fillRect(x - 10 * z, y - 92 * z, 20 * z, 96 * z);
  g.fillStyle = '#5b3a24'; g.beginPath(); g.ellipse(x, y - 100 * z, 30 * z, 12 * z, 0, 0, 7); g.fill();
  if (lit) {
    const f = 1 + Math.sin(s.t * 7 + b.x) * 0.15;
    g.fillStyle = 'rgba(255,170,70,.32)'; g.beginPath(); g.arc(x, y - 128 * z, 62 * z, 0, 7); g.fill();
    g.fillStyle = '#ff7a45'; g.beginPath(); g.ellipse(x, y - 126 * z, 20 * z, 38 * z * f, 0, 0, 7); g.fill();
    g.fillStyle = '#ffd166'; g.beginPath(); g.ellipse(x, y - 116 * z, 10 * z, 22 * z * f, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,220,150,.20)';
    g.beginPath(); g.moveTo(x - 12 * z, y - 140 * z); g.lineTo(x + 12 * z, y - 140 * z);
    g.lineTo(x + 46 * z, y - 430 * z); g.lineTo(x - 46 * z, y - 430 * z); g.closePath(); g.fill();
  }
}

function drawCheckpoint(g, s, cam, c, i) {
  const [x, y] = toScreen(cam, c.x, c.y), z = cam.zoom;
  const active = i === s.checkpointIdx, done = i < s.checkpointIdx;
  g.strokeStyle = done ? '#7ee08a' : active ? '#ffd166' : 'rgba(255,255,255,.55)';
  g.lineWidth = 6 * z; g.setLineDash([12, 9]); g.lineDashOffset = -s.t * 30;
  g.beginPath(); g.arc(x, y, (active ? 74 + Math.sin(s.t * 4) * 6 : 62) * z, 0, 7); g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#5b3a24'; g.fillRect(x - 3 * z, y - 96 * z, 6 * z, 96 * z);
  g.fillStyle = done ? '#45a85c' : '#e63946'; g.beginPath();
  g.moveTo(x, y - 96 * z); g.lineTo(x + 52 * z, y - 80 * z); g.lineTo(x, y - 62 * z); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.font = `800 ${22 * z}px system-ui`; g.textAlign = 'center';
  g.fillText(String(i + 1), x + 16 * z, y - 72 * z);
}

export function drawPerson(g, cam, wx, wy, coat, hat, dir, t, name) {
  const [x, y] = toScreen(cam, wx, wy), z = cam.zoom;
  const bob = Math.sin(t * 2.2 + wx) * 2 * z;
  shadow(g, x, y + 4 * z, 20 * z, 7 * z);
  g.fillStyle = coat; roundRect(g, x - 15 * z, y - 52 * z + bob, 30 * z, 48 * z, 12 * z); g.fill();
  g.fillStyle = '#f2c29b'; g.beginPath(); g.arc(x, y - 66 * z + bob, 15 * z, 0, 7); g.fill();
  g.fillStyle = hat; g.beginPath(); g.ellipse(x, y - 76 * z + bob, 24 * z, 8 * z, 0, 0, 7); g.fill();
  g.fillRect(x - 13 * z, y - 94 * z + bob, 26 * z, 18 * z);
  g.fillStyle = '#1d2433';
  g.beginPath(); g.arc(x - 5 * z, y - 66 * z + bob, 2.2 * z, 0, 7); g.arc(x + 5 * z, y - 66 * z + bob, 2.2 * z, 0, 7); g.fill();
  if (name) {
    g.font = `600 ${Math.max(11, 13 * z)}px system-ui`; g.textAlign = 'center';
    const w = g.measureText(name).width + 16;
    g.fillStyle = 'rgba(29,36,51,.62)'; roundRect(g, x - w / 2, y - 128 * z, w, 22, 11); g.fill();
    g.fillStyle = '#fff6df'; g.fillText(name, x, y - 128 * z + 16);
  }
}

function drawHorse(g, s, cam, wx, wy, dir, ridden) {
  const [x, y] = toScreen(cam, wx, wy), z = cam.zoom;
  const gallop = ridden && s.player.moving ? Math.sin(s.t * 11) * 5 * z : 0;
  shadow(g, x, y + 8 * z, 52 * z, 13 * z);
  g.save(); g.translate(x, y + gallop * 0.4); g.scale(dir * z, z);
  g.strokeStyle = '#7a4a2b'; g.lineWidth = 9; g.lineCap = 'round';
  const legSwing = ridden && s.player.moving ? Math.sin(s.t * 11) * 16 : 0;
  for (const [lx, ph] of [[-34, 0], [-24, 2], [30, 3], [40, 1]]) {
    g.beginPath(); g.moveTo(lx, -34); g.lineTo(lx + Math.sin(s.t * 11 + ph) * (ridden && s.player.moving ? 15 : 0), 4); g.stroke();
  }
  g.fillStyle = '#a9713f'; g.beginPath(); g.ellipse(0, -48, 56, 27, 0, 0, 7); g.fill();
  g.fillStyle = '#8a5a30'; g.beginPath(); g.ellipse(4, -42, 50, 20, 0, 0, 7); g.fill();
  g.save(); g.translate(48, -66); g.rotate(0.5);
  g.fillStyle = '#a9713f'; roundRect(g, -13, -34, 27, 62, 12); g.fill();
  g.fillStyle = '#5b3a24'; g.fillRect(-16, -40, 12, 58);
  g.restore();
  g.fillStyle = '#b84a39'; roundRect(g, -24, -82, 48, 20, 8); g.fill();
  g.fillStyle = '#ffd166'; g.fillRect(-24, -66, 48, 6);
  g.strokeStyle = '#5b3a24'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(-54, -58); g.quadraticCurveTo(-76, -30 + gallop, -68, 2); g.stroke();
  g.fillStyle = '#1d2433'; g.beginPath(); g.arc(58, -82, 3.4, 0, 7); g.fill();
  g.restore();
  if (!ridden) {
    g.font = `700 ${Math.max(12, 14 * z)}px system-ui`; g.textAlign = 'center';
    g.fillStyle = 'rgba(29,36,51,.65)'; roundRect(g, x - 52, y - 128 * z, 104, 24, 12); g.fill();
    g.fillStyle = '#ffe9a8'; g.fillText('🐴 Biscuit · E', x, y - 128 * z + 17);
  }
}

function drawBoat(g, s, cam, wx, wy, dir, ridden) {
  const [x, y] = toScreen(cam, wx, wy), z = cam.zoom;
  const bob = Math.sin(s.t * 2.1 + wx * 0.01) * 4 * z;
  g.fillStyle = 'rgba(20,60,90,.30)';
  g.beginPath(); g.ellipse(x, y + 26 * z, 78 * z, 16 * z, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3 * z;
  g.beginPath(); g.ellipse(x, y + 24 * z, (86 + Math.sin(s.t * 2.4) * 8) * z, 18 * z, 0, 0.15, Math.PI - 0.15); g.stroke();
  g.save(); g.translate(x, y + bob); g.scale(dir * z, z);
  // Hull with a painted stripe and a curled prow.
  g.fillStyle = '#8a5a30'; g.beginPath();
  g.moveTo(-72, -6); g.lineTo(62, -6); g.quadraticCurveTo(88, -18, 92, -44);
  g.lineTo(74, -40); g.quadraticCurveTo(66, -24, 48, 16); g.lineTo(-44, 18);
  g.quadraticCurveTo(-66, 12, -72, -6); g.closePath(); g.fill();
  g.fillStyle = '#2a7f8f'; g.fillRect(-66, -14, 138, 10);
  g.fillStyle = '#c99e63'; g.fillRect(-58, -8, 116, 7);
  // Mast, striped sail and a lantern at the stern.
  g.fillStyle = '#5b3a24'; g.fillRect(-4, -148, 8, 142);
  const billow = Math.sin(s.t * 2.6) * 7;
  g.fillStyle = '#fff6df'; g.beginPath();
  g.moveTo(6, -142); g.quadraticCurveTo(84 + billow, -96, 12, -34); g.closePath(); g.fill();
  g.fillStyle = '#e63946'; g.beginPath();
  g.moveTo(6, -118); g.quadraticCurveTo(60 + billow * 0.7, -92, 9, -62); g.closePath(); g.fill();
  g.fillStyle = '#ffe9a8'; g.beginPath();
  g.moveTo(-8, -136); g.quadraticCurveTo(-66 - billow, -92, -11, -38); g.closePath(); g.fill();
  g.fillStyle = '#ffb84d'; g.beginPath();
  g.moveTo(0, -152); g.lineTo(34, -144); g.lineTo(0, -134); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,190,90,.35)'; g.beginPath(); g.arc(-62, -34, 26, 0, 7); g.fill();
  g.fillStyle = '#ffd166'; roundRect(g, -69, -46, 14, 22, 5); g.fill();
  g.restore();
  if (!ridden) {
    g.font = `700 ${Math.max(12, 14 * z)}px system-ui`; g.textAlign = 'center';
    g.fillStyle = 'rgba(29,36,51,.65)'; roundRect(g, x - 62, y - 196 * z, 124, 24, 12); g.fill();
    g.fillStyle = '#ffe9a8'; g.fillText('⛵ Skimmer · E', x, y - 196 * z + 17);
  }
}

function drawPlayer(g, s, cam) {
  const p = s.player;
  if (s.boat.mounted) {
    drawBoat(g, s, cam, p.x, p.y, p.dir, true);
    const [x, y] = toScreen(cam, p.x, p.y), z = cam.zoom;
    const bob = Math.sin(s.t * 2.1 + p.x * 0.01) * 4 * z;
    g.fillStyle = '#2a7f8f'; roundRect(g, x - 15 * z, y - 66 * z + bob, 30 * z, 46 * z, 12 * z); g.fill();
    g.fillStyle = '#f2c29b'; g.beginPath(); g.arc(x, y - 80 * z + bob, 15 * z, 0, 7); g.fill();
    g.fillStyle = '#ffb84d'; g.beginPath(); g.ellipse(x, y - 90 * z + bob, 25 * z, 8 * z, 0, 0, 7); g.fill();
    g.fillRect(x - 13 * z, y - 108 * z + bob, 26 * z, 18 * z);
    drawLantern(g, s, x + 30 * z * p.dir, y - 44 * z + bob, z);
    return;
  }
  if (s.horse.mounted) {
    drawHorse(g, s, cam, p.x, p.y, p.dir, true);
    const [x, y] = toScreen(cam, p.x, p.y), z = cam.zoom;
    const bob = p.moving ? Math.abs(Math.sin(s.t * 11)) * 5 * z : 0;
    g.fillStyle = '#2a7f8f'; roundRect(g, x - 15 * z, y - 128 * z - bob, 30 * z, 50 * z, 12 * z); g.fill();
    g.fillStyle = '#f2c29b'; g.beginPath(); g.arc(x, y - 142 * z - bob, 15 * z, 0, 7); g.fill();
    g.fillStyle = '#ffb84d'; g.beginPath(); g.ellipse(x, y - 152 * z - bob, 25 * z, 8 * z, 0, 0, 7); g.fill();
    g.fillRect(x - 13 * z, y - 170 * z - bob, 26 * z, 18 * z);
    drawLantern(g, s, x + 30 * z * p.dir, y - 104 * z - bob, z);
    return;
  }
  const [x, y] = toScreen(cam, p.x, p.y), z = cam.zoom;
  const step = p.moving ? Math.sin(s.t * 12) : 0;
  shadow(g, x, y + 4 * z, 21 * z, 7 * z);
  g.strokeStyle = '#33415c'; g.lineWidth = 9 * z; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 7 * z, y - 22 * z); g.lineTo(x - 7 * z + step * 11 * z, y); g.stroke();
  g.beginPath(); g.moveTo(x + 7 * z, y - 22 * z); g.lineTo(x + 7 * z - step * 11 * z, y); g.stroke();
  g.fillStyle = p.hurt > 0 ? '#e63946' : '#2a7f8f';
  roundRect(g, x - 16 * z, y - 62 * z, 32 * z, 46 * z, 12 * z); g.fill();
  g.fillStyle = '#ffb84d'; g.fillRect(x - 16 * z, y - 34 * z, 32 * z, 7 * z);
  g.fillStyle = '#f2c29b'; g.beginPath(); g.arc(x, y - 76 * z, 15 * z, 0, 7); g.fill();
  g.fillStyle = '#5b3a24'; g.beginPath(); g.arc(x, y - 82 * z, 15 * z, Math.PI, 0); g.fill();
  g.fillStyle = '#ffb84d'; g.beginPath(); g.ellipse(x, y - 86 * z, 25 * z, 8 * z, 0, 0, 7); g.fill();
  g.fillRect(x - 13 * z, y - 104 * z, 26 * z, 18 * z);
  // Scarf trailing behind the run.
  g.strokeStyle = '#e63946'; g.lineWidth = 8 * z;
  g.beginPath(); g.moveTo(x - 10 * z * p.dir, y - 62 * z);
  g.quadraticCurveTo(x - 34 * z * p.dir, y - 54 * z + Math.sin(s.t * 7) * 5 * z, x - 46 * z * p.dir, y - 42 * z); g.stroke();
  drawLantern(g, s, x + 28 * z * p.dir, y - 46 * z + step * 3 * z, z);
  if (p.swing > 0) {
    g.strokeStyle = 'rgba(255,220,150,.85)'; g.lineWidth = 9 * z;
    g.beginPath(); g.arc(x, y - 44 * z, 58 * z, p.dir > 0 ? -1.2 : Math.PI - 0.4, p.dir > 0 ? 0.7 : Math.PI + 1.5, p.dir < 0); g.stroke();
  }
}
function drawLantern(g, s, x, y, z) {
  const glow = 0.35 + s.night * 0.65;
  g.fillStyle = `rgba(255,190,90,${0.30 * glow})`;
  g.beginPath(); g.arc(x, y, 52 * z, 0, 7); g.fill();
  g.fillStyle = '#5b3a24'; roundRect(g, x - 9 * z, y - 14 * z, 18 * z, 26 * z, 6 * z); g.fill();
  g.fillStyle = '#ffd166'; roundRect(g, x - 6 * z, y - 10 * z, 12 * z, 18 * z, 4 * z); g.fill();
}

function drawWolf(g, s, cam, w) {
  const [x, y] = toScreen(cam, w.x, w.y), z = cam.zoom;
  const dir = w.vx < 0 ? -1 : 1, run = Math.sin(s.t * 13 + w.id * 2) * 8 * z;
  shadow(g, x, y + 4 * z, 36 * z, 9 * z);
  g.save(); g.translate(x, y); g.scale(dir * z, z);
  g.strokeStyle = '#4a5568'; g.lineWidth = 7; g.lineCap = 'round';
  for (const lx of [-24, -14, 18, 28]) { g.beginPath(); g.moveTo(lx, -22); g.lineTo(lx + run / z * (lx < 0 ? 1 : -1), 2); g.stroke(); }
  g.fillStyle = w.flash > 0 ? '#e63946' : '#5d6b82';
  g.beginPath(); g.ellipse(0, -34, 40, 19, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(40, -48, 17, 13, 0.3, 0, 7); g.fill();
  g.fillStyle = '#3d4759';
  g.beginPath(); g.moveTo(28, -60); g.lineTo(34, -76); g.lineTo(40, -60); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(42, -60); g.lineTo(50, -74); g.lineTo(54, -58); g.closePath(); g.fill();
  g.strokeStyle = '#4a5568'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(-38, -42); g.quadraticCurveTo(-58, -30, -54, -8); g.stroke();
  g.fillStyle = '#ffd166'; g.beginPath(); g.arc(46, -50, 3, 0, 7); g.fill();
  g.restore();
  if (w.hp < 3) {
    g.fillStyle = 'rgba(29,36,51,.6)'; roundRect(g, x - 26 * z, y - 92 * z, 52 * z, 8 * z, 4 * z); g.fill();
    g.fillStyle = '#e63946'; roundRect(g, x - 26 * z, y - 92 * z, 52 * z * w.hp / 3, 8 * z, 4 * z); g.fill();
  }
}

function drawPickups(g, s, cam) {
  for (const p of s.pickups) {
    if (p.taken || !visible(cam, p.x, p.y)) continue;
    const [x, y] = toScreen(cam, p.x, p.y), z = cam.zoom;
    const bob = Math.sin(s.t * 3 + p.x) * 5 * z;
    if (p.kind === 'shard') {
      g.fillStyle = 'rgba(255,150,60,.35)'; g.beginPath(); g.arc(x, y - 22 * z + bob, 30 * z, 0, 7); g.fill();
      g.fillStyle = '#ff7a45'; g.beginPath();
      g.moveTo(x, y - 48 * z + bob); g.lineTo(x + 14 * z, y - 20 * z + bob);
      g.lineTo(x, y - 4 * z + bob); g.lineTo(x - 14 * z, y - 20 * z + bob); g.closePath(); g.fill();
      g.fillStyle = '#ffd166'; g.beginPath();
      g.moveTo(x, y - 38 * z + bob); g.lineTo(x + 7 * z, y - 20 * z + bob); g.lineTo(x, y - 10 * z + bob);
      g.lineTo(x - 7 * z, y - 20 * z + bob); g.closePath(); g.fill();
    } else if (p.kind === 'relic') {
      const pulse = 1 + Math.sin(s.t * 3.4 + p.x) * 0.16;
      g.fillStyle = 'rgba(167,139,250,.34)'; g.beginPath(); g.arc(x, y - 30 * z + bob, 40 * z * pulse, 0, 7); g.fill();
      g.save(); g.translate(x, y - 30 * z + bob); g.rotate(Math.sin(s.t * 1.8 + p.y) * 0.22); g.scale(z, z);
      g.fillStyle = '#7c5cbf'; g.beginPath();
      g.moveTo(0, -34); g.lineTo(20, -8); g.lineTo(12, 26); g.lineTo(-12, 26); g.lineTo(-20, -8); g.closePath(); g.fill();
      g.fillStyle = '#c4b5fd'; g.beginPath();
      g.moveTo(0, -34); g.lineTo(20, -8); g.lineTo(0, 2); g.lineTo(-20, -8); g.closePath(); g.fill();
      g.fillStyle = '#ede9fe'; g.beginPath();
      g.moveTo(0, -26); g.lineTo(9, -8); g.lineTo(0, 16); g.lineTo(-9, -8); g.closePath(); g.fill();
      g.restore();
      g.fillStyle = '#ede9fe'; g.font = `800 ${15 * z}px system-ui`; g.textAlign = 'center';
      g.fillText('💎', x, y - 66 * z + bob);
    } else if (p.kind === 'starfruit') {
      g.fillStyle = '#45a85c'; g.beginPath(); g.ellipse(x, y - 8 * z, 26 * z, 12 * z, 0, 0, 7); g.fill();
      g.fillStyle = '#ffd166'; g.font = `${34 * z}px system-ui`; g.textAlign = 'center';
      g.fillText('★', x, y - 18 * z + bob);
    } else {
      g.fillStyle = '#ffd166'; g.beginPath(); g.arc(x, y - 16 * z + bob, 11 * z, 0, 7); g.fill();
      g.strokeStyle = '#d9a441'; g.lineWidth = 3 * z; g.stroke();
      g.fillStyle = '#b84a39'; g.font = `800 ${13 * z}px system-ui`; g.textAlign = 'center';
      g.fillText('¢', x, y - 11 * z + bob);
    }
  }
}

function drawParticles(g, s, cam) {
  for (const p of s.particles) {
    const [x, y] = toScreen(cam, p.x, p.y);
    g.globalAlpha = Math.max(0, p.life / p.maxLife);
    g.fillStyle = p.color;
    g.beginPath(); g.arc(x, y, p.r * cam.zoom, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  g.textAlign = 'center';
  for (const f of s.floaters) {
    const [x, y] = toScreen(cam, f.x, f.y);
    g.globalAlpha = Math.min(1, f.life);
    g.font = `800 ${20 * cam.zoom}px system-ui`;
    g.fillStyle = '#1d2433'; g.fillText(f.text, x + 2, y + 2);
    g.fillStyle = f.color; g.fillText(f.text, x, y);
  }
  g.globalAlpha = 1;
}

function drawCloudShadows(g, s, cam) {
  g.fillStyle = 'rgba(40,70,90,.13)';
  for (let i = 0; i < 6; i++) {
    const wx = ((i * 733 + s.t * 22) % (WORLD.w + 600)) - 300, wy = (i * 431) % WORLD.h;
    const [x, y] = toScreen(cam, wx, wy);
    g.beginPath(); g.ellipse(x, y, 190 * cam.zoom, 58 * cam.zoom, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + 110 * cam.zoom, y + 16 * cam.zoom, 130 * cam.zoom, 44 * cam.zoom, 0, 0, 7); g.fill();
  }
}

function drawLight(g, s, cam) {
  // dayT: 0 dawn, 0.5 noon, 1 midnight. Warm dusk, deep blue night.
  const n = s.night;
  if (n > 0.02) { g.fillStyle = `rgba(18,24,64,${0.52 * n})`; g.fillRect(0, 0, cam.w, cam.h); }
  const dusk = Math.max(0, 1 - Math.abs(s.dayT - 0.5) * 6);
  if (dusk > 0.02) { g.fillStyle = `rgba(255,130,70,${0.20 * dusk})`; g.fillRect(0, 0, cam.w, cam.h); }
  if (n > 0.4) { // fireflies
    g.fillStyle = 'rgba(255,240,160,.9)';
    for (let i = 0; i < 40; i++) {
      const wx = s.player.x + Math.sin(i * 37.7 + s.t * 0.7) * 520;
      const wy = s.player.y + Math.cos(i * 23.3 + s.t * 0.5) * 340;
      const [x, y] = toScreen(cam, wx, wy);
      g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.t * 2 + i));
      g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  // Vignette for a framed, finished look.
  const vg = g.createRadialGradient(cam.w / 2, cam.h / 2, cam.h * 0.42, cam.w / 2, cam.h / 2, cam.h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,26,44,.30)');
  g.fillStyle = vg; g.fillRect(0, 0, cam.w, cam.h);
}

function drawObjectiveMarker(g, s, cam) {
  if (!s.objective) return;
  const [x, y] = toScreen(cam, s.objective.x, s.objective.y);
  const cx = Math.max(46, Math.min(cam.w - 46, x)), cy = Math.max(86, Math.min(cam.h - 60, y));
  const bounce = Math.sin(s.t * 4) * 7;
  g.fillStyle = '#ffb84d'; g.strokeStyle = '#7a4a12'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(cx, cy - 26 + bounce); g.lineTo(cx + 17, cy - 52 + bounce);
  g.lineTo(cx - 17, cy - 52 + bounce); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1d2433'; g.font = '800 17px system-ui'; g.textAlign = 'center';
  g.fillText('!', cx, cy - 36 + bounce);
  if (cx !== x || cy !== y) {
    const d = Math.round(Math.hypot(s.objective.x - s.player.x, s.objective.y - s.player.y) / 10);
    g.font = '700 14px system-ui'; g.fillStyle = '#fff6df';
    g.fillText(d + ' m', cx, cy - 60 + bounce);
  }
}
export { roundRect };
