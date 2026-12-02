# TEST_RESULTS — NOVA HARVEST (best-arcade-game-20261201-2000)

Run: 2026-12-02 ~00:45 WIB, headless Chromium (stock, via puppeteer-core) + Node 24.
All commands run from the package directory unless noted. 0 errors throughout.

## 1. Headless logic tests — 16/16 PASS (`node /tmp/shot/test-world.mjs`)

- Scoring math: `bankValue(1)=10`, `bankValue(8)=360`, `bankValue(12)=780` — exact.
- Cargo caps at 12; overflow shards bank instantly at 10.
- Spill halves cargo (7 → 4 kept, 3 spilled).
- Overdrive doubles kill points; graze pays 25.
- Determinism: seed 7 twice gives identical scores; different seeds differ.
- Victory reachable: autopilot (a mediocre player) wins 3 of 5 seeds
  (seeds 13/21/42 victory at 237–259 s sim, scores 48,405–56,400;
  seeds 7/11 die at wave 6, scores 24,255–27,145).
- Full-hold bank is a NOVA: +780, all enemy bolts cleared, shockwave flag set.
- Wave-clear event carries sector + bonus (EMBER FIELDS, +500).
- Reset restores score 0 / 3 lives / wave 1 / empty arena.

## 2. Live playtest in headless Chrome — PASS (`node /tmp/shot/playtest.mjs`)

- Title → Space → play; Arrow keys move the ship; holding Space fires.
- After ~12 s of driven play: score 135, kills 3/12, event log shows real
  kills ("weaver DOWN +45"), beacon on screen, 0 console errors,
  0 failed requests. P pauses, P resumes.
- Canvas 1280×720, status line announces "Playing."

## 3. Staged screenshots — 4/4 real renders, 0 console errors

Driver: `node /tmp/shot/shoot.mjs <shot> <out> 85`, waits for
`window.__shotReady`, captures 1280×720 JPEG. All staged by the real
autopilot from a fresh seeded world (`?shot=…&seed=7`):

| file | bytes | scene (observed) |
|---|---|---|
| `screenshots/1-play.jpg` (cover) | 74,387 | NOVA BANK! +780 (12 SHARDS), gold shockwave ring, score 006415, COMBO x10, WAVE 3/7 VOLT STORM, hearts x3, 9 enemies, event log ends "NOVA BANK +780" |
| `screenshots/2-title.jpg` | 89,926 | NOVA HARVEST logo, 7 sectors + quotas, 5 enemy types + HP/scores, 4 power-ups, PRESS SPACE OR CLICK TO LAUNCH, BEST 80 |
| `screenshots/3-waveclear.jpg` | 57,520 | SECTOR CLEAR! EMBER FIELDS WAVE 1/7, ledger 12 kills / 17 banked (+870) / 0 grazes / +500 bonus / SCORE 1870, 3 stars lit |
| `screenshots/4-gameover.jpg` | 54,314 | GAME OVER, FINAL SCORE 2100, WAVE 2/7 FROST DRIFT, KILLED BY DRIFTER, 16 kills / 3 grazes / 12 banked (+810) / biggest haul 12 / best combo x4 / 1:34, PRESS R OR SPACE — INSTANT RETRY |

All ≤ 256 KiB, long side 1280, short side 720. First by name (1-play.jpg) is the cover.

## 4. `main.ts` hand-in — PASS, deterministic

- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0, writes `game/` +
  `screenshots/` + `dossier.json` (451,961 bytes).
- Two runs byte-identical (`cmp` clean).
- Dossier: schema `makefun/dossier/v1`, cover index 0 (1-play.jpg),
  12 source files / 79,840 bytes, text 80,679 bytes (cap 163,840).

## 5. Kit CLI check — local gates PASS

`node <kit>/cli/makefun.mjs check --kit <kit> --repo <pkg> --worktree --json`:
- PASS: `competition_open`, `snapshot` (intake caps), `license_osi` (MIT),
  `entrypoint` (main.ts at root).
- FAIL (expected at this stage): `transcripts_present` — no `--transcripts`
  given; the parent bundles this build session before submitting.
- `submission` status (parent's step): `repo_public`, `repo_owner`
  (`.makefun/owner.json` present, 58 bytes), `repo_created_after_open`,
  `commit_in_repo`, `duplicate_snapshot`.
- Gate hygiene verified by hand: no `http://`/`https://` reference in
  `game/`, no symlinks, `game/index.html` 930 bytes, `game/` 79,840 bytes.

## 6. SolAPI 2-pass judge (gpt-6.1-sol, Mode MAX) — 85/100, bar 95

- Pass 1 (design): 70/100. Applied fixes: arena 80%+ of the frame, cargo
  banking as the one signature decision, guaranteed shard supply, sector-7
  victory defined, sniper telegraphs, source split into scoring/waves/screens.
- Pass 2 (finished package): **85/100** — completeness 19/20, fun/depth
  17/20, feel/polish 16/20, look/originality 14/20, structure 19/20.
  Judge's call: probably just misses the 200-entry dev cut in a 3,239-entry
  field; strongest points are completeness and the banking hook; weakest is
  visual familiarity. Its single recommended change — a full-capacity bank
  that triggers a signature nova, as the cover — is implemented (see NOVA
  BANK above; the cover now captures it mid-burst) and re-verified in
  sections 1–3. Judge pass 2 was not re-run after the change; the 85 stands
  as the pre-nova score.
