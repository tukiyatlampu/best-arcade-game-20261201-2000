[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/tukiyatlampu/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/tukiyatlampu/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# NOVA HARVEST — 7 sectors · 5 enemy types · 4 power-ups · graze + bank scoring · 60 Hz

**One rule, learned in ten seconds:** shoot scrap drones, carry their starshards, bank them at the beacon before you are hit.

Shards orbit your ship as unbanked cargo. Banking N shards pays the triangular sum (10 + 20 + … + 10N): a haul of 8 banks 360, a haul of 12 banks 780. Damage spills half your cargo back into the arena. So every run is one decision, made over and over: **haul big, or bank now?**

Bank a **full hold (12/12) and it lands as a NOVA BANK**: a gold shockwave that clears every enemy bolt on screen — the run's signature moment, and the cover screenshot.

## The game

- **7 named sectors**, each with its own palette, spawn mix and kill quota: Ember Fields, Frost Drift, Volt Storm, Crystal Deep, Spore Nebula, Solar Flare, Nova Core. Clear the quota, take the wave bonus (+500 × wave), fly the next sector. Clear all seven for the Mission Complete screen.
- **5 enemy types** with distinct silhouettes, HP and behaviour: Drifter, Weaver (sine path), Splitter (splits in two), Tank (4 HP, drops power-ups), Sniper (telegraphs an aimed bolt with a red dashed line).
- **4 power-ups**: Spread Shot (triple fire), Magnet Coil (shard vacuum), Aegis Shield (blocks one hit), Overdrive (score ×2).
- **Risk pays**: kills pay base + combo bonus, grazing a threat pays +25, banking a big haul pays the triangular sum. Near-misses, combo meter and cargo value are all on screen.
- **Death is always explained**: the game-over debrief names the killer ("KILLED BY SNIPER BOLT"), with wave reached, kills, grazes, shards banked, biggest haul, best combo and time survived. R or Space retries instantly.
- **Dense HUD, always**: score top-centre, hull hearts top-left, wave + sector name top-right, and a right rail with cargo + bank value, kill-quota progress, power-up timers, a live enemy roster with on-screen counts, and an event log.
- **Original art and sound**: every sprite is drawn in code, every effect and the bassline are synthesized with WebAudio. No assets, no network, no libraries — static files under `game/`, playable offline in desktop Chrome.
- **60 Hz fixed-step simulation**, keyboard (WASD/arrows + Space) and mouse, P pause, M mute, R instant retry.

## Play it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Screenshots are staged deterministically: `?shot=title|play|waveclear|gameover&seed=N` plays the real rules forward with an autopilot from a fresh seeded world (see `shots.json`).

## Files

- `main.ts` — entrypoint (Node 22 stdlib only): copies `game/` + `screenshots/` to `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` via `vendor/makefun-game.ts`
- `game/index.html` — the page (fixed 1280×720 canvas)
- `game/src/config.js` — constants: 7 sectors, 5 enemy types, 4 power-ups, scoring table
- `game/src/random.js` — seeded RNG (mulberry32) + weighted picker
- `game/src/scoring.js` — cargo / bank / combo / graze scoring
- `game/src/waves.js` — sector progression, spawn + surge timers, par-time escalation
- `game/src/world.js` — entities, movement, collisions, rules, events
- `game/src/render.js` — arena painting: starfield, beacon, shards, enemies, player + cargo halo
- `game/src/screens.js` — top HUD bar, right rail, title / wave-clear / game-over / victory / pause
- `game/src/audio.js` — synthesized SFX + bassline (WebAudio, no files)
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — staged screenshot scenes + autopilot
- `game/src/main.js` — boot + fixed-step loop
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game's own code (cover: mid-wave-3 play)
- `LICENSE` — MIT · `TEST_RESULTS.md` — QA proof · `prompt.txt` — build prompt
