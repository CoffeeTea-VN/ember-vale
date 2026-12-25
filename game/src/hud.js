// Ember Vale HUD: quest tracker, compass, minimap, full map, dialogue,
// title and help screens — everything that frames the world for the player.
import { WORLD, LANDMARKS, ROADS, QUESTS } from './config.js';
import { biomeAt, LAKE } from './world.js';
import { roundRect } from './render.js';

function panel(g, x, y, w, h, fill = 'rgba(29,36,51,.78)') {
  g.fillStyle = fill; roundRect(g, x, y, w, h, 16); g.fill();
  g.strokeStyle = 'rgba(255,216,150,.55)'; g.lineWidth = 2; roundRect(g, x, y, w, h, 16); g.stroke();
}

export function drawHud(g, s, cam) {
  drawQuestTracker(g, s);
  drawCompass(g, s, cam);
  drawMinimap(g, s, cam);
  drawVitals(g, s, cam);
  if (s.toast && s.toast.life > 0) drawToast(g, s, cam);
  if (s.prompt) drawPrompt(g, s, cam);
  if (s.dialogue) drawDialogue(g, s, cam);
  if (s.showMap) drawFullMap(g, s, cam);
  if (s.showHelp) drawHelp(g, s, cam);
  if (s.festivalBanner > 0) drawFestivalBanner(g, s, cam);
}

function drawQuestTracker(g, s) {
  const q = QUESTS[s.questIdx];
  panel(g, 18, 18, 372, 118);
  g.textAlign = 'left';
  g.fillStyle = '#ffb84d'; g.font = '800 15px system-ui';
  g.fillText('✦ MAIN QUEST ' + Math.min(s.questIdx + 1, 8) + '/8', 36, 46);
  g.fillStyle = '#fff6df'; g.font = '800 25px system-ui';
  g.fillText(q.title, 36, 78);
  g.fillStyle = '#ffe9a8'; g.font = '600 17px system-ui';
  const progress = q.need ? `  (${Math.min(s.questProgress, q.need)}/${q.need})` : '';
  g.fillText('➤ ' + q.goal + progress, 36, 106);
  g.fillStyle = '#bcd6f2'; g.font = '600 14px system-ui';
  g.fillText(`🗺 Landmarks ${s.discovered.size}/14   💎 Relics ${s.relics}/24   ★ Starfruit ${s.starfruit}/12   ● ${s.coins}`, 36, 140 - 18);
}

function drawCompass(g, s, cam) {
  const w = 420, x = cam.w / 2 - w / 2, y = 16;
  panel(g, x, y, w, 40);
  const heading = s.player.heading; // radians, 0 = east
  const dirs = [['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4],
    ['W', Math.PI], ['NW', -3 * Math.PI / 4], ['N', -Math.PI / 2], ['NE', -Math.PI / 4]];
  g.textAlign = 'center'; g.font = '800 17px system-ui';
  for (const [label, ang] of dirs) {
    let d = ang - heading;
    while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) > 1.15) continue;
    g.fillStyle = label === 'N' ? '#ff8fab' : '#fff6df';
    g.fillText(label, cam.w / 2 + d / 1.15 * (w / 2 - 24), y + 27);
  }
  g.fillStyle = '#ffb84d';
  g.beginPath(); g.moveTo(cam.w / 2, y + 34); g.lineTo(cam.w / 2 - 7, y + 22); g.lineTo(cam.w / 2 + 7, y + 22);
  g.closePath(); g.fill();
  // Objective diamond on the compass.
  if (s.objective) {
    const ang = Math.atan2(s.objective.y - s.player.y, s.objective.x - s.player.x);
    let d = ang - heading;
    while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    const cx = cam.w / 2 + Math.max(-1, Math.min(1, d / 1.15)) * (w / 2 - 24);
    g.fillStyle = '#ffd166'; g.save(); g.translate(cx, y + 12); g.rotate(Math.PI / 4);
    g.fillRect(-6, -6, 12, 12); g.restore();
  }
}

