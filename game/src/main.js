// main.js — the game loop and the state machine: menu, countdown, race,
// finish. One job: run the race. Rendering, physics, AI and HUD live elsewhere.

import { CFG, PLAYER_CARS, TRACKS, RIVAL_DEFS, PLAYER_Z } from './config.js';
import { buildTrack, findSegment } from './track.js';
import { createPlayerState, updatePlayer, computePositions } from './physics.js';
import { createRivals, updateRivals } from './ai.js';
import { renderWorld } from './render.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawCar } from './cars.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.width;
canvas.height = CFG.height;

const g = {
  canvas, ctx,
  input: createInput(canvas),
  audio: createAudio(),
  state: 'menu',           // menu | countdown | race | finish
  paused: false,
  time: 0,
  skyOffset: 0,
  track: null,
  player: null,
  rivals: [],
  selectedCar: 0,
  selectedTrack: 0,
  countdownT: 0,
  countdownStep: 0,
  message: null,
  messageUntil: 0,
  results: null,
  finishAnnounced: false,
};

function showMessage(text, sub, color, seconds = 2.2) {
  g.message = { text, sub: sub || '', color: color || '#ffd23f' };
  g.messageUntil = g.time + seconds;
}

function startRace() {
  const trackDef = TRACKS[g.selectedTrack];
  g.track = buildTrack(trackDef);
  g.player = createPlayerState(PLAYER_CARS[g.selectedCar]);
  g.rivals = createRivals(RIVAL_DEFS, g.track);
  // Player starts at the back of the grid.
  g.player.z = 0;
  g.player.x = 0;
  g.state = 'countdown';
  g.countdownT = 0;
  g.countdownStep = 0;
  g.results = null;
  g.finishAnnounced = false;
  g.audio.init();
  g.audio.countdown();
  showMessage('', '', '#ffffff', 0.01);
}

function finishRace() {
  g.state = 'finish';
  const p = g.player;
  const totalLen = g.track.length * CFG.totalLaps;
  const rows = [];
  rows.push({ name: 'YOU (' + p.car.name + ')', color: p.car.body, time: p.totalTime, you: true });
  for (const r of g.rivals) {
    let t;
    if (r.finished) t = r.finishTime;
    else {
      const remaining = Math.max(0, totalLen - r.z);
      t = p.totalTime + remaining / Math.max(2000, r.speed);
    }
    rows.push({ name: r.name + ' (' + r.def.name + ')', color: r.def.body, time: t, you: false });
  }
  rows.sort((a, b) => a.time - b.time);
  g.results = rows;
  g.audio.fanfare();
  const place = rows.findIndex((r) => r.you) + 1;
  g.player.position = place;
  showMessage(place === 1 ? 'YOU WIN!' : 'RACE COMPLETE', `You finished ${place}${place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th'} of ${CFG.playerCarCount}`, place === 1 ? '#ffd23f' : '#ffffff', 999);
}

function backToMenu() {
  g.state = 'menu';
  g.message = null;
  // Attract mode: rebuild the selected track and let the car cruise it.
  g.track = buildTrack(TRACKS[g.selectedTrack]);
  g.player = createPlayerState(PLAYER_CARS[g.selectedCar]);
  g.rivals = createRivals(RIVAL_DEFS, g.track);
  g.player.z = g.track.length * 0.3;
}

