// Package The Lighthouse Keeper’s Last Letter for make.fun using Node 22.
// Set MAKEFUN_OUTPUT_DIR to test packaging locally. Run node serve.ts to preview the game.

import { copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const SCREENSHOT_IMAGE = /\.(?:png|jpe?g)$/i;

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

let screenshots: string[];
try {
  screenshots = validateEntry(here);
} catch (err) {
  console.error(`entry check: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
const outputShots = join(out, 'screenshots');
mkdirSync(outputShots, { recursive: true });
for (const name of screenshots) {
  copyFileSync(join(here, 'screenshots', name), join(outputShots, name));
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

function validateEntry(root: string): string[] {
  const gameDir = join(root, 'game');
  const indexPath = join(gameDir, 'index.html');
  if (!lstatSync(indexPath, { throwIfNoEntry: false })?.isFile()) {
    throw new Error('missing file game/index.html');
  }
  const gameFiles = new Set<string>();
  let totalBytes = 0;
  for (const entry of readdirSync(gameDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    gameFiles.add(file);
    totalBytes += lstatSync(file).size;
  }

  function checkReference(raw: string) {
    const reference = raw.trim();
    if (/^data:/i.test(reference)) return;
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(reference)) {
      throw new Error(`game/index.html references a resource outside game/: ${reference}`);
    }
    const pathname = decodeURIComponent(reference.split(/[?#]/, 1)[0]!);
    const file = resolve(gameDir, pathname.startsWith('/') ? `.${pathname}` : pathname || 'index.html');
    if (!gameFiles.has(file)) {
      throw new Error(`missing file referenced by game/index.html: game/${pathname.replace(/^\/+|^\.\//g, '')}`);
    }
  }

  const html = readFileSync(indexPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  // Consume a script's contents with its tag so HTML strings inside scripts aren't treated as tags.
  const tags = /<script\b((?:[^"'>]|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>|<link\b((?:[^"'>]|"[^"]*"|'[^']*')*)>/gi;
  for (const tag of html.matchAll(tags)) {
    const attrs = tag[1] ?? tag[3]!;
    const attributes = new Map<string, string>();
    for (const [, name, doubleQuoted, singleQuoted, unquoted] of attrs.matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
      if (!attributes.has(name!.toLowerCase())) {
        attributes.set(name!.toLowerCase(), doubleQuoted ?? singleQuoted ?? unquoted ?? '');
      }
    }
    const reference = attributes.get(tag[1] === undefined ? 'href' : 'src');
    if (reference !== undefined) checkReference(reference);
    if (reference === undefined && attributes.get('type')?.toLowerCase() === 'module') {
      // The game uses a literal import() to load its module when served over HTTP.
      for (const [, , specifier] of (tag[2] ?? '').matchAll(/\bimport\s*\(\s*(["'])([^"'\r\n]+)\1\s*\)/g)) {
        checkReference(specifier!);
      }
    }
  }

  const shotsDir = join(root, 'screenshots');
  let screenshots: string[] = [];
  try {
    if (lstatSync(shotsDir, { throwIfNoEntry: false })?.isDirectory()) {
      screenshots = readdirSync(shotsDir, { withFileTypes: true })
        .filter(entry => entry.isFile() && !entry.name.startsWith('.') && SCREENSHOT_IMAGE.test(entry.name))
        .map(entry => entry.name)
        .sort();
    } else {
      console.warn('entry check: warning: missing directory screenshots/');
    }
  } catch (err) {
    console.warn(`entry check: warning: cannot read screenshots/: ${err instanceof Error ? err.message : String(err)}`);
  }

  const presetNames: string[] = [];
  let presetsComplete = true;
  function warnPreset(message: string) {
    presetsComplete = false;
    console.warn(`entry check: warning: ${message}`);
  }

  const manifest = join(root, 'shots.json');
  if (existsSync(manifest)) {
    let presets: unknown = [];
    try {
      presets = JSON.parse(readFileSync(manifest, 'utf8'));
    } catch (err) {
      warnPreset(`cannot read shots.json: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (Array.isArray(presets)) {
      for (const [i, preset] of presets.entries()) {
        if (typeof preset?.name !== 'string' || !preset.name) {
          warnPreset(`shots.json preset ${i + 1} is missing a screenshot filename`);
          continue;
        }
        if (!screenshots.includes(preset.name)) {
          warnPreset(`missing screenshot named by shots.json: screenshots/${preset.name}`);
        }
        const query = typeof preset.query === 'string' ? new URLSearchParams(preset.query) : null;
        presetNames.push(query?.get('shot') || preset.name);
      }
    } else {
      warnPreset('shots.json must contain an array of screenshot presets');
    }
  }
  if (!screenshots.length) console.warn('entry check: warning: screenshots/ contains no PNG or JPEG images');
  const presets = presetNames.length
    ? `${presetNames.join('/')} ${presetsComplete ? 'OK' : 'incomplete'}`
    : presetsComplete ? 'none listed' : 'incomplete';
  console.log(`entry check: ${gameFiles.size} game files (${totalBytes} bytes), ${screenshots.length} screenshots, presets: ${presets}`);
  return screenshots;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked as buildDossier walks it: every file, directory and link is an entry, and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // The entries in each directory at the tree's root, at any depth: where a count over the cap comes from.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