export function drawMinimap(g, s, cam) {
  const r = 104, cx = cam.w - r - 22, cy = r + 22;
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
  g.fillStyle = '#5da653'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / 780; // world units visible from centre to rim
  const mx = wx => cx + (wx - s.player.x) * scale;
  const my = wy => cy + (wy - s.player.y) * scale;
  // Biome blobs, lake, roads.
  for (let gy = -4; gy <= 4; gy++) for (let gx = -4; gx <= 4; gx++) {
    const wx = s.player.x + gx * 200, wy = s.player.y + gy * 200, b = biomeAt(wx, wy);
    g.fillStyle = { meadow: '#79c25f', forest: '#3f8f4f', desert: '#eed29a', snow: '#eef7ff', shore: '#a8d98a', water: '#3fa7d6', marsh: '#6fae7e', autumn: '#d9a45b' }[b];
    g.fillRect(mx(wx) - 52, my(wy) - 52, 104, 104);
  }
  g.fillStyle = '#2376a8';
  g.beginPath(); g.ellipse(mx(LAKE.x), my(LAKE.y), LAKE.rx * scale, LAKE.ry * scale, 0, 0, 7); g.fill();
  g.strokeStyle = '#d9b878'; g.lineWidth = 5; g.lineCap = 'round';
  for (const road of ROADS) {
    g.beginPath(); road.forEach(([x, y], i) => i ? g.lineTo(mx(x), my(y)) : g.moveTo(mx(x), my(y))); g.stroke();
  }
  // Golden route to the objective.
  if (s.objective) {
    g.strokeStyle = '#ffb84d'; g.lineWidth = 4; g.setLineDash([8, 7]); g.lineDashOffset = -s.t * 26;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(mx(s.objective.x), my(s.objective.y)); g.stroke();
    g.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    const x = mx(l.x), y = my(l.y);
    if (Math.hypot(x - cx, y - cy) > r - 8) continue;
    g.fillStyle = s.discovered.has(l.id) ? l.color : 'rgba(255,255,255,.45)';
    g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
    g.strokeStyle = '#1d2433'; g.lineWidth = 1.6; g.stroke();
  }
  if (s.objective) {
    const x = mx(s.objective.x), y = my(s.objective.y);
    const d = Math.hypot(x - cx, y - cy), cl = Math.min(d, r - 16);
    const ox = d ? cx + (x - cx) / d * cl : cx, oy = d ? cy + (y - cy) / d * cl : cy;
    g.fillStyle = '#ffd166'; g.save(); g.translate(ox, oy); g.rotate(Math.PI / 4);
    g.fillRect(-8, -8, 16, 16); g.restore();
    g.fillStyle = '#1d2433'; g.font = '800 13px system-ui'; g.textAlign = 'center';
    g.fillText('!', ox, oy + 5);
  }
  // Player arrow.
  g.save(); g.translate(cx, cy); g.rotate(s.player.heading);
  g.fillStyle = '#fff'; g.strokeStyle = '#1d2433'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(14, 0); g.lineTo(-9, -8); g.lineTo(-4, 0); g.lineTo(-9, 8); g.closePath();
  g.fill(); g.stroke(); g.restore();
  g.restore();
  g.strokeStyle = '#ffb84d'; g.lineWidth = 4;
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  g.fillStyle = '#fff6df'; g.font = '800 15px system-ui'; g.textAlign = 'center';
  g.fillText('M — MAP', cx, cy + r + 24);
}

function drawVitals(g, s, cam) {
  const x = 18, y = cam.h - 96;
  panel(g, x, y, 340, 78);
  g.textAlign = 'left'; g.font = '24px system-ui';
  let hearts = '';
  for (let i = 0; i < 5; i++) hearts += i < Math.ceil(s.player.hp) ? '❤️' : '🖤';
  g.fillText(hearts, x + 16, y + 36);
  g.fillStyle = 'rgba(255,255,255,.22)'; roundRect(g, x + 16, y + 48, 200, 13, 7); g.fill();
  g.fillStyle = s.player.stamina > 0.25 ? '#7ee08a' : '#ff8fab';
  roundRect(g, x + 16, y + 48, 200 * s.player.stamina, 13, 7); g.fill();
  g.fillStyle = '#fff6df'; g.font = '700 15px system-ui';
  g.fillText(s.boat.mounted ? '⛵ Sailing Skimmer' : s.horse.mounted ? '🐴 Riding Biscuit' : '🏃 On foot', x + 228, y + 36);
  g.fillStyle = '#ffb84d'; g.font = '800 17px system-ui';
  g.fillText('◆ ' + s.shards + ' shards  💎 ' + s.relics + '/24', x + 228, y + 60);
  // Clock: sun/moon dial.
  const cx = cam.w - 64, cy = cam.h - 64;
  panel(g, cx - 46, cy - 46, 92, 92);
  g.font = '30px system-ui'; g.textAlign = 'center';
  g.fillText(s.night > 0.5 ? '🌙' : s.dayT > 0.42 && s.dayT < 0.6 ? '◐' : '☀️', cx, cy + 2);
  g.fillStyle = '#ffe9a8'; g.font = '700 13px system-ui';
  g.fillText(s.night > 0.5 ? 'Night' : s.dayT > 0.42 && s.dayT < 0.6 ? 'Dusk' : 'Day', cx, cy + 28);
}

