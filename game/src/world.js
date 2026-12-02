// NOVA HARVEST world: entities, movement, collisions and the rules that
// turn them into score. The world is pure logic — no DOM, no canvas, no
// audio calls — so it can be stepped headlessly and deterministically.
// Every step appends plain event objects to world.events for the loop to
// play as sound, log lines and floating text.

import {
  ARENA_H, ARENA_W, ARENA_X, ARENA_Y, BULLET_SPEED, COMBO_WINDOW,
  ENEMIES, FIRE_INTERVAL, GRAZE_DIST, INVULN_SECONDS, MAX_CARGO,
  PLAYER_R, PLAYER_SPEED, POWERUPS, SECTORS, SHARD_COLLECT_R,
  SHARD_MAGNET_R, START_LIVES, STEP,
} from './config.js';
import { createScoring, awardGraze, awardKill, bankCargo, breakCombo, collectShard, spillCargo } from './scoring.js';
import { advanceSector, createWaves, sectorCount, sectorOf, stepWaves } from './waves.js';

export const EVENT_CLEAR = 'clear';
export const EVENT_OVER = 'over';
export const EVENT_VICTORY = 'victory';

export function createWorld(rng) {
  const world = {
    rng,
    scoring: createScoring(),
    waves: createWaves(rng),
    player: null,
    bullets: [],
    bolts: [],
    enemies: [],
    shards: [],
    beacons: [],
    powerups: [],
    particles: [],
    texts: [],
    time: 0,
    shake: 0,
    flash: 0,
    over: false,
    victory: false,
    killer: null,
    killerKind: null,
    deathX: 0,
    deathY: 0,
    cleared: false,
    events: [],
    stars: [],
  };
  for (let i = 0; i < 90; i += 1) {
    world.stars.push({
      x: rng.range(0, ARENA_W), y: rng.range(ARENA_Y, ARENA_Y + ARENA_H),
      r: rng.range(0.6, 2.2), tw: rng.range(0, Math.PI * 2), speed: rng.range(6, 26),
    });
  }
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  const s = world.scoring;
  s.score = 0; s.combo = 0; s.bestCombo = 0; s.cargo = 0; s.banked = 0;
  s.bankedCount = 0; s.kills = 0; s.grazes = 0; s.shardsCollected = 0;
  s.bankedTotal = 0; s.biggestHaul = 0;
  world.waves = createWaves(world.rng);
  world.player = {
    x: ARENA_W / 2, y: ARENA_Y + ARENA_H - 90, vx: 0, vy: 0,
    lives: START_LIVES, invuln: 0, fireTimer: 0, comboTimer: 0,
    spread: 0, magnet: 0, aegis: false, overdrive: 0,
  };
  world.bullets = [];
  world.bolts = [];
  world.enemies = [];
  world.shards = [];
  world.beacons = [];
  world.powerups = [];
  world.particles = [];
  world.texts = [];
  world.time = 0;
  world.shake = 0;
  world.flash = 0;
  world.nova = 0;
  world.novaX = 0;
  world.novaY = 0;
  world.over = false;
  world.victory = false;
  world.killer = null;
  world.killerKind = null;
  world.cleared = false;
  world.events = [];
}

function emit(world, event) {
  world.events.push(event);
}

export function takeEvents(world) {
  const out = world.events;
  world.events = [];
  return out;
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng.range(0, Math.PI * 2);
    const v = world.rng.range(speed * 0.3, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: world.rng.range(0.3, 0.7), maxLife: 0.7, color,
      size: world.rng.range(2, 5),
    });
  }
}

function floatText(world, x, y, text, color, size) {
  world.texts.push({ x, y, life: 1.1, maxLife: 1.1, text, color, size: size || 18 });
}

