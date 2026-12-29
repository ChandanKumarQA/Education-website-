import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

let loaded = false;

/**
 * Lightweight .env loader (no external dependency).
 * Does not overwrite variables already set in process.env.
 */
export function loadEnv(customPath?: string): void {
  if (loaded && !customPath) return;
  const candidates = customPath
    ? [customPath]
    : [join(process.cwd(), '.env'), join(__dirname, '..', '..', '.env')];

  for (const file of candidates) {
    if (!existsSync(file)) continue;
    const raw = readFileSync(file, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
    break;
  }
  if (!customPath) loaded = true;
}
