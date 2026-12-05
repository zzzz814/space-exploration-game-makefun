// STARWARD DRIFT hand-in program (Node 22, standard library only).
//
// The entry is the plain static folder `game/` beside this file: open game/index.html in a browser
// or run `node serve.ts`. This program copies that folder and its four real screenshots to the
// output directory, then writes dossier.json — the summary the judge reads — with the vendored
// make.fun library. MAKEFUN_OUTPUT_DIR stands in for /output outside the grader:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// No network calls, no dependencies and no submission: this only assembles files locally.

import { cpSync, existsSync, mkdirSync, writeFileSync, lstatSync, openSync, closeSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(output, { recursive: true });
cpSync(join(here, 'game'), join(output, 'game'), { recursive: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

// The gate's caps. buildDossier stops at the first refusal, so the report below re-checks all of
// them before printing: a local run is where a bad entry is caught and fixed.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(output, caps, err));
  process.exitCode = 1;
}

// ---- readable refusal reporting ----

function dossierRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (value: number): string => value.toLocaleString('en-US');
  const maxFiles = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const isDir = (path: string): boolean => {
    try { return lstatSync(path).isDirectory(); } catch { return false; }
  };
  const list = (path: string, shown: string) => {
    try { return readdirSync(path, { withFileTypes: true }); }
    catch { found.push(`dossier: ${shown} cannot be read`); return []; }
  };

  const tree = join(dir, 'game');
  if (!isDir(tree)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    const files: { path: string; bytes: number }[] = [];
    const dirs: string[] = [];
    const long: string[] = [];
    const perTop = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const here = rel === '' ? tree : join(tree, rel);
      for (const e of list(here, rel === '' ? 'game/' : `game/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > maxPath) {
          long.push(`dossier cap: game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(maxPath)})`);
        }
        entries += 1;
        const top = path.split('/')[0]!;
        if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
        const stat = lstatSync(join(tree, path));
        if (stat.isDirectory()) { dirs.push(path); stack.push(path); }
        else if (stat.isFile()) files.push({ path, bytes: stat.size });
        else found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    found.push(...long.slice(0, 5));
    if (long.length > 5) found.push(`dossier cap: ... and ${n(long.length - 5)} more paths over ${n(maxPath)} bytes`);
    if (entries > maxFiles) {
      const most = [...perTop].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `game/${k}/ (${n(v)})`);
      found.push(`dossier cap: game/ has ${n(entries)} files and directories (max ${n(maxFiles)}); most in ${most.join(', ')}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: game/ totals ${n(total)} bytes (max ${n(maxBytes)}); largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (dirs.includes('index.html')) found.push('dossier: game/index.html is a directory, not the page');
    else if (!index) found.push('dossier: game/index.html is missing');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  const shots = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shots)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const names = list(shots, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name).sort();
    if (names.length === 0) found.push('dossier: screenshots/ holds no image');
    if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(names.length)} files (max ${n(maxShots)}): ${names.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: invalid image name`);
      const path = join(shots, name);
      if (lstatSync(path).size > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(lstatSync(path).size)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
      }
    }
  }
  return found;
}

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try { found = dossierRefusals(dir, caps); } catch { /* buildDossier's own message still names the refusal */ }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
