// config.js — every tunable number, car and track definition for Ember Coast Grand Prix.
// One job: hold the data. Physics, rendering and race logic live in their own files.

export const CFG = {
  width: 1280,
  height: 800,
  segmentLength: 200,
  rumbleLength: 3,
  lanes: 3,
  roadWidth: 2200,
  cameraHeight: 1050,
  fieldOfView: 100,
  drawDistance: 200,
  fogDensity: 5,
  maxSpeed: 12000,          // units per second at full throttle
  accel: 12000 / 5,         // 0 to top speed in ~5 s
  braking: -12000,
  decel: -12000 / 5,        // coasting
  offRoadDecel: -12000 / 1.4,
  offRoadLimit: 12000 / 4,
  centrifugal: 0.32,         // how hard a curve throws the car outward
  totalLaps: 3,
  playerCarCount: 8,         // player + 7 rivals
  step: 1 / 60,
};

// Camera depth from the field of view: 1 / tan(fov/2).
export const CAMERA_DEPTH = 1 / Math.tan(((CFG.fieldOfView / 2) * Math.PI) / 180);
export const PLAYER_Z = CFG.cameraHeight * CAMERA_DEPTH;

// ---------------------------------------------------------------------------
// Cars: three player cars that play differently, seven rivals.
// topSpeed is a fraction of CFG.maxSpeed; accel and grip trade against it.
// ---------------------------------------------------------------------------
export const PLAYER_CARS = [
  {
    id: 'ember',
    name: 'Ember GT',
    tag: 'Balanced coupe',
    body: '#ff5a1f',
    accent: '#ffd23f',
    style: 'coupe',
    topSpeed: 1.0,
    accel: 1.0,
    grip: 1.0,
    blurb: 'The all-rounder. Quick everywhere, forgiving in the corners.',
  },
  {
    id: 'vortex',
    name: 'Vortex RS',
    tag: 'Top-speed missile',
    body: '#2f7bff',
    accent: '#7ee7ff',
    style: 'openwheel',
    topSpeed: 1.08,
    accel: 0.88,
    grip: 0.92,
    blurb: 'Fastest on the straights. Brake early or the corners will eat you.',
  },
  {
    id: 'dune',
    name: 'Dune Fox',
    tag: 'Grip monster',
    body: '#37c978',
    accent: '#e8ff5a',
    style: 'buggy',
    topSpeed: 0.94,
    accel: 1.12,
    grip: 1.18,
    blurb: 'Hugs the tarmac and launches out of corners. Slower flat-out.',
  },
];

export const RIVAL_DEFS = [
  { name: 'Mara',   body: '#e8e8f0', accent: '#ff2e63', style: 'coupe',     skill: 0.99 },
  { name: 'Kito',   body: '#b537f2', accent: '#ffd23f', style: 'openwheel', skill: 0.97 },
  { name: 'Sana',   body: '#ff9f1c', accent: '#222222', style: 'coupe',     skill: 0.95 },
  { name: 'Rook',   body: '#222831', accent: '#ff5a1f', style: 'buggy',     skill: 0.93 },
  { name: 'Ivy',    body: '#00b8a9', accent: '#ffffff', style: 'coupe',     skill: 0.91 },
  { name: 'Dario',  body: '#f6416c', accent: '#ffd23f', style: 'openwheel', skill: 0.89 },
  { name: 'Pip',    body: '#ffd23f', accent: '#222831', style: 'buggy',     skill: 0.87 },
];

// ---------------------------------------------------------------------------
// Tracks. Each piece: [segments, curve, hill]. Curve -6..6, hill -40..40.
// A lap runs ~60-75 s at race pace. The first straight is the start/finish.
// ---------------------------------------------------------------------------
export const TRACKS = [
  {
    id: 'coast',
    name: 'Ember Coast',
    tag: 'Sunset seaside sweepers',
    theme: 'sunset',
    skyTop: '#2b1a5e',
    skyMid: '#c94b7c',
    skyLow: '#ff9a3d',
    sunColor: '#ffe9a8',
    grassLight: '#3f7d3a',
    grassDark: '#386f34',
    roadLight: '#4a4a52',
    roadDark: '#45454d',
    rumbleLight: '#f5f0e6',
    rumbleDark: '#d93b2b',
    laneColor: '#e8e8e8',
    fog: '#e08a5a',
    pieces: [
      [120, 0, 0], [80, 2, 0], [80, 0, 12], [100, -3, 0], [60, 0, -18],
      [120, 4, 0], [80, 0, 20], [100, -2, 0], [60, 0, 0], [120, -5, -12],
      [80, 0, 0], [100, 3, 18], [80, 0, 0], [120, -4, 0], [60, 0, -20],
      [100, 2, 0], [80, 0, 14], [120, -3, 0], [60, 0, 0], [100, 5, -10],
      [80, 0, 0], [120, -2, -4], [80, 0, 0], [100, 0, 0],
    ],
  },
  {
    id: 'canyon',
    name: 'Canyon Rush',
    tag: 'Red-rock hairpins',
    theme: 'dusk',
    skyTop: '#1d1033',
    skyMid: '#8e2f5c',
    skyLow: '#ff6b35',
    sunColor: '#ffb347',
    grassLight: '#8a5a33',
    grassDark: '#7d4f2c',
    roadLight: '#4d4540',
    roadDark: '#47403a',
    rumbleLight: '#f5f0e6',
    rumbleDark: '#2b2b2b',
    laneColor: '#ffd23f',
    fog: '#c96a4a',
    pieces: [
      [100, 0, 0], [60, 5, 0], [60, 0, 16], [80, -6, 0], [60, 0, -14],
      [100, 3, 0], [60, -5, 22], [80, 0, 0], [60, 6, 0], [100, -4, -18],
      [60, 0, 0], [80, 5, 0], [60, 0, 20], [100, -6, 0], [60, 0, -12],
      [80, 4, 0], [60, 0, 0], [100, -5, 6], [80, 0, 0], [60, 3, 0],
      [100, 0, -20], [80, 0, 0], [100, -2, 0], [80, 0, 0],
    ],
  },
  {
    id: 'harbor',
    name: 'Neon Harbor',
    tag: 'Night city sprint',
    theme: 'night',
    skyTop: '#050510',
    skyMid: '#141a3a',
    skyLow: '#2a1a4a',
    sunColor: '#cfe8ff',
    grassLight: '#232a3a',
    grassDark: '#1f2534',
    roadLight: '#3a3f4d',
    roadDark: '#353a47',
    rumbleLight: '#e8f0ff',
    rumbleDark: '#ff2e88',
    laneColor: '#7ee7ff',
    fog: '#1a2038',
    pieces: [
      [140, 0, 0], [80, -3, 0], [60, 0, 10], [100, 4, 0], [60, 0, 0],
      [80, -5, -12], [100, 0, 0], [60, 3, 14], [80, 0, 0], [120, -4, 0],
      [60, 0, -16], [100, 5, 0], [80, 0, 12], [60, -3, 0], [100, 0, 0],
      [80, 4, -10], [60, 0, 0], [120, -5, 0], [80, 0, 14], [60, 2, 0],
      [100, 0, 0], [80, -2, -12], [100, 0, 0], [80, 0, 0],
    ],
  },
];

// Scenery kinds placed beside the road. Weighted by theme in track.js.
export const SCENERY = ['palm', 'tree', 'billboard', 'lamp', 'rock', 'sign'];
