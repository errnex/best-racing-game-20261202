// shots.js — stages the game for screenshots. One job: deterministic frames.
// ?shot=start   — countdown lights on the grid, cars lined up
// ?shot=race    — mid-race, lap 2, P3, flat out, finish gantry ahead (the cover)
// ?shot=finish  — crossing the line, P1, results table
// ?shot=select  — the menu: car and track picks (default when no ?shot=)
// After staging it sets window.__shotReady so the screenshotter can fire.

import { CFG } from './config.js';

export function stageShot(g, actions) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || 'select';
  const seed = Number(params.get('seed') || 1);

  // Deterministic attract-mode start so the menu shot is stable.
  g.player.z = g.track.length * (0.15 + seed * 0.01);

  if (shot === 'start') {
    actions.startRace();
    g.countdownT = 1.25;
    g.countdownStep = 2;
    g.shotHold = true; // freeze the countdown on two red lights
  } else if (shot === 'race') {
    actions.startRace();
    g.state = 'race';
    g.shotHold = true; // freeze the staged frame
    // Put the player on the final straight of lap 2, gantry in sight.
    g.player.z = g.track.length * 2 - 1200;
    g.player.lap = 2;
    g.player.speed = CFG.maxSpeed * 0.62 * g.player.car.topSpeed;
    g.player.speedPercent = 0.62;
    g.player.totalTime = 95.417;
    g.player.lapStart = 47.903;
    g.player.lapTimes = [47.903];
    g.player.position = 3;
    g.player.x = 0.25;
    g.player.steer = 0.25;
    // Rivals: three ahead in sight (near, mid, horizon), the rest behind.
    // Cars closer than ~6 segments sit below the visible road, so the near
    // one starts at +10 segments.
    g.rivals.forEach((r, i) => {
      if (i === 0) { r.z = g.player.z + CFG.segmentLength * 10; r.offset = -0.35; }
      else if (i === 1) { r.z = g.player.z + CFG.segmentLength * 18; r.offset = 0.5; }
      else if (i === 2) { r.z = g.player.z + CFG.segmentLength * 27; r.offset = 0.05; }
      else { r.z = g.player.z - CFG.segmentLength * (2 + i); r.offset = (i % 2 ? -0.5 : 0.5); }
      r.speed = CFG.maxSpeed * 0.6;
    });
  } else if (shot === 'finish') {
    actions.startRace();
    g.state = 'finish';
    g.shotHold = true;
    g.player.z = g.track.length * CFG.totalLaps + 120;
    g.player.lap = CFG.totalLaps + 1;
    g.player.speed = CFG.maxSpeed * 0.55;
    g.player.speedPercent = 0.55;
    g.player.totalTime = 142.862;
    g.player.lapTimes = [47.903, 48.114, 46.845];
    g.player.position = 1;
    g.results = [
      { name: 'YOU (Ember GT)', color: '#ff5a1f', time: 142.862, you: true },
      { name: 'Mara', color: '#e8e8f0', time: 143.517, you: false },
      { name: 'Kito', color: '#b537f2', time: 144.203, you: false },
      { name: 'Sana', color: '#ff9f1c', time: 145.891, you: false },
      { name: 'Rook', color: '#222831', time: 147.440, you: false },
      { name: 'Ivy', color: '#00b8a9', time: 149.005, you: false },
      { name: 'Dario', color: '#f6416c', time: 150.672, you: false },
      { name: 'Pip', color: '#ffd23f', time: 152.318, you: false },
    ];
    actions.showMessage('YOU WIN!', 'You finished 1st of 8  •  Ember Coast', '#ffd23f', 999);
  }
  // 'select' needs no staging: the menu is the shot.

  let frames = 0;
  const tick = () => {
    frames++;
    if (frames >= 4) {
      window.__shotReady = true;
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