function spawnEnemy(world, type) {
  const def = ENEMIES[type];
  const sector = sectorOf(world.waves);
  const x = world.rng.range(50, ARENA_W - 50);
  const enemy = {
    type, x, y: -30, hp: def.hp, radius: def.radius,
    vy: def.speed * sector.speed * world.rng.range(0.9, 1.15),
    vx: 0, t: 0, grazed: false, aiming: 0, fireTimer: world.rng.range(1.2, 2.4),
    phase: world.rng.range(0, Math.PI * 2), baseX: x,
  };
  world.enemies.push(enemy);
}

function spawnBeacon(world) {
  world.beacons.push({
    x: world.rng.range(120, ARENA_W - 120), y: ARENA_Y + 70,
    vy: 14, radius: 46, t: 0,
  });
  emit(world, { kind: 'beacon' });
}

function dropShards(world, x, y, n, scattered) {
  for (let i = 0; i < n; i += 1) {
    world.shards.push({
      x: x + world.rng.range(-14, 14), y: y + world.rng.range(-8, 8),
      vx: scattered ? world.rng.range(-90, 90) : world.rng.range(-12, 12),
      vy: scattered ? world.rng.range(-70, 10) : world.rng.range(46, 78),
      t: world.rng.range(0, Math.PI * 2), value: 10,
    });
  }
}

function dropPowerup(world, x, y) {
  const kind = world.rng.pick(Object.keys(POWERUPS));
  world.powerups.push({ kind, x, y, vy: 58, t: 0 });
}

function killEnemy(world, enemy, index) {
  const def = ENEMIES[enemy.type];
  const p = world.player;
  const pts = awardKill(world.scoring, enemy.type, p.overdrive > 0);
  p.comboTimer = COMBO_WINDOW;
  world.waves.killsInSector += 1;
  burst(world, enemy.x, enemy.y, def.color, 14, 190);
  floatText(world, enemy.x, enemy.y - 18, `+${pts}`, '#ffffff', 19);
  emit(world, { kind: 'kill', type: enemy.type, pts, x: enemy.x, y: enemy.y });
  dropShards(world, enemy.x, enemy.y, def.drops, false);
  if (enemy.type === 'tank') dropPowerup(world, enemy.x, enemy.y);
  else if (world.rng.next() < 0.06) dropPowerup(world, enemy.x, enemy.y);
  if (enemy.type === 'splitter') {
    spawnEnemy(world, 'drifter');
    const tail = world.enemies[world.enemies.length - 1];
    tail.x = enemy.x - 26; tail.y = enemy.y + 6;
    spawnEnemy(world, 'drifter');
    const tail2 = world.enemies[world.enemies.length - 1];
    tail2.x = enemy.x + 26; tail2.y = enemy.y + 6;
  }
  world.enemies.splice(index, 1);
}

function damagePlayer(world, killerName, killerKind, x, y) {
  const p = world.player;
  if (p.invuln > 0 || world.over) return;
  if (p.aegis) {
    p.aegis = false;
    p.invuln = INVULN_SECONDS;
    burst(world, p.x, p.y, '#7dffb0', 18, 220);
    floatText(world, p.x, p.y - 30, 'AEGIS BLOCKED IT', '#7dffb0', 20);
    emit(world, { kind: 'aegis', x: p.x, y: p.y });
    return;
  }
  p.lives -= 1;
  const spilled = spillCargo(world.scoring);
  breakCombo(world.scoring);
  if (spilled > 0) dropShards(world, p.x, p.y, spilled, true);
  world.flash = 0.55;
  world.shake = 14;
  p.invuln = INVULN_SECONDS;
  burst(world, p.x, p.y, '#ff5d73', 22, 260);
  emit(world, { kind: 'hit', killer: killerName, lives: p.lives, spilled, x: p.x, y: p.y });
  if (p.lives <= 0) {
    world.over = true;
    world.killer = killerName;
    world.killerKind = killerKind;
    world.deathX = x;
    world.deathY = y;
    burst(world, p.x, p.y, '#ffffff', 40, 320);
    emit(world, { kind: 'over', killer: killerName, score: world.scoring.score });
  }
}