function drawToast(g, s, cam) {
  const a = Math.min(1, s.toast.life);
  g.globalAlpha = a;
  g.font = '800 26px system-ui'; g.textAlign = 'center';
  const w = g.measureText(s.toast.text).width + 56;
  panel(g, cam.w / 2 - w / 2, 128, w, 56, 'rgba(88,52,16,.88)');
  g.fillStyle = '#ffe9a8'; g.fillText(s.toast.text, cam.w / 2, 165);
  g.globalAlpha = 1;
}
function drawPrompt(g, s, cam) {
  g.font = '700 19px system-ui'; g.textAlign = 'center';
  const w = g.measureText(s.prompt).width + 44;
  panel(g, cam.w / 2 - w / 2, cam.h - 168, w, 46);
  g.fillStyle = '#fff6df'; g.fillText(s.prompt, cam.w / 2, cam.h - 138);
}
function drawDialogue(g, s, cam) {
  const w = Math.min(820, cam.w - 120), x = cam.w / 2 - w / 2, y = cam.h - 238;
  panel(g, x, y, w, 132, 'rgba(29,36,51,.92)');
  g.textAlign = 'left';
  g.fillStyle = '#ffb84d'; g.font = '800 21px system-ui';
  g.fillText(s.dialogue.name, x + 28, y + 40);
  g.fillStyle = '#fff6df'; g.font = '600 21px system-ui';
  wrapText(g, s.dialogue.lines[s.dialogue.idx], x + 28, y + 76, w - 56, 28);
  g.fillStyle = '#bcd6f2'; g.font = '700 15px system-ui'; g.textAlign = 'right';
  g.fillText('E / Click ▸  ' + (s.dialogue.idx + 1) + '/' + s.dialogue.lines.length, x + w - 24, y + 116);
}
function wrapText(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (g.measureText(line + word).width > maxW) { g.fillText(line, x, yy); line = ''; yy += lh; }
    line += word + ' ';
  }
  g.fillText(line, x, yy);
}

