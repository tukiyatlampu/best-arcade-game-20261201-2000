// Staged screenshot scenes. Each one plays the real rules forward from a
// fresh seeded world, steered by a simple autopilot (chase shards, bank a
// full cargo, keep clear of enemies and bolts, fire constantly), so the
// frame is what a real game looks like and the same seed always stages
// the same frame. No state is ever assigned by hand.

import { ARENA_H, ARENA_W, ARENA_Y, STEP } from './config.js';
import { createRandom } from './random.js';
import { sectorOf } from './waves.js';
import { createWorld, EVENT_CLEAR, EVENT_OVER, EVENT_VICTORY, nextSector, resetWorld, stepWorld } from './world.js';

const SAMPLE = 1 / 30;

/**
 * Steer toward the best target, pushed away from near threats. `bankAt`
 * is the cargo size that sends it to a beacon: 6 for safe play, 12 for a
 * showboat run that holds a full haul for the NOVA BANK.
 */
export function autopilot(world, bankAt = 6) {
  const p = world.player;
  let tx = p.x;
  let ty = p.y;
  let hasTarget = false;

  if (world.scoring.cargo >= bankAt && world.beacons.length > 0) {
    const b = world.beacons[0];
    tx = b.x;
    ty = b.y;
    hasTarget = true;
  } else if (world.shards.length > 0) {
    let best = null;
    let bestD = Infinity;
    for (const s of world.shards) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) {
      tx = best.x;
      ty = best.y;
      hasTarget = true;
    }
  }
  if (!hasTarget && world.enemies.length > 0) {
    let top = world.enemies[0];
    for (const e of world.enemies) if (e.y < top.y) top = e;
    tx = top.x;
    ty = p.y;
  }

  let dx = tx - p.x;
  let dy = ty - p.y;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl;
  dy /= dl;

  // Repulsion from anything close enough to hurt. Bolts are dodged from
  // further out: they are fast, aimed, and the main killer in late waves.
  let rx = 0;
  let ry = 0;
  for (const e of world.enemies) {
    const ddx = p.x - e.x;
    const ddy = p.y - e.y;
    const d = Math.hypot(ddx, ddy) || 1;
    if (d < 130) {
      const w = (130 - d) / 130;
      rx += (ddx / d) * w;
      ry += (ddy / d) * w;
    }
  }
  for (const b of world.bolts) {
    const ddx = p.x - b.x;
    const ddy = p.y - b.y;
    const d = Math.hypot(ddx, ddy) || 1;
    if (d < 170) {
      const w = (170 - d) / 170;
      rx += (ddx / d) * w * 1.6;
      ry += (ddy / d) * w * 1.6;
    }
  }
  // (A sniper's aim line is a warning, but stepping sideways off it threw
  // the pilot into other enemies more often than it saved it: the bolt
  // repulsion above is the dodge that works.)
  // Never drift above the top third: threats come from above.
  if (p.y < ARENA_Y + 170) ry += 0.9;

  let x = dx * 1.1 + rx * 2.4;
  let y = dy * 1.1 + ry * 2.4;
  const len = Math.hypot(x, y) || 1;
  x /= len;
  y /= len;
  return { dir: { x, y }, firing: true, mouse: { x: p.x, y: p.y, active: false } };
}

/**
 * A hurried pilot: it holds its ground and fires, but it never dodges, so
 * the belt catches it — with a real run on the board first, like a player
 * who stood their ground one wave too long.
 */
export function recklessPilot(world) {
  return { dir: { x: 0, y: 0 }, firing: true, mouse: { x: world.player.x, y: world.player.y, active: false } };
}

/**
 * Run the world forward with the autopilot until `stop(world, result)` is
 * true or the step budget runs out. Returns the step result that stopped it
 * (or null on budget). Deterministic for a fixed seed.
 */
