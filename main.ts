// Lantern Skies — The Dusk Mail Run (Node 22, standard library only).
//
// The game itself is the static site under game/: a canvas flight game with
// no build step and no network request, playable offline in desktop Chrome.
// This program hands the entry in: it copies game/ and screenshots/ beside
// this file into /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, so the dossier
// the judge reads is exactly the one buildDossier produces from these files.
//
// Play it locally with any static server, for example:
//   npx serve game        (or: python3 -m http.server -d game 8080)
// then open the printed address. Take off north, thread the eight lantern
// rings around the archipelago, and land back on the home runway.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for a game entry: dossier text, screenshot count and
// size, and the game/ tree limits that share /output's overall budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  const dossier = buildDossier(out, caps);
  if (dossier.length > Math.min(DOSSIER_MAX_BYTES, 1572864)) {
    throw new Error(`dossier.json would be ${dossier.length} bytes, over its cap`);
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Lantern Skies handed in: game/, screenshots/ (max ${DOSSIER_MAX_IMAGES}) and dossier.json (${dossier.length} bytes) in ${out}`);
}

try {
  handIn();
} catch (err) {
  // The grader keeps a run's output from the entrant, so fail loudly here
  // where a local run can still read it and fix the entry before submitting.
  console.error(`Lantern Skies hand-in failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
