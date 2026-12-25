// Ember Vale world generation: deterministic terrain, props and pickups.
// The same seed always builds the same vale, so the map matches the world.
import { WORLD, ROADS, LANDMARKS, RELICS } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const LAKE = { x: 1900, y: 1900, rx: 430, ry: 250 };
export function inLake(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
}
export function riverX(y) { return 2250 + Math.sin(y / 420) * 180; }
export function inRiver(x, y) { return Math.abs(x - riverX(y)) < 46 && y > 240 && y < 1760; }

export function biomeAt(x, y) {
  if (inLake(x, y) || inRiver(x, y)) return 'water';
  if (y < 470 - Math.sin(x / 500) * 60) return 'snow';
  if (x > 2620 + Math.sin(y / 380) * 90) return 'desert';
  if (x < 900 && y > 620 && y < 2050) return 'forest';
  if (x < 1320 && y > 2020) return 'marsh';
  if (x > 880 && x < 1720 && y >= 470 && y < 780) return 'autumn';
  if (y > 2150) return 'shore';
  return 'meadow';
}

function distToRoads(x, y) {
  let best = 1e9;
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
  }
  return best;
}

export function buildWorld(seed = 20261224) {
  const rng = makeRng(seed);
  const props = [], pickups = [], wolves = [];
  const nearLandmark = (x, y, r) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < r);

  for (let i = 0; i < 1050; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    const b = biomeAt(x, y);
    if (b === 'water' || distToRoads(x, y) < 74 || nearLandmark(x, y, 185)) continue;
    if (b === 'forest' && rng() < 0.82) props.push({ kind: 'pine', x, y, s: 0.8 + rng() * 0.7, hue: rng() });
    else if (b === 'meadow' && rng() < 0.22) props.push({ kind: 'oak', x, y, s: 0.8 + rng() * 0.6, hue: rng() });
    else if (b === 'desert' && rng() < 0.26) props.push({ kind: rng() < 0.5 ? 'cactus' : 'duneRock', x, y, s: 0.8 + rng() * 0.6, hue: rng() });
    else if (b === 'snow' && rng() < 0.55) props.push({ kind: rng() < 0.7 ? 'snowPine' : 'peak', x, y, s: 0.9 + rng() * 0.9, hue: rng() });
    else if (b === 'autumn' && rng() < 0.6) props.push({ kind: 'autumnOak', x, y, s: 0.8 + rng() * 0.7, hue: rng() });
    else if (b === 'marsh' && rng() < 0.65) props.push({ kind: rng() < 0.6 ? 'reed' : 'mushroom', x, y, s: 0.8 + rng() * 0.7, hue: rng() });
    else if (rng() < 0.3) props.push({ kind: 'flowers', x, y, s: 0.7 + rng() * 0.6, hue: rng() });
    else if (rng() < 0.22) props.push({ kind: 'rock', x, y, s: 0.6 + rng() * 0.8, hue: rng() });
  }
  // Ember shards sparkle along the meadow routes; starfruit hides off-road.
  const shardSpots = [[1320,1200],[1180,1020],[1620,1240],[1420,1520],[1760,1100],[980,940],[1900,1080],[1250,1420]];
  shardSpots.forEach(([x, y], i) => pickups.push({ kind: 'shard', id: 'shard' + i, x, y, taken: false }));
  for (let i = 0; i < 12; i++) {
    let x, y, tries = 0;
    do { x = 140 + rng() * (WORLD.w - 280); y = 140 + rng() * (WORLD.h - 280); tries++; }
    while ((biomeAt(x, y) === 'water' || distToRoads(x, y) < 90) && tries < 40);
    pickups.push({ kind: 'starfruit', id: 'fruit' + i, x, y, taken: false });
  }
  for (let i = 0; i < 26; i++) pickups.push({ kind: 'coin', id: 'coin' + i, x: 200 + rng() * (WORLD.w - 400), y: 200 + rng() * (WORLD.h - 400), taken: false });
  RELICS.forEach(([name, x, y], i) => pickups.push({ kind: 'relic', id: 'relic' + i, name, x, y, taken: false }));
  const wolfDens = [[900,1500],[2300,1400],[2800,1700],[700,700],[2600,900],[1700,600]];
  wolfDens.forEach(([x, y], i) => wolves.push({ id: i, x, y, homeX: x, homeY: y, hp: 3, vx: 0, vy: 0, state: 'prowl', t: rng() * 6, flash: 0 }));
  return { props, pickups, wolves };
}

// Pre-paint the ground once at half scale: biomes, lake, river, roads, plaza.
export function paintTerrain() {
  const scale = 0.5;
  const c = document.createElement('canvas');
  c.width = WORLD.w * scale; c.height = WORLD.h * scale;
  const g = c.getContext('2d'); g.scale(scale, scale);
  const rng = makeRng(777);
  const biomeColor = { meadow: '#79c25f', forest: '#4d9a55', desert: '#eed29a', snow: '#eef7ff', shore: '#a8d98a', water: '#3fa7d6', marsh: '#6fae7e', autumn: '#d9a45b' };
  for (let y = 0; y < WORLD.h; y += 40) for (let x = 0; x < WORLD.w; x += 40) {
    g.fillStyle = biomeColor[biomeAt(x + 20, y + 20)];
    g.fillRect(x, y, 41, 41);
  }
  // Soft mottling so no biome reads as a flat rectangle.
  for (let i = 0; i < 2600; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h, b = biomeAt(x, y);
    g.fillStyle = b === 'desert' ? 'rgba(214,178,106,.35)' : b === 'snow' ? 'rgba(255,255,255,.6)'
      : b === 'water' ? 'rgba(255,255,255,.10)' : `rgba(${40 + rng() * 60},${130 + rng() * 70},60,.25)`;
    g.beginPath(); g.ellipse(x, y, 18 + rng() * 46, 10 + rng() * 24, rng() * 3, 0, 7); g.fill();
  }
  // Lake and river with sandy banks.
  g.fillStyle = '#f0dc9f'; g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 22, 0, 0, 7); g.fill();
  const waterGrad = g.createRadialGradient(LAKE.x - 120, LAKE.y - 80, 60, LAKE.x, LAKE.y, LAKE.rx);
  waterGrad.addColorStop(0, '#6fd3f2'); waterGrad.addColorStop(1, '#2376a8');
  g.fillStyle = waterGrad; g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 7); g.fill();
  g.lineCap = 'round';
  for (const [w, col] of [[112, '#f0dc9f'], [92, '#3fa7d6'], [54, '#63c3e8']]) {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath();
    for (let y = 220; y <= 1780; y += 40) { const x = riverX(y); y === 220 ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke();
  }
  // Roads: dark casing, warm dirt, pale centre dashes — readable routes.
  for (const [w, col] of [[46, '#8a6b42'], [36, '#d9b878'], [5, 'rgba(255,246,220,.75)']]) {
    g.strokeStyle = col; g.lineWidth = w; g.setLineDash(w === 5 ? [26, 30] : []);
    for (const road of ROADS) {
      g.beginPath(); road.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
  }
  g.setLineDash([]);
  // Village plaza and landmark clearings.
  for (const l of LANDMARKS) {
    g.fillStyle = 'rgba(240,220,165,.85)';
    g.beginPath(); g.ellipse(l.x, l.y + 26, l.id === 'village' ? 240 : 120, l.id === 'village' ? 150 : 78, 0, 0, 7); g.fill();
  }
  return c;
}