function firePlayer(world) {
  const p = world.player;
  const spread = p.spread > 0;
  const angles = spread ? [-0.16, 0, 0.16] : [0];
  for (const a of angles) {
    world.bullets.push({
      x: p.x, y: p.y - 20, vx: Math.sin(a) * BULLET_SPEED, vy: -Math.cos(a) * BULLET_SPEED,
      radius: 4, damage: 1,
    });
  }
  emit(world, { kind: 'shoot' });
}

function stepPlayer(world, dt, input) {
  const p = world.player;
  const dir = input.dir || { x: 0, y: 0 };
  let ax = dir.x;
  let ay = dir.y;
  if (ax === 0 && ay === 0 && input.mouse && input.mouse.active) {
    const dx = input.mouse.x - p.x;
    const dy = input.mouse.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      ax = dx / d;
      ay = dy / d;
    }
  }
  const accel = 2600;
  p.vx += ax * accel * dt;
  p.vy += ay * accel * dt;
  p.vx *= Math.pow(0.0015, dt);
  p.vy *= Math.pow(0.0015, dt);
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > PLAYER_SPEED) {
    p.vx = (p.vx / speed) * PLAYER_SPEED;
    p.vy = (p.vy / speed) * PLAYER_SPEED;
  }
  p.x = Math.max(ARENA_X + 24, Math.min(ARENA_X + ARENA_W - 24, p.x + p.vx * dt));
  p.y = Math.max(ARENA_Y + 24, Math.min(ARENA_Y + ARENA_H - 24, p.y + p.vy * dt));
  if (p.invuln > 0) p.invuln -= dt;
  if (p.spread > 0) p.spread -= dt;
  if (p.magnet > 0) p.magnet -= dt;
  if (p.overdrive > 0) p.overdrive -= dt;
  p.fireTimer -= dt;
  if (input.firing && p.fireTimer <= 0 && !world.over) {
    p.fireTimer = FIRE_INTERVAL;
    firePlayer(world);
  }
  if (world.scoring.combo > 0) {
    p.comboTimer -= dt;
    if (p.comboTimer <= 0) world.scoring.combo = 0;
  }
}

function stepEnemies(world, dt) {
  const p = world.player;
  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    const def = ENEMIES[e.type];
    e.t += dt;
    if (e.type === 'weaver') {
      e.y += e.vy * dt;
      e.x = e.baseX + Math.sin(e.t * 2.4 + e.phase) * 90;
    } else if (e.type === 'sniper') {
      if (e.y < 150) {
        e.y += e.vy * dt;
      } else {
        e.x = e.baseX + Math.sin(e.t * 1.1 + e.phase) * 70;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.aiming <= 0) {
          e.aiming = 0.8;
          e.fireTimer = 2.6;
        }
        if (e.aiming > 0) {
          e.aiming -= dt;
          if (e.aiming <= 0) {
            const dx = p.x - e.x;
            const dy = p.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            world.bolts.push({
              x: e.x, y: e.y + 10, vx: (dx / d) * 265, vy: (dy / d) * 265,
              radius: 5, grazed: false, t: 0,
            });
            emit(world, { kind: 'snipe', x: e.x, y: e.y });
          }
        }
      }
    } else {
      e.y += e.vy * dt;
      e.x += Math.sin(e.t * 1.6 + e.phase) * 12 * dt;
    }
    if (e.y > ARENA_Y + ARENA_H + 40) world.enemies.splice(i, 1);
  }
}

function stepBullets(world, dt) {
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < ARENA_Y - 20 || b.x < -20 || b.x > ARENA_W + 20) {
      world.bullets.splice(i, 1);
      continue;
    }
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < b.radius + e.radius) {
        world.bullets.splice(i, 1);
        e.hp -= b.damage;
        burst(world, b.x, b.y, '#ffffff', 3, 90);
        if (e.hp <= 0) killEnemy(world, e, j);
        break;
      }
    }
  }
  for (let i = world.bolts.length - 1; i >= 0; i -= 1) {
    const b = world.bolts[i];
    b.t += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > ARENA_Y + ARENA_H + 20 || b.x < -20 || b.x > ARENA_W + 20 || b.y < ARENA_Y - 20) {
      world.bolts.splice(i, 1);
    }
  }
}