function runUntil(world, maxSeconds, pilot, stop) {
  const maxSteps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    const result = stepWorld(world, STEP, pilot(world));
    // The caller stages the clear screen on the cleared world, so a clear
    // the caller wants is returned before advancing; any other clear
    // advances the sector here (the live loop does it from the wave-clear
    // screen), or the sim would stall at wave 1.
    if (stop(world, result)) return result;
    if (result === EVENT_CLEAR) {
      nextSector(world);
      continue;
    }
    if (result === EVENT_OVER || result === EVENT_VICTORY) return result;
  }
  return null;
}

/**
 * Stage the named scene on a fresh world. Returns {screen, ledger} where
 * ledger is the wave-clear debrief (or null). Retries from a fresh world
 * with a bumped seed when the pilot dies before the scene is reached.
 */
export function stageShot(name, seed) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const world = createWorld(createRandom(seed + attempt * 7919));
    if (name === 'title') {
      runUntil(world, 6, autopilot, () => false);
      return { world, screen: 'title', ledger: null };
    }
    if (name === 'play') {
      // Reach wave 3, then fight 18 seconds into it: a dense mid-game frame.
      // (runUntil returns the step's result, which is null on ordinary steps,
      // so the wave index — not the return — decides whether we got there.)
      runUntil(world, 170, autopilot, (w) => w.waves.index >= 2);
      if (world.over || world.waves.index < 2) continue;
      // First choice: the NOVA moment itself — a full 12/12 hold banking
      // at the beacon, shockwave still expanding, arena busy. That burst is
      // the game's signature image, so the cover is built around it. The
      // showboat pilot (bankAt 12) holds its haul for the nova instead of
      // banking at 6 like the safe pilot.
      const showboat = (w) => autopilot(w, 12);
      runUntil(world, 90, showboat, (w) => (
        w.nova > 0.55 && w.enemies.length >= 9
        && w.waves.killsInSector >= 5
      ));
      if (world.nova <= 0.55) {
        // No full bank in the window: fall back to a dense mid-wave frame
        // — beacon on screen, a cargo halo worth banking, a busy arena.
        runUntil(world, 30, autopilot, (w) => (
          w.beacons.length > 0 && w.scoring.cargo >= 4 && w.enemies.length >= 9
          && w.waves.killsInSector >= 5
          && w.waves.killsInSector < sectorOf(w.waves).quota - 3
        ));
      }
      if (world.over || world.cleared) continue;
      return { world, screen: 'play', ledger: null };
    }
    if (name === 'waveclear') {
      const result = runUntil(world, 240, autopilot, (w, r) => r === EVENT_CLEAR || r === EVENT_VICTORY);
      if (world.over || (result !== EVENT_CLEAR && result !== EVENT_VICTORY)) continue;
      const lastEvent = world.events.filter((e) => e.kind === 'clear').pop();
      const s = world.scoring;
      const ledger = {
        sector: lastEvent ? lastEvent.sector : 'EMBER FIELDS',
        wave: world.waves.index + 1,
        kills: world.waves.killsInSector,
        bankedCount: s.bankedCount,
        bankedPts: s.bankedTotal,
        grazes: s.grazes,
        grazePts: s.grazes * 25,
        bonus: lastEvent ? lastEvent.bonus : 500,
        score: s.score,
        stars: [world.player.lives === 3, s.biggestHaul >= 8, world.waves.timeInSector <= 110],
      };
      return { world, screen: 'waveclear', ledger };
    }
    // gameover: a pilot that holds its ground and fires but never dodges.
    const result = runUntil(world, 240, recklessPilot, (w, r) => r === EVENT_OVER);
    if (result !== EVENT_OVER) continue;
    return { world, screen: 'over', ledger: null };
  }
  // Fallback: a plain fresh world on the title screen (never an empty frame).
  const world = createWorld(createRandom(seed));
  runUntil(world, 5, autopilot, () => false);
  return { world, screen: 'title', ledger: null };
}

export { resetWorld };
