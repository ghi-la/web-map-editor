// MapLibre >= 6 ships its web worker as a separate ES module that bundlers don't emit.
// Copy it to /public/vendor with the version in the name (immutable caching).
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const pkgPath = require.resolve('maplibre-gl/package.json');
const { version } = JSON.parse(readFileSync(pkgPath, 'utf8'));
const outDir = join(process.cwd(), 'public', 'vendor');
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir))
  if (f.startsWith('maplibre-gl-worker')) rmSync(join(outDir, f));
copyFileSync(
  join(dirname(pkgPath), 'dist', 'maplibre-gl-worker.mjs'),
  join(outDir, `maplibre-gl-worker-${version}.mjs`),
);
console.log(`maplibre worker ${version} -> public/vendor`);