function stepShards(world, dt) {
  const p = world.player;
  const magnetR = p.magnet > 0 ? SHARD_MAGNET_R * 2.4 : SHARD_MAGNET_R;
  for (let i = world.shards.length - 1; i >= 0; i -= 1) {
    const s = world.shards[i];
    s.t += dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < magnetR) {
      const pull = 560 * (1 - d / magnetR) + 120;
      s.vx += (dx / d) * pull * dt * 4;
      s.vy += (dy / d) * pull * dt * 4;
    } else {
      s.vy += 26 * dt;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= Math.pow(0.2, dt);
    if (s.y > ARENA_Y + ARENA_H + 16) {
      world.shards.splice(i, 1);
      continue;
    }
    if (d < SHARD_COLLECT_R && !world.over) {
      const pts = collectShard(world.scoring, p.overdrive > 0);
      world.shards.splice(i, 1);
      burst(world, s.x, s.y, '#ffe14d', 4, 110);
      if (pts > 0) floatText(world, s.x, s.y - 12, `+${pts}`, '#ffe14d', 16);
      emit(world, { kind: 'shard', pts });
    }
  }
}

function stepBeacons(world, dt) {
  const p = world.player;
  for (let i = world.beacons.length - 1; i >= 0; i -= 1) {
    const b = world.beacons[i];
    b.t += dt;
    b.y += b.vy * dt;
    if (b.y > ARENA_Y + ARENA_H + 60) {
      world.beacons.splice(i, 1);
      continue;
    }
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < b.radius + PLAYER_R && world.scoring.cargo > 0 && !world.over) {
      const count = world.scoring.cargo;
      const pts = bankCargo(world.scoring, p.overdrive > 0);
      world.beacons.splice(i, 1);
      // A full hold (12/12) banks as a NOVA: a gold burst that clears
      // every enemy bolt on screen — the run's signature moment.
      const nova = count >= MAX_CARGO;
      if (nova) {
        world.nova = 1;
        world.novaX = b.x;
        world.novaY = b.y;
        world.bolts = [];
        burst(world, b.x, b.y, '#ffe14d', 46, 430);
        burst(world, b.x, b.y, '#ffffff', 20, 300);
        floatText(world, b.x, b.y - 64, 'NOVA BANK!', '#ffe14d', 30);
      } else {
        burst(world, b.x, b.y, '#ffe14d', 26, 260);
      }
      floatText(world, b.x, b.y - 40, `BANK +${pts}  (${count} SHARDS)`, '#ffe14d', 24);
      emit(world, { kind: 'bank', pts, count, nova, x: b.x, y: b.y });
    }
  }
}

function stepPowerups(world, dt) {
  const p = world.player;
  for (let i = world.powerups.length - 1; i >= 0; i -= 1) {
    const u = world.powerups[i];
    u.t += dt;
    u.y += u.vy * dt;
    if (u.y > ARENA_Y + ARENA_H + 20) {
      world.powerups.splice(i, 1);
      continue;
    }
    const d = Math.hypot(p.x - u.x, p.y - u.y);
    if (d < 30 + PLAYER_R && !world.over) {
      const def = POWERUPS[u.kind];
      if (u.kind === 'spread') p.spread = def.seconds;
      if (u.kind === 'magnet') p.magnet = def.seconds;
      if (u.kind === 'aegis') p.aegis = true;
      if (u.kind === 'overdrive') p.overdrive = def.seconds;
      world.powerups.splice(i, 1);
      floatText(world, u.x, u.y - 24, def.name, def.color, 20);
      emit(world, { kind: 'powerup', power: u.kind, x: u.x, y: u.y });
    }
  }
}

