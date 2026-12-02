// render.js — the pseudo-3D road renderer: sky, sun, mountains, road, scenery,
// rival cars and the player's car. One job: make one frame look like a race.

import { CFG, CAMERA_DEPTH, PLAYER_Z } from './config.js';
import { drawCar } from './cars.js';
import { findSegment } from './track.js';

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / p.camera.z;
  p.screen.x = Math.round(width / 2 - p.screen.scale * p.camera.x * (width / 2));
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * (height / 2));
  p.screen.w = Math.round(p.screen.scale * CFG.roadWidth * (width / 2));
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function fogFactor(n) {
  return 1 / Math.exp((n / CFG.drawDistance) * (n / CFG.drawDistance) * CFG.fogDensity);
}

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 0xff},${n & 0xff},${alpha})`;
}

// ---------------------------------------------------------------- sky ------
function renderSky(ctx, g, width, height) {
  const t = g.track.def;
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  grad.addColorStop(0, t.skyTop);
  grad.addColorStop(0.55, t.skyMid);
  grad.addColorStop(1, t.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height * 0.62);

  // Sun / moon with glow, drifting with the road's curve (parallax).
  const sunX = width * 0.68 - g.skyOffset * width * 0.35;
  const sunY = height * 0.17;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, rgba(t.sunColor, 0.9));
  glow.addColorStop(0.4, rgba(t.sunColor, 0.28));
  glow.addColorStop(1, rgba(t.sunColor, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = t.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Clouds: soft ellipses, two parallax layers.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 7; i++) {
    const cx = (((i * 317 + 90 - g.skyOffset * width * (0.15 + (i % 3) * 0.1)) % (width + 260)) + width + 260) % (width + 260) - 130;
    const cy = 40 + (i * 53) % 130;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 64 + (i % 3) * 22, 13 + (i % 2) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mountain ridges: two jagged layers, parallax by skyOffset. Their bases sit
  // just below the horizon so the grass slices anchor them to the ground.
  drawRidge(ctx, g, width, height, 0.30, 'rgba(64,28,86,0.55)', 0.545, 0);
  drawRidge(ctx, g, width, height, 0.55, 'rgba(30,12,48,0.9)', 0.56, 2.3);
}

function drawRidge(ctx, g, width, height, parallax, color, baseY, phase) {
  const off = (g.skyOffset * parallax * width * 2) % width;
  const base = height * baseY;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-width, base + 30);
  const step = width / 7;
  for (let i = 0; i <= 14; i++) {
    const px = -width + i * step + off;
    const peak = 24 + 78 * Math.abs(Math.sin(i * 1.63 + phase)) + 26 * Math.abs(Math.sin(i * 0.71 + phase * 2));
    ctx.lineTo(px, base - peak);
    // Valleys dip only a quarter of the way down: a continuous range, not
    // isolated pyramids.
    ctx.lineTo(px + step * 0.55, base - peak * 0.22);
  }
  ctx.lineTo(width * 2, base + 30);
  ctx.closePath();
  ctx.fill();
}

// ------------------------------------------------------------- scenery -----
const BILLBOARDS = [
  { bg: '#ff5a1f', fg: '#ffffff', text: 'EMBER COAST GP' },
  { bg: '#14142a', fg: '#7ee7ff', text: 'NITRO  •  SHIFT' },
  { bg: '#ffd23f', fg: '#222831', text: 'TURBO COLA' },
  { bg: '#2f7bff', fg: '#ffffff', text: 'VORTEX RS' },
];

function drawSprite(ctx, g, seg, sprite, width, height) {
  const scale = seg.p1.screen.scale;
  if (scale <= 0) return;
  const destX = seg.p1.screen.x + scale * sprite.offset * CFG.roadWidth * (width / 2);
  const destY = seg.p1.screen.y;
  if (destY > seg.clip) return; // hidden behind a hill crest
  const s = scale * (width / 2);
  ctx.save();
  ctx.translate(destX, destY);
  switch (sprite.kind) {
    case 'palm': drawPalm(ctx, s, sprite.variant); break;
    case 'tree': drawTree(ctx, s, sprite.variant); break;
    case 'rock': drawRock(ctx, s); break;
    case 'lamp': drawLamp(ctx, s, g.track.def.theme); break;
    case 'sign': drawSign(ctx, s, sprite.variant); break;
    case 'billboard': drawBillboard(ctx, s, sprite.variant); break;
    case 'gantry': drawGantry(ctx, s, seg, width, g); break;
    default: break;
  }
  ctx.restore();
}

function drawPalm(ctx, s, v) {
  const h = s * 2.6;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(s * 0.12, -h * 0.6, s * 0.3, -h);
  ctx.stroke();
  ctx.strokeStyle = v % 2 ? '#2f9e44' : '#37b24d';
  ctx.lineWidth = Math.max(2, s * 0.07);
  for (let i = 0; i < 6; i++) {
    const a = (-Math.PI * 0.85) + (i * Math.PI) / 5.2;
    ctx.beginPath();
    ctx.moveTo(s * 0.3, -h);
    ctx.quadraticCurveTo(
      s * 0.3 + Math.cos(a) * s * 0.7, -h + Math.sin(a) * s * 0.55,
      s * 0.3 + Math.cos(a) * s * 1.15, -h + Math.sin(a) * s * 0.9 + s * 0.35);
    ctx.stroke();
  }
}

function drawTree(ctx, s, v) {
  const h = s * 2.2;
  ctx.fillStyle = '#5b3a24';
  ctx.fillRect(-s * 0.07, -h * 0.45, s * 0.14, h * 0.45);
  ctx.fillStyle = v % 2 ? '#2b7a3d' : '#35853f';
  ctx.beginPath(); ctx.arc(0, -h * 0.62, s * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-s * 0.4, -h * 0.42, s * 0.38, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.4, -h * 0.42, s * 0.38, 0, Math.PI * 2); ctx.fill();
}

function drawRock(ctx, s) {
  ctx.fillStyle = '#7a6a5e';
  ctx.beginPath();
  ctx.moveTo(-s * 0.6, 0); ctx.lineTo(-s * 0.4, -s * 0.7); ctx.lineTo(s * 0.1, -s * 0.95);
  ctx.lineTo(s * 0.55, -s * 0.5); ctx.lineTo(s * 0.6, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8d7d6e';
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, -s * 0.7); ctx.lineTo(s * 0.1, -s * 0.95); ctx.lineTo(s * 0.3, -s * 0.4);
  ctx.closePath(); ctx.fill();
}

function drawLamp(ctx, s, theme) {
  ctx.strokeStyle = '#2a2f3a';
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 2.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -s * 2.4); ctx.lineTo(s * 0.35, -s * 2.4); ctx.stroke();
  const glow = theme === 'night';
  ctx.fillStyle = glow ? '#ffe9a8' : '#dfe8ff';
  ctx.beginPath(); ctx.arc(s * 0.38, -s * 2.32, s * 0.12, 0, Math.PI * 2); ctx.fill();
  if (glow) {
    const g2 = ctx.createRadialGradient(s * 0.38, -s * 2.32, 1, s * 0.38, -s * 2.32, s * 0.9);
    g2.addColorStop(0, 'rgba(255,233,168,0.5)');
    g2.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.arc(s * 0.38, -s * 2.32, s * 0.9, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSign(ctx, s, v) {
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(-s * 0.05, -s * 1.5, s * 0.1, s * 1.5);
  ctx.fillStyle = v % 2 ? '#ff9f1c' : '#2f7bff';
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, -s * 1.9); ctx.lineTo(s * 0.55, -s * 1.9);
  ctx.lineTo(s * 0.75, -s * 1.5); ctx.lineTo(-s * 0.55, -s * 1.5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.max(6, s * 0.32)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(v % 2 ? 'TURN' : '320', 0, -s * 1.7);
}

function drawBillboard(ctx, s, v) {
  const b = BILLBOARDS[v % BILLBOARDS.length];
  const w = s * 3.2;
  const h = s * 1.5;
  ctx.fillStyle = '#22242e';
  ctx.fillRect(-s * 0.3, -s * 0.9, s * 0.14, s * 0.9);
  ctx.fillRect(w / 2 - s * 0.44, -s * 0.9, s * 0.14, s * 0.9);
  ctx.fillStyle = b.bg;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h - s * 0.9, w, h, s * 0.12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.stroke();
  ctx.fillStyle = b.fg;
  ctx.font = `bold ${Math.max(7, s * 0.42)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.text, 0, -h / 2 - s * 0.9, w * 0.92);
}

