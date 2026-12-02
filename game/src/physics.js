// physics.js — the player car's motion: throttle, braking, steering, curves,
// off-road drag, nitro and bumping rival cars. One job: move the player.

import { CFG } from './config.js';
import { findSegment } from './track.js';

export function createPlayerState(carDef) {
  return {
    car: carDef,
    z: 0,                 // distance along the track
    x: 0,                 // lateral: -1..1 is on the road
    speed: 0,
    speedPercent: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    totalTime: 0,
    position: CFG.playerCarCount,
    offRoad: false,
    drifting: false,
    nitro: 100,           // 0..100, refills slowly
    nitroActive: false,
    bumped: 0,            // shake timer after a hit
    steer: 0,             // smoothed steering input
  };
}

export function updatePlayer(p, input, track, rivals, dt) {
  const seg = findSegment(track, p.z + CFG.segmentLength);
  const topSpeed = CFG.maxSpeed * p.car.topSpeed;
  const speedPercent = p.speed / topSpeed;

  // --- throttle / brake ---
  if (input.up) {
    p.speed += CFG.accel * p.car.accel * dt;
  } else if (input.down) {
    p.speed += CFG.braking * dt;
  } else {
    p.speed += CFG.decel * dt;
  }

  // --- nitro: Shift spends the gauge for a 35% top-speed boost ---
  p.nitroActive = false;
  if (input.nitro && p.nitro > 0 && p.speed > topSpeed * 0.4) {
    p.nitroActive = true;
    p.nitro = Math.max(0, p.nitro - 34 * dt);
    p.speed += CFG.accel * 1.6 * dt;
  } else {
    p.nitro = Math.min(100, p.nitro + 4 * dt);
  }

  // --- steering: sharper at low speed, curves throw the car outward ---
  const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  p.steer += (steerTarget - p.steer) * Math.min(1, dt * 10);
  const dx = dt * 2.4 * speedPercent * p.steer * p.car.grip;
  const startX = p.x;
  p.x += dx;
  p.x -= dx * speedPercent * seg.curve * CFG.centrifugal * (1 / p.car.grip);
  p.drifting = Math.abs(p.steer) > 0.6 && speedPercent > 0.55 && Math.abs(seg.curve) > 1;

  // --- off-road ---
  p.offRoad = Math.abs(p.x) > 1;
  if (p.offRoad) {
    if (p.speed > CFG.offRoadLimit) p.speed += CFG.offRoadDecel * dt;
    // Rumble strips push back toward the road edge.
    if (Math.abs(p.x) > 2.2) p.x = Math.sign(p.x) * 2.2;
  }

  // --- rival collisions: same segment, overlapping lane ---
  for (const r of rivals) {
    const rz = ((r.z - p.z) % track.length + track.length) % track.length;
    if (rz < CFG.segmentLength * 1.4 && rz > -CFG.segmentLength * 0.6) {
      if (Math.abs(r.offset - p.x) < 0.42) {
        if (p.speed > r.speed) {
          p.speed = Math.min(p.speed, r.speed * 0.92);
          p.bumped = 0.35;
          p.x = startX + (p.x < r.offset ? -0.12 : 0.12);
        }
      }
    }
  }
  if (p.bumped > 0) p.bumped -= dt;

  // --- clamp and advance ---
  const cap = p.nitroActive ? topSpeed * 1.35 : topSpeed;
  p.speed = Math.max(0, Math.min(cap, p.speed));
  p.speedPercent = p.speed / topSpeed;
  p.z += p.speed * dt;
  p.totalTime += dt;

  // --- laps ---
  const lapLen = track.length;
  const lap = Math.floor(p.z / lapLen) + 1;
  if (lap !== p.lap) {
    if (lap > p.lap && lap <= CFG.totalLaps + 1) {
      p.lapTimes.push(p.totalTime - p.lapStart);
      p.lapStart = p.totalTime;
    }
    p.lap = lap;
  }
  return p;
}

// Race position: rank every car by total distance covered.
export function computePositions(player, rivals) {
  const all = [{ isPlayer: true, dist: player.z }, ...rivals.map((r) => ({ isPlayer: false, dist: r.z }))];
  all.sort((a, b) => b.dist - a.dist);
  return all.findIndex((c) => c.isPlayer) + 1;
}

export function kmh(p) {
  return Math.round((p.speed / CFG.maxSpeed) * 320);
}
