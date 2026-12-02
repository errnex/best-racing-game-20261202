// cars.js — draws every car as vector art on the canvas. No image files.
// One job: car silhouettes. Three body styles, told apart at a glance.

export function drawCar(ctx, def, cx, bottomY, w, opts = {}) {
  const h = w * 0.52;
  const tilt = opts.tilt || 0;       // radians, leans into a turn
  const bounce = opts.bounce || 0;   // px, suspension hop at speed
  const brake = !!opts.brake;        // brake lights on
  const nitro = !!opts.nitro;        // flame out the back
  ctx.save();
  ctx.translate(cx, bottomY - bounce);
  ctx.rotate(tilt);
  ctx.scale(w / 200, w / 200);
  ctx.translate(-100, -104);

  const body = def.body;
  const accent = def.accent;
  const dark = shade(body, -38);
  const darker = shade(body, -70);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, 12, 96, 176, 10, 5);
  ctx.fill();

  // Rear wheels
  ctx.fillStyle = '#101014';
  roundRect(ctx, 8, 62, 26, 38, 6);
  ctx.fill();
  roundRect(ctx, 166, 62, 26, 38, 6);
  ctx.fill();
  ctx.fillStyle = '#3a3f4a';
  roundRect(ctx, 14, 68, 14, 26, 4);
  ctx.fill();
  roundRect(ctx, 172, 68, 14, 26, 4);
  ctx.fill();

  if (def.style === 'openwheel') {
    // Open-wheel single seater: exposed wheels, narrow body, big rear wing.
    ctx.fillStyle = '#101014';
    roundRect(ctx, 2, 44, 22, 34, 6);
    ctx.fill();
    roundRect(ctx, 176, 44, 22, 34, 6);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(70, 96); ctx.lineTo(78, 34); ctx.lineTo(122, 34); ctx.lineTo(130, 96);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(74, 96); ctx.lineTo(80, 40); ctx.lineTo(120, 40); ctx.lineTo(126, 96);
    ctx.closePath(); ctx.fill();
    // Driver helmet
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(100, 30, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(20,20,30,0.85)';
    ctx.beginPath(); ctx.arc(100, 28, 9, 0, Math.PI * 2); ctx.fill();
    // Rear wing
    ctx.fillStyle = darker;
    roundRect(ctx, 30, 88, 140, 10, 4); ctx.fill();
    ctx.fillStyle = body;
    roundRect(ctx, 34, 84, 132, 8, 4); ctx.fill();
  } else if (def.style === 'buggy') {
    // Dune buggy: tall stance, roll cage, chunky tyres, spare on the back.
    ctx.fillStyle = '#101014';
    roundRect(ctx, 6, 56, 30, 44, 8);
    ctx.fill();
    roundRect(ctx, 164, 56, 30, 44, 8);
    ctx.fill();
    ctx.strokeStyle = darker;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(52, 92); ctx.lineTo(62, 44); ctx.lineTo(138, 44); ctx.lineTo(148, 92);
    ctx.stroke();
    ctx.fillStyle = body;
    roundRect(ctx, 48, 66, 104, 30, 10); ctx.fill();
    ctx.fillStyle = accent;
    roundRect(ctx, 48, 66, 104, 8, 4); ctx.fill();
    // Spare wheel on the back
    ctx.fillStyle = '#101014';
    ctx.beginPath(); ctx.arc(100, 82, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b7280';
    ctx.beginPath(); ctx.arc(100, 82, 7, 0, Math.PI * 2); ctx.fill();
    // Roof light bar
    ctx.fillStyle = '#ffe9a8';
    roundRect(ctx, 74, 40, 52, 7, 3); ctx.fill();
  } else {
    // Coupe: wide low body, glass canopy, spoiler, twin exhausts.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(28, 96); ctx.lineTo(34, 58); ctx.lineTo(52, 46);
    ctx.lineTo(148, 46); ctx.lineTo(166, 58); ctx.lineTo(172, 96);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(32, 96); ctx.lineTo(38, 62); ctx.lineTo(54, 50);
    ctx.lineTo(146, 50); ctx.lineTo(162, 62); ctx.lineTo(168, 96);
    ctx.closePath(); ctx.fill();
    // Glass canopy
    ctx.fillStyle = 'rgba(16,24,40,0.92)';
    ctx.beginPath();
    ctx.moveTo(62, 50); ctx.lineTo(72, 26); ctx.lineTo(128, 26); ctx.lineTo(138, 50);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(140,200,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(68, 48); ctx.lineTo(75, 30); ctx.lineTo(96, 30); ctx.lineTo(90, 48);
    ctx.closePath(); ctx.fill();
    // Centre stripe
    ctx.fillStyle = accent;
    ctx.fillRect(94, 26, 12, 70);
    // Spoiler
    ctx.fillStyle = darker;
    roundRect(ctx, 22, 40, 156, 9, 4); ctx.fill();
    ctx.fillStyle = body;
    roundRect(ctx, 26, 37, 148, 7, 3); ctx.fill();
    // Exhausts
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(76, 92, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(124, 92, 5, 0, Math.PI * 2); ctx.fill();
  }

  // Tail lights (glow red when braking)
  ctx.fillStyle = brake ? '#ff2e2e' : '#c22';
  roundRect(ctx, 34, 78, 26, 8, 3); ctx.fill();
  roundRect(ctx, 140, 78, 26, 8, 3); ctx.fill();
  if (brake) {
    ctx.fillStyle = 'rgba(255,46,46,0.35)';
    roundRect(ctx, 28, 72, 38, 20, 6); ctx.fill();
    roundRect(ctx, 134, 72, 38, 20, 6); ctx.fill();
  }

  // Nitro flame
  if (nitro) {
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(70, 100); ctx.lineTo(76, 128); ctx.lineTo(82, 100);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(118, 100); ctx.lineTo(124, 128); ctx.lineTo(130, 100);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(73, 100); ctx.lineTo(76, 116); ctx.lineTo(79, 100);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(121, 100); ctx.lineTo(124, 116); ctx.lineTo(127, 100);
    ctx.closePath(); ctx.fill();
  }

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}
