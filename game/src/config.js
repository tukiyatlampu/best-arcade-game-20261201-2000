// NOVA HARVEST — every tunable number and content table in one place.
// Sectors, enemies, power-ups and scoring live here so world.js, scoring.js
// and render.js all read the same truth. Nothing in this file touches the DOM.

export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOP_BAR_H = 64;
export const RAIL_W = 224;
export const ARENA_X = 0;
export const ARENA_Y = TOP_BAR_H;
export const ARENA_W = VIEW_W - RAIL_W;
export const ARENA_H = VIEW_H - TOP_BAR_H;

export const BEST_KEY = 'nova-harvest-best';
export const START_LIVES = 3;
export const MAX_CARGO = 12;
export const PLAYER_R = 15;
export const PLAYER_SPEED = 340;
export const BULLET_SPEED = 640;
export const FIRE_INTERVAL = 0.12;
export const INVULN_SECONDS = 1.4;
export const GRAZE_DIST = 16;
export const SHARD_MAGNET_R = 110;
export const SHARD_COLLECT_R = 30;
export const BEACON_EVERY_SECONDS = 24;
export const COMBO_WINDOW = 4.0;

// A banked haul of N shards pays the triangular sum: 10 + 20 + ... + 10N.
// Hauling 8 shards banks 360; hauling 12 banks 780. Bank before you are hit:
// damage spills half the cargo back into the arena.
export function bankValue(n) {
  return 10 * (n * (n + 1)) / 2;
}

export const ENEMIES = {
  drifter: { name: 'DRIFTER', hp: 1, speed: 62, radius: 15, score: 25, color: '#ff9f43', glow: '#ff6b1a', shape: 'hex', drops: 1 },
  weaver: { name: 'WEAVER', hp: 1, speed: 96, radius: 13, score: 40, color: '#4dd7ff', glow: '#1e90ff', shape: 'tri', drops: 1 },
  splitter: { name: 'SPLITTER', hp: 2, speed: 54, radius: 18, score: 60, color: '#b06bff', glow: '#7a2bff', shape: 'square', drops: 2 },
  tank: { name: 'TANK', hp: 4, speed: 34, radius: 26, score: 100, color: '#ff5d73', glow: '#c81e3a', shape: 'oct', drops: 4 },
  sniper: { name: 'SNIPER', hp: 2, speed: 44, radius: 14, score: 80, color: '#ffe14d', glow: '#ffae00', shape: 'diamond', drops: 2 },
};

export const POWERUPS = {
  spread: { name: 'SPREAD SHOT', seconds: 12, color: '#ff9f43', blurb: 'Triple fire' },
  magnet: { name: 'MAGNET COIL', seconds: 10, color: '#4dd7ff', blurb: 'Shards fly to you' },
  aegis: { name: 'AEGIS SHIELD', seconds: 0, color: '#7dffb0', blurb: 'Blocks one hit' },
  overdrive: { name: 'OVERDRIVE', seconds: 8, color: '#ff5df2', blurb: 'Score x2' },
};

// Seven sectors. Each has its own palette, spawn mix, speed and kill quota.
// Wave clears on quota kills; lingering past par time escalates the spawn rate.
export const SECTORS = [
  { name: 'EMBER FIELDS', sub: 'First light over the scrap belt', bg: '#160a08', nebula: '#3d1408', accent: '#ff9f43', star: '#ffd9a0', quota: 12, interval: 1.15, speed: 1.0, mix: { drifter: 70, weaver: 30 }, par: 75 },
  { name: 'FROST DRIFT', sub: 'Ice shards in the long dark', bg: '#06121d', nebula: '#0b2a44', accent: '#4dd7ff', star: '#cfeeff', quota: 16, interval: 1.0, speed: 1.08, mix: { drifter: 45, weaver: 40, splitter: 15 }, par: 80 },
  { name: 'VOLT STORM', sub: 'Live wire weather, no shelter', bg: '#120d24', nebula: '#2c1550', accent: '#ffe14d', star: '#fff3b0', quota: 20, interval: 0.8, speed: 1.16, mix: { drifter: 35, weaver: 35, splitter: 20, sniper: 10 }, par: 85 },
  { name: 'CRYSTAL DEEP', sub: 'The reef hums back at you', bg: '#041a18', nebula: '#0a3d38', accent: '#3dffc8', star: '#c8ffe9', quota: 24, interval: 0.72, speed: 1.24, mix: { drifter: 30, weaver: 30, splitter: 25, tank: 10, sniper: 5 }, par: 90 },
  { name: 'SPORE NEBULA', sub: 'Beautiful. Do not breathe it in.', bg: '#101a05', nebula: '#2a4410', accent: '#a4ff4d', star: '#e4ffc8', quota: 28, interval: 0.66, speed: 1.32, mix: { drifter: 25, weaver: 30, splitter: 25, tank: 12, sniper: 8 }, par: 95 },
  { name: 'SOLAR FLARE', sub: 'The sun is throwing punches', bg: '#1d0703', nebula: '#4d1206', accent: '#ff5d3d', star: '#ffd0b8', quota: 32, interval: 0.58, speed: 1.42, mix: { drifter: 20, weaver: 30, splitter: 25, tank: 15, sniper: 10 }, par: 100 },
  { name: 'NOVA CORE', sub: 'Everything the belt ever lost', bg: '#170722', nebula: '#3d0f4d', accent: '#ff5df2', star: '#ffd6fb', quota: 40, interval: 0.5, speed: 1.55, mix: { drifter: 15, weaver: 25, splitter: 25, tank: 20, sniper: 15 }, par: 110 },
];
