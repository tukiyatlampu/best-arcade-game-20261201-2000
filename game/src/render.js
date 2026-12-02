// Arena renderer: everything inside the playfield — starfield, beacon,
// shards, enemies, the player and its orbiting cargo, bullets, particles
// and floating score text. HUD, side panel and menu screens live in
// screens.js. All drawing is canvas 2D, no images, no external assets.

import {
  ARENA_H, ARENA_W, ARENA_X, ARENA_Y, ENEMIES, PLAYER_R, POWERUPS, VIEW_H, VIEW_W,
} from './config.js';
import { sectorOf } from './waves.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  function poly(x, y, r, sides, rot) {
    ctx.beginPath();
    for (let i = 0; i < sides; i += 1) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBackground(world) {
    const sector = sectorOf(world.waves);
    ctx.fillStyle = sector.bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 5; i += 1) {
      const nx = ((i * 397) % ARENA_W) + 40;
      const ny = ARENA_Y + ((i * 211) % ARENA_H);
      const nr = 90 + ((i * 67) % 130);
      const grad = ctx.createRadialGradient(nx, ny, 8, nx, ny, nr);
      grad.addColorStop(0, sector.nebula);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    for (const star of world.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(star.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = sector.star;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBeacon(beacon) {
    const pulse = 1 + 0.12 * Math.sin(beacon.t * 4);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 1.9 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BANK', beacon.x, beacon.y - beacon.radius - 12);
    ctx.font = 'bold 26px monospace';
    ctx.fillText('$', beacon.x, beacon.y + 9);
    ctx.restore();
  }

  function drawShard(shard) {
    const r = 7 + Math.sin(shard.t * 5) * 1.5;
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(shard.t * 1.5);
    ctx.fillStyle = '#ffe14d';
    ctx.shadowColor = '#ffae00';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(r * 0.3, 0);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(e, player) {
    const def = ENEMIES[e.type];
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = def.glow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    if (def.shape === 'hex') {
      poly(0, 0, e.radius, 6, e.t * 0.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1a0d05';
      poly(0, 0, e.radius * 0.45, 6, -e.t * 0.6);
      ctx.fill();
    } else if (def.shape === 'tri') {
      poly(0, 0, e.radius + 3, 3, Math.PI / 2 + Math.sin(e.t * 3) * 0.3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#04121d';
      ctx.beginPath();
      ctx.arc(0, 2, e.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.shape === 'square') {
      ctx.rotate(e.t * 0.8);
      ctx.fillRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
      ctx.strokeRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.shape === 'oct') {
      poly(0, 0, e.radius, 8, e.t * 0.25);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = def.glow;
      ctx.lineWidth = 4;
      poly(0, 0, e.radius + 5, 8, e.t * 0.25);
      ctx.stroke();
      ctx.fillStyle = '#2b0508';
      poly(0, 0, e.radius * 0.5, 8, -e.t * 0.25);
      ctx.fill();
    } else {
      // diamond sniper: barrel + aim telegraph toward the player
      if (e.aiming > 0 && player) {
        const dx = player.x - e.x;
        const dy = player.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = 'rgba(255,60,60,0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + (dx / d) * 320, e.y + (dy / d) * 320);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        ctx.save();
        ctx.translate(e.x, e.y);
      }
      poly(0, 0, e.radius + 2, 4, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2b1d00';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath();
      ctx.arc(0, e.radius * 0.45, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // HP pips for tough enemies
    if (def.hp > 1 && e.hp < def.hp) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${e.hp}/${def.hp}`, e.x, e.y - e.radius - 8);
    }
  }

  function drawPlayer(world) {
    const p = world.player;
    const scoring = world.scoring;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    // Engine flame
    const flame = 12 + Math.sin(world.time * 30) * 4;
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
    // Hull: a dart with a cockpit
    ctx.shadowColor = '#4dd7ff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(0, 12);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0aa5e0';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(7, 8);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#06283a';
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Aegis ring
    if (p.aegis) {
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, PLAYER_R + 10 + Math.sin(world.time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    // Orbiting cargo: each unbanked shard circles the ship — the haul you
    // stand to lose. Drawn outside the blink so the risk stays visible.
    const n = scoring.cargo;
    for (let i = 0; i < n; i += 1) {
      const a = world.time * 2.2 + (i / Math.max(1, n)) * Math.PI * 2;
      const cx = p.x + Math.cos(a) * 30;
      const cy = p.y + Math.sin(a) * 30;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = '#ffe14d';
      ctx.shadowColor = '#ffae00';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBullets(world) {
    for (const b of world.bullets) {
      ctx.save();
      ctx.strokeStyle = '#d6f7ff';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#4dd7ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const b of world.bolts) {
      ctx.save();
      ctx.fillStyle = '#ff3b3b';
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPowerups(world) {
    for (const u of world.powerups) {
      const def = POWERUPS[u.kind];
      const bob = Math.sin(u.t * 4) * 3;
      ctx.save();
      ctx.translate(u.x, u.y + bob);
      ctx.fillStyle = def.color;
      ctx.shadowColor = def.color;
      ctx.shadowBlur = 12;
      poly(0, 0, 16, 6, u.t);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#101018';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(u.kind[0].toUpperCase(), 0, 5);
      ctx.restore();
    }
  }

  function drawFx(world) {
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of world.texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life / 0.5));
      ctx.fillStyle = t.color;
      ctx.font = `bold ${t.size}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    // NOVA BANK shockwave: an expanding gold ring from the beacon, fading
    // as the burst settles, over a soft gold wash across the arena.
    if (world.nova > 0) {
      const age = 1 - world.nova;
      ctx.fillStyle = `rgba(255,225,77,${(world.nova * 0.1).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.strokeStyle = `rgba(255,225,77,${world.nova.toFixed(3)})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(world.novaX, world.novaY, 40 + age * 300, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${(world.nova * 0.7).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(world.novaX, world.novaY, 24 + age * 210, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(255,60,60,${(world.flash * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  /** Paint the arena (no HUD). Applies screen shake while it lasts. */
  function drawArena(world) {
    ctx.save();
    if (world.shake > 0) {
      // Seeded jitter, so a staged frame is reproducible.
      ctx.translate(
        (world.rng.next() - 0.5) * world.shake,
        (world.rng.next() - 0.5) * world.shake,
      );
    }
    drawBackground(world);
    for (const b of world.beacons) drawBeacon(b);
    for (const s of world.shards) drawShard(s);
    for (const u of world.powerups) drawPowerups(world);
    for (const e of world.enemies) drawEnemy(e, world.player);
    drawBullets(world);
    if (!world.over) drawPlayer(world);
    drawFx(world);
    ctx.restore();
    // Arena frame + side-rail divider
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ARENA_X + 1, ARENA_Y + 1, ARENA_W - 2, ARENA_H - 2);
  }

  return { drawArena, ctx };
}
