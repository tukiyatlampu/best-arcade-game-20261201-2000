// NOVA HARVEST hand-in (Node 22, standard library only): the game is this
// directory's game/ folder — plain static files a desktop browser loads
// offline — and this program copies game/ and screenshots/ beside it to
// /output and writes /output/dossier.json with the vendored make.fun
// library, so the sealed gate can check the entry. It runs twice in the
// grader and both runs must write the same bytes: it writes nothing else,
// reads nothing outside this directory, and uses no clock or randomness.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isDir(path) {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function isFile(path) {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

/** Every refusal buildDossier would make of this entry, one line each. */
function refusals() {
  const found = [];
  const n = (v) => v.toLocaleString('en-US');
  const gameDir = join(here, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop();
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        found.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
        continue;
      }
      for (const e of listing) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > 1000) found.push(`dossier cap: game/${path} is over 1,000 path bytes`);
        const full = join(gameDir, path);
        if (e.isDirectory()) stack.push(path);
        else if (e.isFile()) bytes += statSync(full).size;
        else found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    if (entries > 993) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max 993)`);
    if (bytes > 50331648) found.push(`dossier cap: game/ files come to ${n(bytes)} bytes (max 50,331,648)`);
    const index = join(gameDir, 'index.html');
    if (!isFile(index)) found.push('dossier: game/index.html is missing');
    else if (statSync(index).size > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is over ${n(INDEX_HTML_MAX_BYTES)} bytes`);
  }
  const shotsDir = join(here, 'screenshots');
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name} has an invalid name`);
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > DOSSIER_MAX_BYTES) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(DOSSIER_MAX_BYTES)})`);
    }
  }
  return found;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const all = refusals();
  const lines = [`main.ts: no dossier.json written: buildDossier refuses this entry (${all.length} reason${all.length === 1 ? '' : 's'}):`];
  for (const line of all) lines.push(`  ${line}`);
  lines.push(`(buildDossier stopped at the first it met: ${err.message})`);
  console.error(lines.join('\n'));
  process.exitCode = 1;
}
