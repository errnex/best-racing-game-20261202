// ai.js — the seven rival drivers. One job: make the field stay close.
// Rivals slow for corners, pick a racing line, and rubber-band gently so a
// mistake costs places but the race is never decided on lap one.

import { CFG } from './config.js';
import { findSegment, hash01 } from './track.js';

export function createRivals(defs, track) {
  // Grid: staggered two-abreast AHEAD of the start line, player starts last.
  // (Ahead, so the field is visible from the grid at the countdown.)
  return defs.map((def, i) => {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -0.45 : 0.45;
    return {
      def,
      name: def.name,
      z: (row + 1) * CFG.segmentLength * 2.2,
      offset: col,
      targetOffset: col,
      speed: 0,
      skill: def.skill,
      wobble: hash01(i, 3) * Math.PI * 2,
      finished: false,
      finishTime: 0,
    };
  });
}

export function updateRivals(rivals, track, player, dt, racing) {
  const t = player.totalTime;
  for (let i = 0; i < rivals.length; i++) {
    const r = rivals[i];
    if (!racing) {
      r.speed = 0;
      continue;
    }
    const seg = findSegment(track, r.z + CFG.segmentLength);
    const curveSlow = 1 - Math.min(0.45, Math.abs(seg.curve) * 0.09);
    let target = CFG.maxSpeed * 0.86 * r.skill * curveSlow;

    // Rubber band: a rival far behind the player finds a little extra pace,
    // one far ahead backs off, so the pack stays within a few seconds.
    const gap = player.z - r.z;
    if (gap > CFG.segmentLength * 14) target *= 1.06;
    else if (gap < -CFG.segmentLength * 22) target *= 0.94;

    // Ease toward the target speed.
    const rate = target > r.speed ? CFG.accel * 0.9 : CFG.braking * 0.7;
    r.speed += Math.sign(target - r.speed) * Math.min(Math.abs(target - r.speed), Math.abs(rate) * dt);
    r.speed = Math.max(0, r.speed);

    // Racing line: drift toward the inside of the next corner, with a wobble.
    const ideal = Math.max(-0.7, Math.min(0.7, -seg.curve * 0.14));
    r.wobble += dt * 0.7;
    r.targetOffset = ideal + Math.sin(r.wobble + i * 1.7) * 0.22;
    r.offset += (r.targetOffset - r.offset) * Math.min(1, dt * 1.4);

    r.z += r.speed * dt;
    if (!r.finished && r.z >= track.length * CFG.totalLaps) {
      r.finished = true;
      r.finishTime = t;
    }
  }
}

// Rivals visible in a segment, for the renderer and for collisions.
export function rivalsInSegment(rivals, track, segIndex) {
  const out = [];
  for (const r of rivals) {
    const idx = Math.floor(r.z / CFG.segmentLength) % track.segments.length;
    if (idx === segIndex) out.push(r);
  }
  return out;
}
