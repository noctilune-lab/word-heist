// Vowel Heist: packaging entrypoint (Node 22, standard library only, no network).
//
// The game itself is the static site in ./game (index.html plus ES modules, nothing fetched at runtime).
// This script stages the submission folder: it copies ./game and ./screenshots next to each other in the
// output directory and then asks the vendored make.fun library for dossier.json, the summary a judge reads.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// ---- where things live -------------------------------------------------------------------------------------

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- limits handed to the dossier builder ------------------------------------------------------------------

// Mirrors the scorer's published limits: at most 4 screenshots of at most 256 KiB each, at most 993 entries and
// 48 MiB under game/, no game path longer than 1000 bytes, and 160 KiB of text in the dossier.
const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// ---- staging ------------------------------------------------------------------------------------------------

/** Copy one folder of the repository into the output directory; a missing optional folder just yields an empty one. */
function stageFolder(name: 'game' | 'screenshots', required: boolean): void {
  const from = join(repoDir, name);
  const to = join(outputDir, name);
  if (required || existsSync(from)) {
    cpSync(from, to, { recursive: true });
  } else {
    mkdirSync(to, { recursive: true });
  }
}

function stageOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  stageFolder('game', true);
  stageFolder('screenshots', false);
}

// ---- diagnostics --------------------------------------------------------------------------------------------

/** Size of every regular file below `dir`, counting every entry (files, folders, links) as the scorer does. */
function surveyTree(dir: string): { entries: number; bytes: number; longest: string } {
  let entries = 0;
  let bytes = 0;
  let longest = '';
  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    for (const item of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const path = rel === '' ? item.name : `${rel}/${item.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > Buffer.byteLength(longest)) longest = path;
      const info = lstatSync(join(dir, path));
      if (info.isDirectory()) pending.push(path);
      else if (info.isFile()) bytes += info.size;
    }
  }
  return { entries, bytes, longest };
}

/** A readable account of why the dossier was refused, with the measurements to compare against the limits. */
function explainRefusal(err: Error): string {
  const lines = [`main.ts: dossier.json was not written: ${err.message}`];
  try {
    const game = surveyTree(join(outputDir, 'game'));
    lines.push(
      `  game/: ${game.entries} entries (limit ${limits.game_max_files}), ${game.bytes} bytes (limit ${limits.game_max_bytes}), ` +
        `longest path "${game.longest}" (${Buffer.byteLength(game.longest)} bytes, limit ${limits.game_path_max_bytes})`,
    );
    const shots = readdirSync(join(outputDir, 'screenshots')).filter((n) => !n.startsWith('.'));
    lines.push(`  screenshots/: ${shots.length} files (limit ${limits.screenshots?.max})`);
  } catch {
    lines.push('  (the output folders could not be surveyed)');
  }
  return lines.join('\n');
}

// ---- main ---------------------------------------------------------------------------------------------------

function run(): void {
  stageOutput();
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, limits));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(explainRefusal(err));
    process.exitCode = 1;
  }
}

run();