function stepCollisions(world) {
  const p = world.player;
  if (world.over || p.invuln > 0) return;
  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < PLAYER_R + e.radius) {
      const name = ENEMIES[e.type].name;
      world.enemies.splice(i, 1);
      burst(world, e.x, e.y, ENEMIES[e.type].color, 16, 220);
      damagePlayer(world, name, e.type, e.x, e.y);
      return;
    }
    if (!e.grazed && d < PLAYER_R + e.radius + GRAZE_DIST) {
      e.grazed = true;
      const pts = awardGraze(world.scoring, p.overdrive > 0);
      p.comboTimer = COMBO_WINDOW;
      floatText(world, p.x, p.y - 34, `GRAZE +${pts}`, '#4dd7ff', 18);
      emit(world, { kind: 'graze', pts });
    }
  }
  for (let i = world.bolts.length - 1; i >= 0; i -= 1) {
    const b = world.bolts[i];
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < PLAYER_R + b.radius) {
      world.bolts.splice(i, 1);
      damagePlayer(world, 'SNIPER BOLT', 'sniper', b.x, b.y);
      return;
    }
    if (!b.grazed && d < PLAYER_R + b.radius + GRAZE_DIST) {
      b.grazed = true;
      const pts = awardGraze(world.scoring, p.overdrive > 0);
      p.comboTimer = COMBO_WINDOW;
      floatText(world, p.x, p.y - 34, `GRAZE +${pts}`, '#4dd7ff', 18);
      emit(world, { kind: 'graze', pts });
    }
  }
}

function stepFx(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.pow(0.1, dt);
    pt.vy *= Math.pow(0.1, dt);
  }
  for (let i = world.texts.length - 1; i >= 0; i -= 1) {
    const t = world.texts[i];
    t.life -= dt;
    t.y -= 34 * dt;
    if (t.life <= 0) world.texts.splice(i, 1);
  }
  for (const star of world.stars) {
    star.y += star.speed * dt;
    star.tw += dt * 2;
    if (star.y > ARENA_Y + ARENA_H) {
      star.y = ARENA_Y - 4;
      star.x = world.rng.range(0, ARENA_W);
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 42 * dt);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - 1.6 * dt);
  if (world.nova > 0) world.nova = Math.max(0, world.nova - dt * 1.1);
}

/**
 * Advance the world one fixed step. `input` is {dir, firing, mouse} or null
 * (attract/demo mode steps the autopilot instead). Returns null, or one of
 * EVENT_CLEAR / EVENT_OVER / EVENT_VICTORY when the sector or run ends.
 */
export function stepWorld(world, dt, input) {
  if (world.over || world.cleared) return null;
  world.time += dt;
  if (input) stepPlayer(world, dt, input);

  const result = stepWaves(world.waves, dt, world.rng, {
    spawnEnemy: (type) => spawnEnemy(world, type),
    dropShard: (x, y, scattered) => dropShards(world, x, y, 1, scattered),
    spawnBeacon: () => spawnBeacon(world),
  });

  stepEnemies(world, dt);
  stepBullets(world, dt);
  stepShards(world, dt);
  stepBeacons(world, dt);
  stepPowerups(world, dt);
  stepCollisions(world);
  stepFx(world, dt);

  if (world.over) return EVENT_OVER;
  if (result === 'clear') {
    const last = world.waves.index >= SECTORS.length - 1;
    const bonus = 500 * (world.waves.index + 1);
    const bankedPts = bankCargo(world.scoring, world.player.overdrive > 0);
    world.scoring.score += bonus;
    world.cleared = true;
    emit(world, {
      kind: 'clear', sector: sectorOf(world.waves).name,
      wave: world.waves.index + 1, bonus, bankedPts,
      kills: world.scoring.kills, score: world.scoring.score,
    });
    return last ? EVENT_VICTORY : EVENT_CLEAR;
  }
  return null;
}

/** Begin the next sector after a wave-clear debrief. */
export function nextSector(world) {
  const last = advanceSector(world.waves);
  world.cleared = false;
  world.enemies = [];
  world.bolts = [];
  world.beacons = [];
  spawnBeacon(world);
  return last;
}

export { sectorOf, sectorCount };
