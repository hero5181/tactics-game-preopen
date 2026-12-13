// Tidebound Company — hand-in entrypoint (Node 22, standard library only).
//
// The game itself is the static site in game/ (index.html + ES modules,
// playable offline). This program assembles the submission: it mirrors
// game/ and screenshots/ into the output directory and writes dossier.json
// using make.fun's vendored library, copied unchanged into vendor/.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the entry
//   node serve.ts                                          # play it locally

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Gate caps from the competition kit: up to 4 screenshots of 256 KiB,
// game/ within 993 files / 48 MiB, paths within 1000 bytes, dossier text
// within 160 KiB. buildDossier enforces them and throws DossierError.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(output, caps);
  writeFileSync(join(output, 'dossier.json'), dossier);
  console.log(`dossier.json (${dossier.length} bytes) written to ${output}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('entry refused by dossier caps:', err.message);
  process.exitCode = 1;
}
