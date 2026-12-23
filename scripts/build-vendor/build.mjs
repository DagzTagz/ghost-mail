// Rebuild the minimal vendored nostr-tools bundle reproducibly.
// See scripts/build-vendor/README.md. Run from the repo root: npm run build-vendor
import { build, version } from 'esbuild';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');

const ESBUILD_VERSION = '0.28.2';
const NOSTR_TOOLS_VERSION = '2.26.1';
const OUT = path.join(root, 'vendor', 'nostr-tools-2.26.1.bundle.js');

function installedVersion(pkg) {
  return JSON.parse(readFileSync(path.join(root, 'node_modules', pkg, 'package.json'), 'utf8')).version;
}

const problems = [];
if (version !== ESBUILD_VERSION) problems.push(`esbuild ${version} is installed, expected ${ESBUILD_VERSION}`);
const nt = installedVersion('nostr-tools');
if (nt !== NOSTR_TOOLS_VERSION) problems.push(`nostr-tools ${nt} is installed, expected ${NOSTR_TOOLS_VERSION}`);
if (problems.length) {
  console.error('Refusing to build:\n  ' + problems.join('\n  ') + '\nRun: npm ci');
  process.exit(1);
}

await build({
  entryPoints: [path.join(here, 'entry.js')],
  outfile: OUT,
  bundle: true,
  format: 'iife',
  globalName: 'NostrTools',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  legalComments: 'none',
  charset: 'utf8',
  absWorkingDir: root,
  logLevel: 'warning',
});

const sha384 = createHash('sha384').update(readFileSync(OUT)).digest('base64');
console.log(`built vendor/nostr-tools-2.26.1.bundle.js with esbuild ${version} from nostr-tools ${nt}`);
console.log(`SHA-384: ${sha384}`);
