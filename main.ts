// Bromo Cup — Volcano Derby Soccer: the hand-in program (Node 22, standard
// library only). It copies game/ and screenshots/ from beside this file to
// /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, exactly as the kit
// requires. Before building the dossier it runs this entry's own checks:
// 3–4 screenshots, each a PNG/JPEG under 256 KiB, and a game/ tree inside the
// gate's caps. The dossier itself is deterministic, so two runs write the
// same bytes; anything this program adds is fixed text, never a timestamp.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const GAME = join(here, 'game');
const SHOTS = join(here, 'screenshots');

const MAX_SHOT_BYTES = 262144;
const MAX_SHOTS = 4;

/** This entry's own pre-flight checks; returns every problem found, else []. */
function bromoChecks(): string[] {
  const problems: string[] = [];
  // LICENSE must be plain MIT text GitHub recognises: no SPDX header line,
  // and the copyright in the entrant's name, not the kit template's.
  const licensePath = join(here, 'LICENSE');
  if (!existsSync(licensePath)) {
    problems.push('LICENSE is missing');
  } else {
    const license = readFileSync(licensePath, 'utf8');
    if (!license.startsWith('MIT License')) problems.push('LICENSE does not start with the MIT title (GitHub may not recognise it)');
    if (license.includes('SPDX-License-Identifier')) problems.push('LICENSE still carries an SPDX header line');
    if (!license.includes('lixiong8703')) problems.push('LICENSE copyright is not in the entrant name');
  }
  if (!existsSync(join(GAME, 'index.html'))) problems.push('game/index.html is missing');
  const srcDir = join(GAME, 'src');
  if (!existsSync(srcDir)) {
    problems.push('game/src/ is missing');
  } else {
    const srcFiles = readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort();
    const wanted = ['ai.js', 'audio.js', 'ball.js', 'config.js', 'hud.js', 'input.js', 'main.js', 'pitch.js', 'players.js', 'shots.js'];
    for (const name of wanted) {
      if (!srcFiles.includes(name)) problems.push(`game/src/${name} is missing`);
    }
  }
  // The restart rules (throw-in / corner / goal kick) must be present in
  // ball.js: a ball that leaves the field is a restart, never a bounce.
  const ballPath = join(GAME, 'src', 'ball.js');
  if (!existsSync(ballPath)) {
    problems.push('game/src/ball.js is missing');
  } else {
    const ballSrc = readFileSync(ballPath, 'utf8');
    for (const rule of ['throwin', 'corner', 'goalkick']) {
      if (!ballSrc.includes(`'${rule}'`)) problems.push(`game/src/ball.js is missing the ${rule} rule`);
    }
    if (ballSrc.includes('Bounce off the touchlines')) problems.push('game/src/ball.js still bounces the ball off the lines');
  }
  if (!existsSync(SHOTS)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(SHOTS).filter((f) => !f.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > MAX_SHOTS) {
      problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    }
    for (const name of shots) {
      const path = join(SHOTS, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name`);
      const bytes = lstatSync(path).size;
      if (bytes > MAX_SHOT_BYTES) problems.push(`screenshots/${name} is ${bytes} bytes (max ${MAX_SHOT_BYTES})`);
      const head = readFileSync(path).subarray(0, 3);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
    if (shots.length > 0 && !shots[0].startsWith('1-')) {
      problems.push(`cover should sort first: ${shots[0]} does not start with 1-`);
    }
  }
  return problems;
}

const problems = bromoChecks();
if (problems.length > 0) {
  console.error(`main.ts: Bromo Cup pre-flight failed (${problems.length}):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(GAME, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(SHOTS)) cpSync(SHOTS, join(out, 'screenshots'), { recursive: true });

  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log('main.ts: dossier.json written for Bromo Cup — Volcano Derby Soccer');
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
