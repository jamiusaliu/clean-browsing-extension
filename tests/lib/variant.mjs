// Builds a copy of the extension for one test round (some rulesets or scripts switched off),
// so every round is tested with exactly the files it describes.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const EXT_DIR = join(root, 'extension');

export function loadRounds() {
  return JSON.parse(readFileSync(join(root, 'tests/rounds.json'), 'utf8'));
}

export function buildVariant(round) {
  if (!round.extension) return null;
  const out = join(tmpdir(), `cbe-round-${round.round}`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(EXT_DIR, out, { recursive: true });
  const m = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  for (const r of m.declarative_net_request.rule_resources) r.enabled = round.rulesets.includes(r.id);
  if (!round.scripts) delete m.content_scripts;
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(m, null, 2));
  return out;
}
