// NOVA HARVEST scoring: one decision, paid in plain numbers.
// Shards orbit the ship as unbanked CARGO. Banking N shards at a beacon pays
// the triangular sum (10 + 20 + ... + 10N), so a big haul pays far more than
// the same shards banked one at a time — but damage spills half the cargo.
// Kills pay their base plus a combo bonus; grazing a threat pays a flat +25.

import { bankValue, ENEMIES, MAX_CARGO } from './config.js';

export const GRAZE_POINTS = 25;

export function createScoring() {
  return {
    score: 0,
    combo: 0,
    bestCombo: 0,
    cargo: 0,
    banked: 0,
    bankedCount: 0,
    kills: 0,
    grazes: 0,
    shardsCollected: 0,
    bankedTotal: 0,
    biggestHaul: 0,
  };
}

/** Kill payout: enemy base + 5 per combo step, doubled while OVERDRIVE runs. */
export function killPoints(type, combo, overdrive) {
  const base = ENEMIES[type].score + combo * 5;
  return overdrive ? base * 2 : base;
}

/** What the current cargo is worth if banked right now. */
export function cargoValue(cargo) {
  return bankValue(cargo);
}

/**
 * Collect one shard: it joins the orbiting cargo (up to MAX_CARGO; beyond
 * that it banks itself instantly at flat value so nothing is ever wasted).
 * Returns the points awarded immediately (0 while it orbits).
 */
export function collectShard(s, overdrive) {
  s.shardsCollected += 1;
  if (s.cargo < MAX_CARGO) {
    s.cargo += 1;
    return 0;
  }
  const pts = overdrive ? 20 : 10;
  s.score += pts;
  s.bankedTotal += pts;
  return pts;
}

/** Bank the whole cargo at a beacon. Returns the points awarded. */
export function bankCargo(s, overdrive) {
  if (s.cargo === 0) return 0;
  let pts = bankValue(s.cargo);
  if (overdrive) pts *= 2;
  s.score += pts;
  s.bankedTotal += pts;
  s.bankedCount += s.cargo;
  if (s.cargo > s.biggestHaul) s.biggestHaul = s.cargo;
  s.cargo = 0;
  return pts;
}

/** Damage spills half the cargo (rounded down) back into the arena. */
export function spillCargo(s) {
  const spilled = Math.floor(s.cargo / 2);
  s.cargo -= spilled;
  return spilled;
}

/** A kill raises the combo and pays out. Returns the points awarded. */
export function awardKill(s, type, overdrive) {
  s.combo += 1;
  if (s.combo > s.bestCombo) s.bestCombo = s.combo;
  const pts = killPoints(type, s.combo, overdrive);
  s.score += pts;
  s.kills += 1;
  return pts;
}

/** A graze pays flat and nudges the combo. Returns the points awarded. */
export function awardGraze(s, overdrive) {
  s.grazes += 1;
  s.combo += 1;
  if (s.combo > s.bestCombo) s.bestCombo = s.combo;
  const pts = overdrive ? GRAZE_POINTS * 2 : GRAZE_POINTS;
  s.score += pts;
  return pts;
}

/** Taking a hit resets the combo. */
export function breakCombo(s) {
  s.combo = 0;
}