function update(dt) {
  g.time += dt;
  if (g.message && g.time > g.messageUntil) g.message = null;

  // Sky parallax follows the road's curve.
  const pSeg = findSegment(g.track, g.player.z + PLAYER_Z);
  g.skyOffset = (g.skyOffset + 0.0012 * pSeg.curve * Math.max(0.15, g.player.speedPercent)) % 1;

  // Screenshot staging freezes the world on one frame (see shots.js).
  if (g.shotHold) return;

  if (g.state === 'menu') {
    // Attract mode: the car cruises the track on its own.
    g.player.speed = 3800;
    g.player.speedPercent = g.player.speed / CFG.maxSpeed;
    g.player.x += (0 - g.player.x) * Math.min(1, dt * 1.5);
    g.player.z += g.player.speed * dt;
    updateRivals(g.rivals, g.track, g.player, dt, false);
    return;
  }

  if (g.state === 'countdown') {
    g.countdownT += dt;
    const step = Math.min(3, Math.floor(g.countdownT / 0.6));
    if (step !== g.countdownStep) {
      g.countdownStep = step;
      if (step === 3) {
        g.state = 'race';
        showMessage('GO!', '', '#37c978', 0.9);
      }
    }
    updateRivals(g.rivals, g.track, g.player, dt, false);
    return;
  }

  if (g.state === 'race') {
    if (g.paused) return;
    const prevLap = g.player.lap;
    updatePlayer(g.player, g.input, g.track, g.rivals, dt);
    updateRivals(g.rivals, g.track, g.player, dt, true);
    g.player.position = computePositions(g.player, g.rivals);
    if (g.player.lap !== prevLap) {
      if (g.player.lap === 2) showMessage('LAP 2', 'Keep pushing — the pack is close', '#ffffff');
      else if (g.player.lap === 3) showMessage('FINAL LAP', 'Everything to play for', '#ff9a3d');
    }
    if (g.player.lap > CFG.totalLaps) finishRace();
    g.audio.setEngine(g.player.speedPercent, true);
    g.audio.setSkid(g.player.drifting);
    return;
  }

  if (g.state === 'finish') {
    // The winner's car cruises on; the world stays alive behind the table.
    g.player.speed = Math.max(2500, g.player.speed * (1 - dt * 0.4));
    g.player.speedPercent = g.player.speed / CFG.maxSpeed;
    g.player.z += g.player.speed * dt;
    updateRivals(g.rivals, g.track, g.player, dt, true);
  }
}

function refillSegmentCars() {
  for (const seg of g.track.segments) seg.cars.length = 0;
  for (const r of g.rivals) {
    const idx = Math.floor(r.z / CFG.segmentLength) % g.track.segments.length;
    g.track.segments[idx].cars.push(r);
  }
}

