// NOVA HARVEST boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused, waveclear, over, victory.
//
// ?seed=N fixes the spawn pattern. ?shot=title|play|waveclear|gameover
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, POWERUPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createWorld, EVENT_CLEAR, EVENT_OVER, EVENT_VICTORY, nextSector, resetWorld, stepWorld, takeEvents } from './world.js';
import { createRenderer } from './render.js';
import { createScreens } from './screens.js';
import { autopilot, stageShot } from './shots.js';
import { sectorOf } from './waves.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const screens = createScreens(renderer.ctx);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

/** The staged run's own last events, as the side panel's log lines. */
function shotLog(world) {
  // 'shoot' events flood the list (8 a second); the log shows the last
  // three scored events instead.
  const lines = [];
  const scored = world.events.filter((e) => ['kill', 'graze', 'bank', 'hit', 'powerup', 'clear'].includes(e.kind));
  for (const e of scored.slice(-3)) {
    if (e.kind === 'kill') lines.push(`${e.type} DOWN +${e.pts}`);
    else if (e.kind === 'graze') lines.push(`GRAZE +${e.pts}`);
    else if (e.kind === 'bank') lines.push(e.nova ? `NOVA BANK +${e.pts}` : `BANK +${e.pts} (${e.count})`);
    else if (e.kind === 'hit') lines.push(`HIT BY ${e.killer}`);
    else if (e.kind === 'powerup') lines.push(`${POWERUPS[e.power].name} ACTIVE`);
    else if (e.kind === 'clear') lines.push(`${e.sector} CLEAR +${e.bonus}`);
  }
  return lines;
}