function drawGantry(ctx, s, seg, width, g) {
  // Checkered start/finish bridge spanning the whole road.
  const roadW = seg.p1.screen.w * 2.1;
  const beamH = Math.max(6, s * 0.55);
  const topY = -s * 2.9;
  ctx.fillStyle = '#1c1e26';
  ctx.fillRect(-roadW / 2 - s * 0.35, topY, s * 0.35, s * 2.9);
  ctx.fillRect(roadW / 2, topY, s * 0.35, s * 2.9);
  const cells = 14;
  const cw = roadW / cells;
  for (let i = 0; i < cells; i++) {
    ctx.fillStyle = i % 2 ? '#111111' : '#f5f5f5';
    ctx.fillRect(-roadW / 2 + i * cw, topY, cw, beamH);
  }
  ctx.fillStyle = '#ffd23f';
  ctx.font = `bold ${Math.max(8, s * 0.42)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = `${g.track.def.name.toUpperCase()}  •  FINISH`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(10,10,18,0.85)';
  ctx.beginPath();
  ctx.roundRect(-tw / 2 - s * 0.5, topY - s * 1.15, tw + s, s * 0.75, s * 0.35);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(label, 0, topY - s * 0.77);
}

// -------------------------------------------------------------- road -------
function renderSegment(ctx, width, seg, t) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const y1 = p1.y;
  const y2 = p2.y;
  if (y2 >= y1) return;
  // Grass band for this slice.
  ctx.fillStyle = seg.color === 'light' ? t.grassLight : t.grassDark;
  ctx.fillRect(0, y2, width, y1 - y2);
  // Rumble strips + road.
  const r1 = p1.w * 1.14;
  const r2 = p2.w * 1.14;
  polygon(ctx, p1.x - r1, y1, p1.x - p1.w, y1, p2.x - p2.w, y2, p2.x - r2, y2, seg.color === 'light' ? t.rumbleLight : t.rumbleDark);
  polygon(ctx, p1.x + p1.w, y1, p1.x + r1, y1, p2.x + r2, y2, p2.x + p2.w, y2, seg.color === 'light' ? t.rumbleLight : t.rumbleDark);
  polygon(ctx, p1.x - p1.w, y1, p1.x + p1.w, y1, p2.x + p2.w, y2, p2.x - p2.w, y2, seg.color === 'light' ? t.roadLight : t.roadDark);
  // Lane markers.
  if (seg.color === 'light') {
    const lanew1 = (p1.w * 2) / CFG.lanes;
    const lanew2 = (p2.w * 2) / CFG.lanes;
    for (let lane = 1; lane < CFG.lanes; lane++) {
      const lx1 = p1.x - p1.w + lanew1 * lane;
      const lx2 = p2.x - p2.w + lanew2 * lane;
      polygon(ctx, lx1 - p1.w * 0.012, y1, lx1 + p1.w * 0.012, y1, lx2 + p2.w * 0.012, y2, lx2 - p2.w * 0.012, y2, t.laneColor);
    }
  }
  // Checkered finish strip on the gantry segment.
  if (seg.sprites.some((s) => s.kind === 'gantry')) {
    const cells = 12;
    const cw = (p1.w * 2) / cells;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#111111' : '#f5f5f5';
      ctx.fillRect(p1.x - p1.w + i * cw, y1 - (y1 - y2) * 0.5, cw, (y1 - y2) * 0.5);
    }
  }
  // Fog wash over the whole slice.
  if (seg.fog < 1) {
    ctx.fillStyle = rgba(t.fog, (1 - seg.fog) * 0.85);
    ctx.fillRect(0, y2, width, y1 - y2);
  }
}

// ------------------------------------------------------------- frame -------
export function renderWorld(ctx, g, width, height) {
  const t = g.track.def;
  const player = g.player;
  const track = g.track;
  // The player's z grows across laps; the renderer only ever sees one lap.
  const position = ((player.z % track.length) + track.length) % track.length;
  const playerX = player.x;

  ctx.save();
  // Impact shake on bumps / off-road rumble.
  if (player.bumped > 0 || (player.offRoad && player.speed > 800)) {
    const m = player.bumped > 0 ? 7 : 3;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }

  renderSky(ctx, g, width, height);

  const baseSegment = findSegment(track, position);
  const basePercent = (position % CFG.segmentLength) / CFG.segmentLength;
  const playerSegment = findSegment(track, position + PLAYER_Z);
  const playerPercent = ((position + PLAYER_Z) % CFG.segmentLength) / CFG.segmentLength;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  let maxy = height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  for (let n = 0; n < CFG.drawDistance; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = fogFactor(n);
    seg.clip = maxy;
    project(seg.p1, playerX * CFG.roadWidth - x, playerY + CFG.cameraHeight, position - (seg.looped ? track.length : 0), width, height);
    project(seg.p2, playerX * CFG.roadWidth - x - dx, playerY + CFG.cameraHeight, position - (seg.looped ? track.length : 0), width, height);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    renderSegment(ctx, width, seg, t);
    maxy = seg.p1.screen.y;
  }

  // Sprites and rival cars, far to near.
  for (let n = CFG.drawDistance - 1; n >= 0; n--) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    for (const sprite of seg.sprites) drawSprite(ctx, g, seg, sprite, width, height);
    for (const car of seg.cars) {
      const scale = seg.p1.screen.scale;
      if (scale <= 0) continue;
      const destX = seg.p1.screen.x + scale * car.offset * CFG.roadWidth * (width / 2);
      const destY = seg.p1.screen.y;
      if (destY > seg.clip) continue;
      const w = seg.p1.screen.w * 0.22;
      drawCar(ctx, car.def, destX, destY, Math.max(8, w), { brake: car.speed < 100 });
    }
    seg.cars.length = 0; // cleared every frame; main.js refills from rivals
  }

  // Player car: centred, leaning into steering, hopping with speed.
  const bounce = player.speedPercent > 0.05 ? Math.sin(g.time * 31) * 2.2 * player.speedPercent : 0;
  drawCar(ctx, player.car, width / 2, height - 6, 250, {
    tilt: player.steer * 0.055,
    bounce,
    brake: g.input.down,
    nitro: player.nitroActive,
  });

  // Drift smoke puffs behind the player car.
  if (player.drifting && player.speed > 2000) {
    ctx.fillStyle = 'rgba(230,230,230,0.5)';
    for (let i = 0; i < 5; i++) {
      const px = width / 2 + (Math.random() - 0.5) * 190;
      const py = height - 20 - Math.random() * 26;
      ctx.beginPath();
      ctx.arc(px, py, 8 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Speed lines at the screen edges when flat out.
  if (player.speedPercent > 0.72) {
    const a = (player.speedPercent - 0.72) * 1.6;
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.5})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = (i * 97 + g.time * 900) % height;
      const left = i % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(left ? 6 : width - 6, y);
      ctx.lineTo(left ? 6 : width - 6, y + 46);
      ctx.stroke();
    }
  }

  // Sunset vignette for depth.
  const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.45, width / 2, height / 2, height * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,4,24,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}
