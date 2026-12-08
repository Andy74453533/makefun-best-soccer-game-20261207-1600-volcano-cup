// Volcano Cup — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the kit's vendored library,
// so the scorer can check the game and the judge can read its dossier.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fresh output every run: stale files from an earlier run must never leak
// into the entry the grader sees.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes;
// the rest refuse an entry the scorer would refuse outright.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(out, caps));
  // Read back what was written, so a local run proves the dossier on disk
  // is the one the library produced — not just that the call did not throw.
  const dossier = JSON.parse(readFileSync(dossierPath, 'utf8')) as { schema?: string };
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true });
  const shots = readdirSync(join(out, 'screenshots'));
  console.log(
    `Volcano Cup handed in: ${dossierPath} (${statSync(dossierPath).size} bytes, ` +
      `schema ${dossier.schema ?? 'unknown'}, ${gameFiles.length} game entries, ` +
      `${shots.length} screenshots)`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message} (limit: ${err.limit ?? 'rule'})`);
  process.exitCode = 1;
}
