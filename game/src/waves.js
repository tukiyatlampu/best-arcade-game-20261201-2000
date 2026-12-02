// Sector progression: which enemies spawn, how fast, and when a sector ends.
// A sector clears when its kill quota is met. Shards are never a gate —
// enemies always drop them and a slow shard rain trickles in, so progress
// can never stall for lack of pickups. Lingering past par time escalates
// the spawn rate so a sector always ends.

import { SECTORS } from './config.js';
import { weightedPick } from './random.js';

export function createWaves(rng) {
  return {
    index: 0,
    killsInSector: 0,
    timeInSector: 0,
    spawnTimer: 0.6,
    rainTimer: 3,
    beaconTimer: 12,
    surgeTimer: 9,
    escalated: false,
  };
}

export function sectorOf(waves) {
  return SECTORS[Math.min(waves.index, SECTORS.length - 1)];
}

export function sectorCount() {
  return SECTORS.length;
}

/** Spawn interval now: base, tightened 30% past par time. */
export function spawnInterval(waves) {
  const sector = sectorOf(waves);
  return waves.timeInSector > sector.par ? sector.interval * 0.7 : sector.interval;
}

/**
 * Advance the spawners. Calls the callbacks the world passes in:
 * spawnEnemy(type), dropShard(x, y, scattered), spawnBeacon().
 * Returns 'clear' when the quota is met, else null.
 */
export function stepWaves(waves, dt, rng, hooks) {
  const sector = sectorOf(waves);
  waves.timeInSector += dt;
  if (waves.timeInSector > sector.par && !waves.escalated) waves.escalated = true;

  waves.spawnTimer -= dt;
  if (waves.spawnTimer <= 0) {
    waves.spawnTimer = spawnInterval(waves) * rng.range(0.8, 1.2);
    hooks.spawnEnemy(weightedPick(rng, sector.mix));
  }

  // Surges: every few seconds a small formation drops in together, so the
  // arena stays busy and the player is never short of targets.
  waves.surgeTimer -= dt;
  if (waves.surgeTimer <= 0) {
    waves.surgeTimer = rng.range(9, 12);
    for (let i = 0; i < 3; i += 1) hooks.spawnEnemy(weightedPick(rng, sector.mix));
  }

  // Shard rain: a slow trickle so the arena always has something to harvest.
  waves.rainTimer -= dt;
  if (waves.rainTimer <= 0) {
    waves.rainTimer = rng.range(3, 5);
    hooks.dropShard(rng.range(60, 1000), -12, false);
  }

  // Bank beacons drift through regularly; one also spawns on sector clear.
  waves.beaconTimer -= dt;
  if (waves.beaconTimer <= 0) {
    waves.beaconTimer = 24;
    hooks.spawnBeacon();
  }

  return waves.killsInSector >= sector.quota ? 'clear' : null;
}

/** Move to the next sector (or stay on the last); resets sector counters. */
export function advanceSector(waves) {
  const last = waves.index >= SECTORS.length - 1;
  if (!last) waves.index += 1;
  waves.killsInSector = 0;
  waves.timeInSector = 0;
  waves.spawnTimer = 0.8;
  waves.escalated = false;
  return last;
}
