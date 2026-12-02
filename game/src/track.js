// track.js — builds a track out of road segments and answers "what is at z?".
// One job: the world geometry. Rendering and physics only read it.

import { CFG } from './config.js';

// Deterministic hash: same segment index always grows the same scenery.
export function hash01(n, salt = 0) {
  let h = (n * 374761393 + salt * 668265263) ^ (n >> 3);
  h = (h ^ (h >> 13)) * 1274126177;
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967295;
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * CFG.segmentLength }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * CFG.segmentLength }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    color: Math.floor(n / CFG.rumbleLength) % 2 ? 'dark' : 'light',
    fog: 0,
    clip: 0,
  });
}

// Ease a value from `from` to `to` across n segments (smoothstep in/out).
function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * CFG.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    const t = n / enter;
    addSegment(segments, easeIn(0, curve, t), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    const t = n / leave;
    addSegment(segments, easeInOut(curve, 0, t), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addStraight(segments, n) { addRoad(segments, n, n, n, 0, 0); }

// Place scenery beside the road. Dense on purpose: the screenshot should read
// as a place, not an empty strip. The start/finish gantry sits on segment 0.
function decorate(segments, theme) {
  const kinds = theme === 'night'
    ? ['lamp', 'lamp', 'billboard', 'sign', 'lamp', 'tree']
    : theme === 'dusk'
      ? ['rock', 'tree', 'billboard', 'lamp', 'rock', 'sign']
      : ['palm', 'palm', 'tree', 'billboard', 'lamp', 'sign'];
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    const r = hash01(n, 7);
    if (n > 4 && r < 0.42) {
      const side = hash01(n, 11) < 0.5 ? -1 : 1;
      const kind = kinds[Math.floor(hash01(n, 13) * kinds.length)];
      const offset = 1.35 + hash01(n, 17) * 2.6;
      seg.sprites.push({ kind, offset: side * offset, variant: Math.floor(hash01(n, 19) * 4) });
    }
    if (n > 4 && hash01(n, 23) < 0.14) {
      const side = hash01(n, 29) < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: kinds[Math.floor(hash01(n, 31) * kinds.length)], offset: side * -1 * (1.35 + hash01(n, 37) * 2.6), variant: Math.floor(hash01(n, 41) * 4) });
    }
  }
  // Start/finish gantry: a checkered bridge over the road at segment 2.
  segments[2].sprites.push({ kind: 'gantry', offset: 0, variant: 0 });
  segments[2].sprites.push({ kind: 'gantry', offset: 0, variant: 1 });
}

export function buildTrack(def) {
  const segments = [];
  for (const [len, curve, hill] of def.pieces) {
    // A piece's length is its total segment count, split enter/hold/leave.
    const third = Math.max(4, Math.round(len / 3));
    addRoad(segments, third, third, third, curve, hill);
  }
  decorate(segments, def.theme);
  const length = segments.length * CFG.segmentLength;
  // Minimap outline: sample the centreline every few segments.
  const outline = [];
  let x = 0;
  let dx = 0;
  const step = 6;
  for (let n = 0; n < segments.length; n += step) {
    dx += segments[n].curve * 0.9;
    x += dx;
    outline.push({ x, z: n * CFG.segmentLength });
  }
  return { def, segments, length, outline };
}

export function findSegment(track, z) {
  const n = Math.floor(z / CFG.segmentLength) % track.segments.length;
  return track.segments[n];
}

export function segmentIndex(track, z) {
  return Math.floor(z / CFG.segmentLength) % track.segments.length;
}