function drawMenu() {
  const w = CFG.width;
  const h = CFG.height;
  ctx.save();
  // Dim the road so the menu reads.
  ctx.fillStyle = 'rgba(8,6,20,0.55)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px Arial';
  ctx.fillText('EMBER COAST', w / 2, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Arial';
  ctx.fillText('GRAND PRIX', w / 2, 172);
  ctx.fillStyle = '#ff9a3d';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('3 TRACKS  •  3 CARS  •  8 RACERS  •  3 LAPS  •  NITRO', w / 2, 208);

  // Car cards.
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PICK YOUR CAR', w / 2, 258);
  PLAYER_CARS.forEach((car, i) => {
    const x = 210 + i * 290;
    const y = 272;
    const cw = 260;
    const ch = 150;
    ctx.fillStyle = i === g.selectedCar ? 'rgba(255,210,63,0.22)' : 'rgba(10,12,22,0.72)';
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = i === g.selectedCar ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = i === g.selectedCar ? 3 : 1.5;
    ctx.stroke();
    drawCar(ctx, car, x + cw / 2, y + 120, 150, {});
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial';
    ctx.fillText(car.name, x + cw / 2, y + 30);
    ctx.fillStyle = '#7ee7ff';
    ctx.font = '13px Arial';
    ctx.fillText(car.tag, x + cw / 2, y + 52);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px Arial';
    ctx.fillText(`TOP ${Math.round(car.topSpeed * 320)} km/h  •  GRIP ${car.grip.toFixed(2)}`, x + cw / 2, y + 132);
  });

  // Track cards.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('PICK YOUR TRACK', w / 2, 468);
  TRACKS.forEach((tr, i) => {
    const x = 210 + i * 290;
    const y = 482;
    const cw = 260;
    const ch = 84;
    ctx.fillStyle = i === g.selectedTrack ? 'rgba(255,210,63,0.22)' : 'rgba(10,12,22,0.72)';
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = i === g.selectedTrack ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = i === g.selectedTrack ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial';
    ctx.fillText(tr.name, x + cw / 2, y + 32);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '13px Arial';
    ctx.fillText(tr.tag, x + cw / 2, y + 56);
  });

  // Start button.
  const bx = w / 2 - 170;
  const by = 596;
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath(); ctx.roundRect(bx, by, 340, 64, 14); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial';
  ctx.fillText('START RACE', w / 2, by + 42);
  ctx.font = '14px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('Click START or press ENTER  •  Arrows / WASD to drive  •  SHIFT for nitro', w / 2, 700);
  ctx.restore();
}

function drawFinish() {
  const w = CFG.width;
  const h = CFG.height;
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,20,0.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 46px Arial';
  ctx.fillText('RACE RESULTS', w / 2, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Arial';
  ctx.fillText(`${g.track.def.name}  •  ${PLAYER_CARS[g.selectedCar].name}`, w / 2, 122);
  const rows = g.results || [];
  const winner = rows[0];
  const tableX = w / 2 - 300;
  const tableY = 316; // below the YOU WIN! centre message
  const rowH = 44;
  rows.forEach((row, i) => {
    const y = tableY + i * rowH;
    ctx.fillStyle = row.you ? 'rgba(255,210,63,0.18)' : 'rgba(10,12,22,0.6)';
    ctx.beginPath(); ctx.roundRect(tableX, y, 600, rowH - 6, 8); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.fillText(`${i + 1}`, tableX + 18, y + 28);
    ctx.fillStyle = row.color;
    ctx.beginPath(); ctx.arc(tableX + 62, y + 19, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = row.you ? 'bold 20px Arial' : '20px Arial';
    ctx.fillText(row.name, tableX + 82, y + 28);
    ctx.textAlign = 'right';
    const gap = i === 0 ? fmt(row.time) : '+' + fmt(row.time - winner.time);
    ctx.font = '20px Arial';
    ctx.fillText(gap, tableX + 582, y + 28);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('Press R to race again  •  ESC to change car or track', w / 2, tableY + rows.length * rowH + 34);
  ctx.restore();
}

function fmt(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t % 1) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function handleInput() {
  const input = g.input;
  if (input.consumePressed('Enter') && g.state === 'menu') startRace();
  if (input.consumePressed('KeyR') && (g.state === 'race' || g.state === 'finish')) startRace();
  if (input.consumePressed('Escape')) {
    if (g.state === 'race' || g.state === 'finish') backToMenu();
  }
  if (input.consumePressed('KeyP') && g.state === 'race') {
    g.paused = !g.paused;
    showMessage(g.paused ? 'PAUSED' : 'GO!', '', '#ffffff', g.paused ? 999 : 0.8);
    if (!g.paused) g.message = null;
  }
  if (input.consumePressed('KeyM')) {
    g.audio.init();
    const muted = g.audio.toggleMute();
    showMessage(muted ? 'SOUND OFF' : 'SOUND ON', '', '#ffffff', 1);
  }
  const click = input.consumeClick();
  if (click && g.state === 'menu') {
    PLAYER_CARS.forEach((_, i) => {
      if (input.inRect(click, 210 + i * 290, 272, 260, 150)) g.selectedCar = i;
    });
    TRACKS.forEach((_, i) => {
      if (input.inRect(click, 210 + i * 290, 482, 260, 84)) g.selectedTrack = i;
    });
    if (input.inRect(click, CFG.width / 2 - 170, 596, 340, 64)) startRace();
  }
  if (click && g.state === 'finish') {
    // Clicking anywhere on the results screen races again.
    if (input.inRect(click, 0, 0, CFG.width, CFG.height)) startRace();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleInput();
  update(dt);
  refillSegmentCars();
  renderWorld(ctx, g, CFG.width, CFG.height);
  if (g.state === 'race' || g.state === 'countdown') drawHud(ctx, g, CFG.width, CFG.height);
  else if (g.state === 'menu') drawMenu();
  else if (g.state === 'finish') {
    drawFinish();
    drawHud(ctx, g, CFG.width, CFG.height);
  }
  if (g.paused && g.state === 'race') {
    ctx.fillStyle = 'rgba(8,6,20,0.5)';
    ctx.fillRect(0, 0, CFG.width, CFG.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px Arial';
    ctx.fillText('PAUSED', CFG.width / 2, CFG.height / 2);
  }
  requestAnimationFrame(frame);
}

// Boot: menu attract mode on the default track, then stage screenshots.
window.__game = g;
backToMenu();
stageShot(g, { startRace, showMessage });
requestAnimationFrame(frame);