export function drawFullMap(g, s, cam) {
  g.fillStyle = 'rgba(16,20,36,.72)'; g.fillRect(0, 0, cam.w, cam.h);
  const mw = Math.min(cam.w - 90, 1080, (cam.h - 176) * WORLD.w / WORLD.h), mh = mw * WORLD.h / WORLD.w;
  const x0 = cam.w / 2 - mw / 2, y0 = cam.h / 2 - mh / 2 - 8;
  const mx = wx => x0 + wx / WORLD.w * mw, my = wy => y0 + wy / WORLD.h * mh;
  panel(g, x0 - 18, y0 - 58, mw + 36, mh + 96, 'rgba(255,246,223,.97)');
  g.fillStyle = '#5b3a24'; g.font = '800 30px Georgia, serif'; g.textAlign = 'center';
  g.fillText('🗺  EMBER VALE — Lantern Roads', cam.w / 2, y0 - 18);
  // Painted biomes.
  for (let gy = 0; gy < 52; gy++) for (let gx = 0; gx < 72; gx++) {
    const wx = (gx + 0.5) * 50, wy = (gy + 0.5) * 50, b = biomeAt(wx, wy);
    g.fillStyle = { meadow: '#8fce6e', forest: '#3f8f4f', desert: '#eed29a', snow: '#f4fbff', shore: '#a8d98a', water: '#3fa7d6', marsh: '#6fae7e', autumn: '#d9a45b' }[b];
    g.fillRect(mx(gx * 50), my(gy * 50), mw / 72 + 1, mh / 52 + 1);
  }
  g.fillStyle = '#2376a8';
  g.beginPath(); g.ellipse(mx(LAKE.x), my(LAKE.y), LAKE.rx / WORLD.w * mw, LAKE.ry / WORLD.h * mh, 0, 0, 7); g.fill();
  g.strokeStyle = '#a97c46'; g.lineWidth = 5; g.lineCap = 'round';
  for (const road of ROADS) {
    g.beginPath(); road.forEach(([x, y], i) => i ? g.lineTo(mx(x), my(y)) : g.moveTo(mx(x), my(y))); g.stroke();
  }
  // Route to objective.
  if (s.objective) {
    g.strokeStyle = '#e63946'; g.lineWidth = 5; g.setLineDash([12, 9]); g.lineDashOffset = -s.t * 34;
    g.beginPath(); g.moveTo(mx(s.player.x), my(s.player.y));
    g.quadraticCurveTo(mx((s.player.x + s.objective.x) / 2), my((s.player.y + s.objective.y) / 2) - 34,
      mx(s.objective.x), my(s.objective.y));
    g.stroke(); g.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    const x = mx(l.x), y = my(l.y), found = s.discovered.has(l.id);
    g.fillStyle = found ? '#b84a39' : 'rgba(90,80,60,.55)';
    g.beginPath(); g.arc(x, y, found ? 10 : 7, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '13px system-ui'; g.textAlign = 'center';
    g.fillText(found ? l.icon : '?', x, y + 5);
    g.font = '700 15px system-ui';
    g.fillStyle = '#3a2c18';
    g.fillText(found ? l.name : 'Undiscovered', x + 2, y - 15);
    g.fillStyle = '#fff6df'; g.fillText(found ? l.name : 'Undiscovered', x, y - 17);
  }
  // Player and objective pins.
  g.save(); g.translate(mx(s.player.x), my(s.player.y)); g.rotate(s.player.heading);
  g.fillStyle = '#1d6fb8'; g.strokeStyle = '#fff'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(17, 0); g.lineTo(-11, -10); g.lineTo(-5, 0); g.lineTo(-11, 10); g.closePath();
  g.fill(); g.stroke(); g.restore();
  g.fillStyle = '#1d6fb8'; g.font = '800 15px system-ui'; g.textAlign = 'center';
  g.fillText('YOU', mx(s.player.x), my(s.player.y) + 30);
  if (s.objective) {
    const x = mx(s.objective.x), y = my(s.objective.y) + Math.sin(s.t * 4) * 5;
    g.fillStyle = '#e63946'; g.beginPath();
    g.moveTo(x, y - 6); g.lineTo(x + 15, y - 34); g.lineTo(x - 15, y - 34); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.font = '800 16px system-ui'; g.fillText('!', x, y - 18);
  }
  g.fillStyle = '#5b3a24'; g.font = '700 16px system-ui';
  g.fillText('Red dashed line = your route · M or Esc to close · click a landmark to set a waypoint', cam.w / 2, y0 + mh + 30);
  s.mapGeom = { x0, y0, mw, mh };
}

function drawHelp(g, s, cam) {
  g.fillStyle = 'rgba(16,20,36,.66)'; g.fillRect(0, 0, cam.w, cam.h);
  const w = 640, h = 470, x = cam.w / 2 - w / 2, y = cam.h / 2 - h / 2;
  panel(g, x, y, w, h, 'rgba(29,36,51,.94)');
  g.textAlign = 'left'; g.fillStyle = '#ffb84d'; g.font = '800 30px system-ui';
  g.fillText('How to play Ember Vale', x + 36, y + 52);
  const rows = [
    ['W A S D / ←↑↓→', 'Walk (or click the ground to go there)'],
    ['Shift', 'Sprint — watch the green stamina bar'],
    ['E', 'Talk · ride Biscuit · sail Skimmer · beacons'],
    ['Space / Click', 'Swing your lantern (wolves dislike it)'],
    ['M', 'Unfold the map — click a landmark for a waypoint'],
    ['Mouse wheel', 'Zoom the camera in and out'],
    ['H', 'This help · P pause · N mute'],
    ['', 'Follow the gold route and the ◆ marker to your quest.'],
    ['', '14 landmarks · 24 relics · 12 starfruit. Have fun!'],
  ];
  g.font = '600 19px system-ui';
  rows.forEach(([k, v], i) => {
    g.fillStyle = '#ffd166'; g.fillText(k, x + 36, y + 104 + i * 40);
    g.fillStyle = '#fff6df'; g.fillText(v, x + 250, y + 104 + i * 40);
  });
}

function drawFestivalBanner(g, s, cam) {
  const a = Math.min(1, s.festivalBanner);
  g.globalAlpha = a; g.textAlign = 'center';
  g.font = '800 54px Georgia, serif';
  g.fillStyle = '#1d2433'; g.fillText('🏮 Festival of Lanterns! 🏮', cam.w / 2 + 3, 233);
  g.fillStyle = '#ffd166'; g.fillText('🏮 Festival of Lanterns! 🏮', cam.w / 2, 230);
  g.font = '700 24px system-ui'; g.fillStyle = '#fff6df';
  g.fillText('You relit the vale — free roam unlocked. Find every landmark!', cam.w / 2, 272);
  g.globalAlpha = 1;
}

export function drawTitle(g, s, cam) {
  // A warm gradient sky over the live world (drawn beneath this overlay).
  const grad = g.createLinearGradient(0, 0, 0, cam.h);
  grad.addColorStop(0, 'rgba(24,32,72,.42)');
  grad.addColorStop(0.55, 'rgba(24,32,72,.10)');
  grad.addColorStop(1, 'rgba(24,32,72,.55)');
  g.fillStyle = grad; g.fillRect(0, 0, cam.w, cam.h);
  g.textAlign = 'center';
  g.font = '800 92px Georgia, serif';
  g.fillStyle = 'rgba(29,36,51,.85)'; g.fillText('EMBER VALE', cam.w / 2 + 4, 154);
  g.fillStyle = '#ffd166'; g.fillText('EMBER VALE', cam.w / 2, 150);
  g.font = 'italic 700 34px Georgia, serif'; g.fillStyle = '#fff6df';
  g.fillText('— Lantern Roads —', cam.w / 2, 202);
  g.font = '600 21px system-ui'; g.fillStyle = '#ffe9a8';
  g.fillText('An open-world adventure: ride the roads, light the beacons, relight the festival.', cam.w / 2, 244);
  // Feature chips: the vale at a glance, before the first step.
  const chips = ['🗺 14 landmarks', '✦ 8-quest story', '💎 24 relics', '🐴 Horse + ⛵ Sailboat', '🌲 8 biomes'];
  g.font = '800 17px system-ui';
  const widths = chips.map(c => g.measureText(c).width + 34);
  let chipX = cam.w / 2 - (widths.reduce((a, b) => a + b, 0) + 12 * (chips.length - 1)) / 2;
  chips.forEach((c, i) => {
    g.fillStyle = 'rgba(29,36,51,.78)'; roundRect(g, chipX, 262, widths[i], 38, 19); g.fill();
    g.strokeStyle = 'rgba(255,209,102,.8)'; g.lineWidth = 2; roundRect(g, chipX, 262, widths[i], 38, 19); g.stroke();
    g.fillStyle = '#fff6df'; g.fillText(c, chipX + widths[i] / 2, 287);
    chipX += widths[i] + 12;
  });
  const bw = 340, bx = cam.w / 2 - bw / 2;
  const buttons = [
    { id: 'play', label: s.hasSave ? '▶  Continue the Adventure' : '▶  Begin the Adventure', y: cam.h - 268 },
    { id: 'new', label: '✦  New Game', y: cam.h - 192 },
    { id: 'help', label: '?  How to Play', y: cam.h - 116 },
  ];
  s.titleButtons = buttons.map(b => ({ ...b, x: bx, w: bw, h: 62 }));
  for (const b of s.titleButtons) {
    const hover = s.mouse.x >= b.x && s.mouse.x <= b.x + b.w && s.mouse.y >= b.y && s.mouse.y <= b.y + b.h;
    g.fillStyle = hover ? '#ffb84d' : 'rgba(29,36,51,.85)';
    roundRect(g, b.x, b.y, b.w, b.h, 18); g.fill();
    g.strokeStyle = '#ffd166'; g.lineWidth = 3; roundRect(g, b.x, b.y, b.w, b.h, 18); g.stroke();
    g.fillStyle = hover ? '#1d2433' : '#fff6df'; g.font = '800 24px system-ui';
    g.fillText(b.label, cam.w / 2, b.y + 40);
  }
  g.font = '600 16px system-ui'; g.fillStyle = 'rgba(255,246,223,.85)';
  g.fillText('WASD move · E talk/ride · Space swing · M map · Shift sprint', cam.w / 2, cam.h - 26);
}