function runShot(name) {
  const staged = stageShot(name, seed);
  const world = staged.world;
  const best = world.scoring.score;
  let painted = 0;
  function paint() {
    renderer.drawArena(world);
    if (staged.screen === 'play') {
      screens.drawTopBar(world, best);
      screens.drawSidePanel(world, shotLog(world));
    } else if (staged.screen === 'title') {
      screens.drawTitle(world, best);
    } else if (staged.screen === 'waveclear') {
      screens.drawTopBar(world, best);
      screens.drawWaveClear(world, staged.ledger);
    } else if (staged.screen === 'over') {
      screens.drawGameOver(world, best);
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      document.title = JSON.stringify({
        shot: name, score: world.scoring.score, wave: world.waves.index + 1,
        lives: world.player.lives, enemies: world.enemies.length,
        shards: world.shards.length, cargo: world.scoring.cargo,
        killer: world.killer, screen: staged.screen,
      });
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const world = createWorld(createRandom(seed));
  let screen = 'title';
  let best = readBest();
  let ledger = null;
  let log = [];
  let livesAtSectorStart = 3;
  let bankedAtSectorStart = 0;
  let grazesAtSectorStart = 0;
  let haul8ThisSector = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function pushLog(line) {
    log.push(line);
    if (log.length > 6) log.shift();
  }

  function startGame() {
    resetWorld(world);
    livesAtSectorStart = 3;
    bankedAtSectorStart = 0;
    grazesAtSectorStart = 0;
    haul8ThisSector = false;
    log = [];
    accumulator = 0;
    screen = 'play';
    audio.unlock();
    announce('Playing. 3 lives. Shoot drones, carry shards, bank at the beacon.');
  }

  function endGame() {
    screen = 'over';
    if (world.scoring.score > best) {
      best = world.scoring.score;
      saveBest(best);
    }
    audio.gameOver();
    announce(`Game over. Score ${world.scoring.score}. Best ${best}.`);
  }

  function buildLedger(clearEvent) {
    const s = world.scoring;
    const sector = sectorOf(world.waves);
    const bankedPts = clearEvent ? clearEvent.bankedPts : 0;
    const grazePts = (s.grazes - grazesAtSectorStart) * 25;
    return {
      sector: sector.name,
      wave: world.waves.index + 1,
      kills: world.waves.killsInSector,
      bankedCount: s.bankedCount - bankedAtSectorStart,
      bankedPts,
      grazes: s.grazes - grazesAtSectorStart,
      grazePts,
      bonus: clearEvent ? clearEvent.bonus : 0,
      score: s.score,
      stars: [
        world.player.lives >= livesAtSectorStart,
        haul8ThisSector,
        world.waves.timeInSector <= sector.par,
      ],
    };
  }

  function handleEvents(events) {
    for (const e of events) {
      if (e.kind === 'shoot') audio.shoot();
      else if (e.kind === 'kill') {
        audio.explosion();
        pushLog(`${e.type} DOWN +${e.pts}`);
      } else if (e.kind === 'graze') {
        audio.graze();
        pushLog(`GRAZE +${e.pts}`);
      } else if (e.kind === 'bank') {
        audio.bank();
        pushLog(e.nova ? `NOVA BANK +${e.pts} (${e.count})` : `BANK +${e.pts} (${e.count} SHARDS)`);
        if (e.count >= 8) haul8ThisSector = true;
      } else if (e.kind === 'shard') audio.shard();
      else if (e.kind === 'hit') {
        audio.hit();
        pushLog(`HIT BY ${e.killer} — ${e.lives} LEFT`);
        announce(`Hit by ${e.killer}. ${e.lives} lives left.`);
      } else if (e.kind === 'aegis') pushLog('AEGIS BLOCKED THE HIT');
      else if (e.kind === 'powerup') {
        audio.powerup();
        pushLog(`${POWERUPS[e.power].name} ACTIVE`);
      } else if (e.kind === 'clear') {
        audio.waveClear();
        pushLog(`${e.sector} CLEAR +${e.bonus}`);
      }
    }
  }

  function step() {
    if (screen === 'title') {
      const result = stepWorld(world, STEP, autopilot(world));
      takeEvents(world);
      if (result === EVENT_OVER) resetWorld(world);
      return;
    }
    if (screen !== 'play') return;
    const result = stepWorld(world, STEP, {
      dir: input.direction(),
      firing: input.firing,
      mouse: input.mouse,
    });
    const events = takeEvents(world);
    handleEvents(events);
    if (result === EVENT_OVER) endGame();
    else if (result === EVENT_CLEAR) {
      const clearEvent = events.filter((e) => e.kind === 'clear').pop();
      ledger = buildLedger(clearEvent);
      screen = 'waveclear';
      announce(`${ledger.sector} clear. Score ${ledger.score}.`);
    } else if (result === EVENT_VICTORY) {
      screen = 'victory';
      if (world.scoring.score > best) {
        best = world.scoring.score;
        saveBest(best);
      }
      audio.waveClear();
      announce(`Mission complete. Score ${world.scoring.score}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === 'title' || screen === 'over' || screen === 'victory') {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === 'waveclear') {
      if (actions & ACTION_CONFIRM) {
        nextSector(world);
        livesAtSectorStart = world.player.lives;
        bankedAtSectorStart = world.scoring.bankedCount;
        grazesAtSectorStart = world.scoring.grazes;
        haul8ThisSector = false;
        screen = 'play';
        announce(`Wave ${world.waves.index + 1}. ${sectorOf(world.waves).name}.`);
      }
    } else if (screen === 'play') {
      if (actions & ACTION_PAUSE) {
        screen = 'paused';
        announce('Paused.');
      }
    } else if (screen === 'paused') {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = 'play';
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    audio.update(STEP);
    while (accumulator >= STEP && (screen === 'title' || screen === 'play')) {
      step();
      accumulator -= STEP;
    }
    if (screen !== 'title' && screen !== 'play') accumulator = 0;
    renderer.drawArena(world);
    if (screen === 'title') screens.drawTitle(world, best);
    else if (screen === 'play' || screen === 'paused') {
      screens.drawTopBar(world, best);
      screens.drawSidePanel(world, log);
      if (screen === 'paused') screens.drawPaused();
    } else if (screen === 'waveclear') {
      screens.drawTopBar(world, best);
      screens.drawWaveClear(world, ledger);
    } else if (screen === 'over') screens.drawGameOver(world, best);
    else if (screen === 'victory') screens.drawVictory(world, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Nova Harvest. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
