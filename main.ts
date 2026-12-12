// Solstice Vault — deterministic make.fun submission entrypoint (Node 22, stdlib only).
// Copies static game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output) and emits dossier.json.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SUBMISSION_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function syncAssetTree(sourceDir: string, targetDir: string): void {
  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true });
  }
  mkdirSync(targetDir, { recursive: true });
  if (existsSync(sourceDir)) {
    cpSync(sourceDir, targetDir, { recursive: true });
  }
}

function packageEntry(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  syncAssetTree(join(ROOT_DIR, 'game'), join(OUTPUT_DIR, 'game'));
  syncAssetTree(join(ROOT_DIR, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

  try {
    const dossierPayload = buildDossier(OUTPUT_DIR, SUBMISSION_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierPayload);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`Solstice Vault packaging rejected by buildDossier: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

packageEntry();
