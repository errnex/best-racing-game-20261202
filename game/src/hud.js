// hud.js — everything drawn on top of the road: lap, position, speed, timer,
// minimap, race progress, nitro and the big centre messages. One job: the HUD.
// The HUD stays off the road: panels hug the edges, the middle stays clear.

import { CFG } from './config.js';
import { kmh } from './physics.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(10,12,22,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function fmtTime(t) {
  if (!isFinite(t) || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t % 1) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function drawHud(ctx, g, width, height) {
  const p = g.player;
  const t = g.track.def;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // --- top-left: LAP + POSITION ---
  panel(ctx, 16, 14, 216, 74);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 30, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial';
  const lapText = p.lap > CFG.totalLaps ? CFG.totalLaps : p.lap;
  ctx.fillText(`${lapText} / ${CFG.totalLaps}`, 78, 40);
  ctx.fillStyle = '#7ee7ff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('POS', 30, 70);
  ctx.fillStyle = p.position <= 3 ? '#ffd23f' : '#ffffff';
  ctx.font = 'bold 30px Arial';
  ctx.fillText(`${ordinal(p.position)} / ${CFG.playerCarCount}`, 78, 74);

  // --- top-centre: race progress bar ---
  const progW = 320;
  const progX = (width - progW) / 2;
  panel(ctx, progX, 16, progW, 30);
  const raceFrac = Math.min(1, p.z / (g.track.length * CFG.totalLaps));
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(progX + 10, 26, progW - 20, 10, 5); ctx.fill();
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath(); ctx.roundRect(progX + 10, 26, (progW - 20) * raceFrac, 10, 5); ctx.fill();
  // Rival dots on the progress bar.
  for (const r of g.rivals) {
    const f = Math.min(1, r.z / (g.track.length * CFG.totalLaps));
    ctx.fillStyle = r.def.body;
    ctx.beginPath(); ctx.arc(progX + 10 + (progW - 20) * f, 31, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(progX + 10 + (progW - 20) * raceFrac, 31, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.stroke();

  // --- top-right: TIME + BEST LAP ---
  panel(ctx, width - 232, 14, 216, 74);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('TIME', width - 218, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial';
  ctx.fillText(fmtTime(p.totalTime), width - 218, 62);
  ctx.fillStyle = '#7ee7ff';
  ctx.font = 'bold 13px Arial';
  const best = p.lapTimes.length ? Math.min(...p.lapTimes) : 0;
  ctx.fillText(`BEST LAP  ${fmtTime(best)}`, width - 218, 80);

  // --- bottom-right: big speed readout + nitro gauge ---
  panel(ctx, width - 232, height - 118, 216, 102);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh(p)), width - 84, height - 52);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 16px Arial';
  ctx.fillText('km/h', width - 30, height - 52);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7ee7ff';
  ctx.font = 'bold 13px Arial';
  ctx.fillText('NITRO  [SHIFT]', width - 218, height - 32);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(width - 218, height - 26, 188, 10, 5); ctx.fill();
  ctx.fillStyle = p.nitroActive ? '#ff9a3d' : '#37c978';
  ctx.beginPath(); ctx.roundRect(width - 218, height - 26, 188 * (p.nitro / 100), 10, 5); ctx.fill();

  // --- bottom-left: minimap ---
  drawMinimap(ctx, g, 16, height - 148, 200, 132);

  // --- centre messages ---
  if (g.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px Arial';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(g.message.text, width / 2 + 3, height * 0.32 + 3);
    ctx.fillStyle = g.message.color || '#ffd23f';
    ctx.fillText(g.message.text, width / 2, height * 0.32);
    if (g.message.sub) {
      ctx.font = 'bold 22px Arial';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(g.message.sub, width / 2, height * 0.32 + 38);
    }
  }

  // --- countdown lights ---
  if (g.state === 'countdown') {
    const cx = width / 2;
    const cy = height * 0.3;
    for (let i = 0; i < 3; i++) {
      const lit = g.countdownStep > i;
      ctx.beginPath();
      ctx.arc(cx - 90 + i * 90, cy, 34, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#ff2e2e' : 'rgba(20,20,30,0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (lit) {
        ctx.fillStyle = 'rgba(255,46,46,0.35)';
        ctx.beginPath();
        ctx.arc(cx - 90 + i * 90, cy, 44, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(g.countdownStep >= 3 ? 'GO!' : 'GET READY', cx, cy + 84);
  }

  ctx.restore();
}

function drawMinimap(ctx, g, x, y, w, h) {
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('TRACK  •  ' + g.track.def.name.toUpperCase(), x + 10, y + 18);
  const pts = g.track.outline;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const pt of pts) {
    minX = Math.min(minX, pt.x); maxX = Math.max(maxX, pt.x);
    minZ = Math.min(minZ, pt.z); maxZ = Math.max(maxZ, pt.z);
  }
  const pad = 12;
  // Independent x/z scales so the track's shape fills the box instead of
  // collapsing to a line on a mostly-straight circuit.
  const sx = (w - pad * 2) / Math.max(1, maxX - minX);
  const sz = (h - 34 - pad) / Math.max(1, maxZ - minZ);
  const ox = x + pad;
  const oy = y + 26;
  const map = (pt) => [ox + (pt.x - minX) * sx, oy + (pt.z - minZ) * sz];
  // Track outline.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((pt, i) => {
    const [mx, my] = map(pt);
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  // Start/finish marker.
  const [fx, fy] = map(pts[0]);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(fx - 4, fy - 4, 8, 8);
  // Rivals.
  for (const r of g.rivals) {
    const frac = (r.z % g.track.length) / g.track.length;
    const idx = Math.min(pts.length - 1, Math.floor(frac * pts.length));
    const [mx, my] = map(pts[idx]);
    ctx.fillStyle = r.def.body;
    ctx.beginPath(); ctx.arc(mx, my, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Player.
  const pfrac = (g.player.z % g.track.length) / g.track.length;
  const pidx = Math.min(pts.length - 1, Math.floor(pfrac * pts.length));
  const [px, py] = map(pts[pidx]);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 2;
  ctx.stroke();
}
